import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, TouchableOpacity, View } from 'react-native';
import Toast from 'react-native-toast-message';
import AppText from '../common/AppText';
import Button from '../common/Button';
import OptionPickerModal from '../common/OptionPickerModal';
import SelectField from '../common/SelectField';
import BankTransferCheckout from '../BankTransferCheckout';
import { listingAssistanceService } from '../../services/listingAssistanceService';
import { propertyService } from '../../services/propertyService';
import { colors, radius, typography, typeScale } from '../../theme';

const ListingAssistancePanel = ({
  initialStateId = '',
  initialLgaName = '',
  properties = [],
  showPropertyPicker = false,
}) => {
  const [locationOptions, setLocationOptions] = useState([]);
  const [status, setStatus] = useState({
    assignments: [],
    requests: [],
    agent_access_paid: false,
    agent_access_fee: { amount: 5000, currency: 'NGN' },
  });
  const [stateId, setStateId] = useState(String(initialStateId || ''));
  const [lgaName, setLgaName] = useState(initialLgaName || '');
  const [propertyId, setPropertyId] = useState('');
  const [statePickerOpen, setStatePickerOpen] = useState(false);
  const [lgaPickerOpen, setLgaPickerOpen] = useState(false);
  const [propertyPickerOpen, setPropertyPickerOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('paystack');
  const [paymentConsent, setPaymentConsent] = useState(false);
  const [bankCheckout, setBankCheckout] = useState(null);

  const refreshStatus = async () => {
    try {
      const response = await listingAssistanceService.getStatus();
      if (response?.success && response.data) setStatus(response.data);
      setError('');
    } catch (statusError) {
      setError(statusError?.response?.data?.message || 'Could not refresh assistance status.');
    }
  };

  useEffect(() => {
    if (initialStateId) setStateId(String(initialStateId));
    if (initialLgaName) setLgaName(initialLgaName);
  }, [initialStateId, initialLgaName]);

  useEffect(() => {
    let active = true;
    Promise.all([
      propertyService.getLocationOptions(),
      listingAssistanceService.getStatus(),
    ]).then(([locationsResponse, statusResponse]) => {
      if (!active) return;
      if (!locationsResponse?.success || !Array.isArray(locationsResponse.data)) {
        throw new Error('Could not load canonical property locations.');
      }
      setLocationOptions(locationsResponse.data);
      setStatus(statusResponse?.data || {
        assignments: [],
        requests: [],
        agent_access_paid: false,
        agent_access_fee: { amount: 5000, currency: 'NGN' },
      });
    }).catch((loadError) => {
      if (active) setError(loadError?.response?.data?.message || loadError.message || 'Could not load assistance status.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const selectedState = useMemo(
    () => locationOptions.find((option) => String(option.id) === String(stateId)),
    [locationOptions, stateId]
  );
  const stateOptions = useMemo(
    () => locationOptions.map((option) => ({
      label: option.state_name,
      value: String(option.id),
    })),
    [locationOptions]
  );
  const lgaOptions = useMemo(
    () => (selectedState?.lgas || []).map((lga) => ({ label: lga, value: lga })),
    [selectedState]
  );
  const propertyOptions = useMemo(
    () => properties.map((property) => ({
      label: property.title || `Property ${property.id}`,
      value: String(property.id),
    })),
    [properties]
  );
  const pendingRequest = status.requests.find((request) =>
    request.status === 'awaiting_assignment' &&
    String(request.state_id) === String(stateId) &&
    String(request.lga_name || '').toLowerCase() === String(lgaName).toLowerCase() &&
    String(request.property_id || '') === propertyId
  );
  const awaitingPaymentRequest = status.requests.find((request) =>
    request.status === 'awaiting_payment' &&
    String(request.state_id) === String(stateId) &&
    String(request.lga_name || '').toLowerCase() === String(lgaName).toLowerCase() &&
    String(request.property_id || '') === propertyId
  );

  const submitRequest = async () => {
    if (!stateId || !lgaName) {
      setError('Select a State and LGA before requesting assistance.');
      return;
    }
    if (!status.agent_access_paid && !awaitingPaymentRequest && !paymentConsent) {
      setError('Confirm that you agree to pay the current agent fee before continuing.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const response = await listingAssistanceService.createRequest({
        stateId: Number(stateId),
        lgaName,
        propertyId: propertyId ? Number(propertyId) : null,
        ...(!status.agent_access_paid ? { paymentMethod } : {}),
        paymentConsent,
        consentedAmount: Number(status.agent_access_fee?.amount),
      });
      const savedRequest = response?.data?.request;
      if (savedRequest) {
        setStatus((current) => ({
          ...current,
          requests: [
            savedRequest,
            ...current.requests.filter((item) => item.id !== savedRequest.id),
          ],
        }));
      }
      if (response?.data?.payment_required) {
        const payment = response.data.payment;
        if (payment.payment_method === 'paystack') {
          await Linking.openURL(payment.authorization_url);
          Toast.show({ type: 'info', text1: 'Paystack opened', text2: 'Return to Amana RentalHub after payment to see your request status.' });
        } else {
          setBankCheckout({ amount: payment.amount, reference: payment.reference });
        }
      } else {
        Toast.show({ type: 'success', text1: response?.message || 'Your request is waiting for assignment.' });
      }
    } catch (requestError) {
      const currentFee = requestError?.response?.data?.data?.agent_access_fee;
      if (currentFee) {
        setStatus((current) => ({ ...current, agent_access_fee: currentFee }));
        setPaymentConsent(false);
      }
      const pending = requestError?.response?.data?.data?.pending_request;
      if (pending) {
        setStateId(String(pending.state_id));
        setLgaName(pending.lga_name);
        setPropertyId(String(pending.property_id || ''));
        refreshStatus();
      }
      setError(requestError?.response?.data?.message || 'Could not submit the request.');
    } finally {
      setSubmitting(false);
    }
  };

  const selectProperty = (option) => {
    setPropertyId(option.value);
    const property = properties.find((item) => String(item.id) === String(option.value));
    if (property) {
      setStateId(String(property.state_id || ''));
      setLgaName(property.lga_name || '');
    }
  };

  return (
    <View style={styles.card}>
      <AppText style={styles.title}>Request Amana RentalHub listing assistance</AppText>
      <AppText style={styles.body}>
        Landlords who paid for agent access during sign-up will not be charged again. Other landlords must pay the current fee before their request is sent for assignment.
      </AppText>
      {!status.agent_access_paid ? (
        <View style={styles.paymentNotice}>
          <AppText style={styles.paymentAmount}>
            Current fee: ₦{Number(status.agent_access_fee?.amount || 0).toLocaleString()}
          </AppText>
          <AppText style={styles.body}>Choose Paystack or bank transfer. The request is sent to staff only after payment is confirmed.</AppText>
          {['paystack', 'bank_transfer'].map((method) => (
            <TouchableOpacity
              key={method}
              accessibilityRole="radio"
              accessibilityState={{ selected: paymentMethod === method }}
              onPress={() => setPaymentMethod(method)}
              style={[styles.paymentMethod, paymentMethod === method && styles.paymentMethodSelected]}
            >
              <AppText style={styles.paymentMethodText}>
                {paymentMethod === method ? '● ' : '○ '}{method === 'paystack' ? 'Paystack' : 'Bank transfer'}
              </AppText>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            accessibilityRole="checkbox"
            accessibilityState={{ checked: paymentConsent }}
            onPress={() => setPaymentConsent((current) => !current)}
            style={styles.consent}
          >
            <AppText style={styles.body}>
              {paymentConsent ? '☑ ' : '☐ '}I agree to pay ₦{Number(status.agent_access_fee?.amount || 0).toLocaleString()} for agent access.
            </AppText>
          </TouchableOpacity>
        </View>
      ) : (
        <AppText style={styles.paidNotice}>Your sign-up agent-access payment is already recorded; no second charge is needed.</AppText>
      )}

      {loading ? <ActivityIndicator color={colors.blue} style={styles.loading} /> : null}
      {error ? <AppText accessibilityRole="alert" style={styles.error}>{error}</AppText> : null}

      {status.assignments.map((assignment) => (
        <View key={assignment.id} style={styles.statusBox}>
          <AppText style={styles.statusTitle}>An active property agent is already assigned.</AppText>
          {assignment.agent_name ? <AppText style={styles.body}>{assignment.agent_name}</AppText> : null}
        </View>
      ))}
      {status.requests.map((request) => (
        <View key={request.id} style={styles.statusBox}>
          <AppText style={styles.statusTitle}>
            {request.property_title || 'Listing assistance'} · {request.lga_name}, {request.state_name}
          </AppText>
          <AppText style={styles.body}>
            {request.status === 'awaiting_payment'
              ? request.transfer_status === 'awaiting_approval'
                ? 'Your bank-transfer proof is awaiting review.'
                : request.transfer_status === 'rejected'
                  ? `Transfer proof was rejected. ${request.transfer_review_note || 'Retry with a clear receipt.'}`
                  : request.recorded_payment_method === 'bank_transfer'
                    ? 'Complete your bank transfer and submit the transfer proof.'
                    : 'Complete Paystack checkout, then refresh this status.'
              : request.status === 'awaiting_assignment'
                ? 'Saved and awaiting assignment.'
                : request.status === 'assigned' ? 'Agent assigned.' : 'Request cancelled.'}
          </AppText>
        </View>
      ))}

      {showPropertyPicker && properties.length > 0 ? (
        <SelectField
          label="Property (optional)"
          value={properties.find((item) => String(item.id) === propertyId)?.title || ''}
          placeholder="Choose a property or request for a new listing"
          onPress={() => setPropertyPickerOpen(true)}
          disabled={Boolean(status.assignments.length)}
        />
      ) : null}
      <SelectField
        label="State"
        value={selectedState?.state_name || ''}
        placeholder="Select State"
        onPress={() => setStatePickerOpen(true)}
        disabled={loading || Boolean(status.assignments.length)}
      />
      <SelectField
        label="LGA"
        value={lgaName}
        placeholder="Select LGA"
        onPress={() => setLgaPickerOpen(true)}
        disabled={!stateId || Boolean(status.assignments.length)}
      />
      {pendingRequest ? <AppText style={styles.pending}>A matching request is already awaiting assignment.</AppText> : null}
      <Button
        title={submitting
          ? 'Submitting…'
          : awaitingPaymentRequest?.transfer_status === 'awaiting_approval'
            ? 'Transfer proof awaiting review'
            : awaitingPaymentRequest
              ? 'Continue with existing payment'
            : status.agent_access_paid
              ? 'Request listing assistance'
              : `Pay ₦${Number(status.agent_access_fee?.amount || 0).toLocaleString()} and request assistance`}
        onPress={submitRequest}
        loading={submitting}
        disabled={loading || Boolean(status.assignments.length) || Boolean(pendingRequest) || awaitingPaymentRequest?.transfer_status === 'awaiting_approval' || (!status.agent_access_paid && !awaitingPaymentRequest && !paymentConsent)}
      />
      {awaitingPaymentRequest ? (
        <Button title="Refresh payment status" onPress={refreshStatus} variant="outline" />
      ) : null}
      {bankCheckout ? (
        <BankTransferCheckout
          visible
          mode="agent_access"
          amount={bankCheckout.amount}
          reference={bankCheckout.reference}
          onClose={() => setBankCheckout(null)}
          onSubmitted={() => {
            setBankCheckout(null);
            refreshStatus();
            Toast.show({ type: 'success', text1: 'Transfer proof submitted for review.' });
          }}
        />
      ) : null}

      <OptionPickerModal
        visible={statePickerOpen}
        title="Select State"
        options={stateOptions}
        selectedValue={stateId}
        searchable
        onClose={() => setStatePickerOpen(false)}
        onSelect={(option) => {
          setStateId(option.value);
          setLgaName('');
          setPropertyId('');
        }}
      />
      <OptionPickerModal
        visible={lgaPickerOpen}
        title="Select LGA"
        options={lgaOptions}
        selectedValue={lgaName}
        searchable
        onClose={() => setLgaPickerOpen(false)}
        onSelect={(option) => setLgaName(option.value)}
      />
      <OptionPickerModal
        visible={propertyPickerOpen}
        title="Choose property"
        options={propertyOptions}
        selectedValue={propertyId}
        searchable
        onClose={() => setPropertyPickerOpen(false)}
        onSelect={selectProperty}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: radius.lg, borderWidth: 1, marginBottom: 18, padding: 16 },
  title: { color: colors.navy, fontFamily: typography.semibold, fontSize: typeScale.md, lineHeight: 26 },
  body: { color: colors.muted, fontFamily: typography.regular, fontSize: typeScale.xs, lineHeight: 19, marginTop: 5 },
  loading: { marginVertical: 12 },
  error: { color: colors.danger, fontFamily: typography.medium, fontSize: typeScale.xs, lineHeight: 18, marginTop: 10 },
  statusBox: { backgroundColor: colors.surface, borderRadius: radius.md, marginTop: 12, padding: 10 },
  statusTitle: { color: colors.text, fontFamily: typography.semibold, fontSize: typeScale.xs, lineHeight: 18 },
  pending: { color: '#A15C00', fontFamily: typography.medium, fontSize: typeScale.xs, lineHeight: 18, marginBottom: 8 },
  paymentNotice: { backgroundColor: '#f0f9ff', borderColor: '#bae6fd', borderRadius: radius.md, borderWidth: 1, marginTop: 12, padding: 12 },
  paymentAmount: { color: colors.navy, fontFamily: typography.semibold, fontSize: typeScale.sm, lineHeight: 21 },
  paymentMethod: { borderColor: colors.border, borderRadius: radius.md, borderWidth: 1, marginTop: 8, padding: 10 },
  paymentMethodSelected: { backgroundColor: colors.surfaceBlue, borderColor: colors.blue },
  paymentMethodText: { color: colors.text, fontFamily: typography.medium, fontSize: typeScale.xs },
  consent: { marginTop: 10 },
  paidNotice: { color: colors.success, fontFamily: typography.semibold, fontSize: typeScale.xs, lineHeight: 19, marginTop: 10 },
});

export default ListingAssistancePanel;
