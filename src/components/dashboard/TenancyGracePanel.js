import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import { typeScale } from '../../theme';
import React, { useEffect, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import TextInput from '../common/AppTextInput';
import Toast from 'react-native-toast-message';
import Button from '../common/Button';
import SelectField from '../common/SelectField';
import OptionPickerModal from '../common/OptionPickerModal';
import { paymentService } from '../../services/paymentService';
import { getErrorMessage, pickList } from '../../utils/http';

import AppText from '../../components/common/AppText';
const TenancyGracePanel = ({ userType }) => {
  useInterfaceLanguage();
  const normalizedUserType = String(userType || '').trim().toLowerCase();
  const isTenant = normalizedUserType === 'tenant' || normalizedUserType === 'user';
  const isLandlord = normalizedUserType === 'landlord';

  const [loading, setLoading] = useState(false);
  const [eligiblePayments, setEligiblePayments] = useState([]);
  const [myRequests, setMyRequests] = useState([]);
  const [landlordRequests, setLandlordRequests] = useState([]);
  const [landlordFilter, setLandlordFilter] = useState('pending');
  const [showPaymentPicker, setShowPaymentPicker] = useState(false);
  const [form, setForm] = useState({
    payment_id: '',
    requested_duration_days: '',
    requested_duration_months: '',
    tenant_note: '',
  });
  const [approveForm, setApproveForm] = useState({
    approved_duration_days: '',
    approved_duration_months: '',
    landlord_note: '',
  });
  const [rejectNote, setRejectNote] = useState('');
  const [activeRequestId, setActiveRequestId] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [visibleMyRequests, setVisibleMyRequests] = useState(8);
  const [visibleLandlordRequests, setVisibleLandlordRequests] = useState(8);

  const loadTenantData = async () => {
    try {
      setLoading(true);
      const [eligibleRes, historyRes] = await Promise.all([
        paymentService.getEligibleGracePayments(),
        paymentService.getMyGraceRequests(),
      ]);
      setEligiblePayments(pickList(eligibleRes, ['data']) || []);
      setMyRequests(pickList(historyRes, ['data']) || []);
      setLoadError(false);
    } catch (error) {
      setLoadError(true);
      Toast.show({
        type: 'error',
        text1: ui("Grace period"),
        text2: getErrorMessage(error, 'Could not load grace data'),
      });
    } finally {
      setLoading(false);
    }
  };

  const loadLandlordData = async () => {
    try {
      setLoading(true);
      const response = await paymentService.getLandlordGraceRequests(landlordFilter);
      setLandlordRequests(pickList(response, ['data']) || []);
      setLoadError(false);
    } catch (error) {
      setLoadError(true);
      Toast.show({
        type: 'error',
        text1: ui("Grace requests"),
        text2: getErrorMessage(error, 'Could not load requests'),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isTenant) loadTenantData();
    if (isLandlord) loadLandlordData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userType, landlordFilter]);

  const submitTenantRequest = async () => {
    if (!form.payment_id) {
      Toast.show({ type: 'error', text1: ui("Select a tenancy payment") });
      return;
    }
    if (!form.requested_duration_days && !form.requested_duration_months) {
      Toast.show({ type: 'error', text1: ui("Enter requested duration (days or months)") });
      return;
    }

    try {
      setLoading(true);
      const response = await paymentService.requestGracePeriod({
        payment_id: form.payment_id,
        requested_duration_days: form.requested_duration_days || undefined,
        requested_duration_months: form.requested_duration_months || undefined,
        tenant_note: form.tenant_note || undefined,
      });
      if (response.success === false) {
        throw new Error(response.message || 'Request failed');
      }
      Toast.show({ type: 'success', text1: ui("Grace request submitted") });
      setForm({
        payment_id: '',
        requested_duration_days: '',
        requested_duration_months: '',
        tenant_note: '',
      });
      await loadTenantData();
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: ui("Request failed"),
        text2: getErrorMessage(error, 'Could not submit grace request'),
      });
    } finally {
      setLoading(false);
    }
  };

  const respondLandlord = async (requestId, action) => {
    if (action === 'reject' && !rejectNote.trim()) {
      Toast.show({ type: 'error', text1: ui("Enter a rejection reason") });
      return;
    }

    try {
      setLoading(true);
      const payload =
        action === 'approve'
          ? {
              action: 'approve',
              approved_duration_days: approveForm.approved_duration_days || undefined,
              approved_duration_months: approveForm.approved_duration_months || undefined,
              landlord_note: approveForm.landlord_note || undefined,
            }
          : { action: 'reject', landlord_note: rejectNote.trim() };

      const response = await paymentService.respondToGraceRequest(requestId, payload);
      if (response.success === false) {
        throw new Error(response.message || 'Action failed');
      }
      Toast.show({ type: 'success', text1: ui("Request {value0}d", {value0: (ui(action))}) });
      setActiveRequestId(null);
      setRejectNote('');
      setApproveForm({
        approved_duration_days: '',
        approved_duration_months: '',
        landlord_note: '',
      });
      await loadLandlordData();
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: ui("Action failed"),
        text2: getErrorMessage(error, 'Could not update request'),
      });
    } finally {
      setLoading(false);
    }
  };

  const selectedPayment = eligiblePayments.find(
    (item) => String(item.id) === String(form.payment_id)
  );

  if (!isTenant && !isLandlord) return null;

  return (
    <View style={styles.wrap}>
      <AppText style={styles.heading}>{ui("Tenancy Grace Period")}</AppText>
      {loadError ? (
        <AppText style={styles.loadError}>
          {ui('Could not load grace information. Showing what is already here; reconnect and refresh.')}
        </AppText>
      ) : null}

      {isTenant ? (
        <>
          <AppText style={styles.subheading}>{ui("Request extra time after tenancy expiry.")}</AppText>
          <SelectField
            label={ui("Tenancy payment")}
            value={
              selectedPayment
                ? `${selectedPayment.property_title || 'Property'} · ${new Date(
                    selectedPayment.tenancy_expires_at
                  ).toLocaleDateString()}`
                : ''
            }
            placeholder={ui("Select payment")}
            onPress={() => setShowPaymentPicker(true)}
          />
          <TextInput
            style={styles.input}
            placeholder={ui("Requested days")}
            keyboardType="number-pad"
            value={form.requested_duration_days}
            onChangeText={(value) => setForm((prev) => ({ ...prev, requested_duration_days: value }))}
          />
          <TextInput
            style={styles.input}
            placeholder={ui("Requested months")}
            keyboardType="number-pad"
            value={form.requested_duration_months}
            onChangeText={(value) =>
              setForm((prev) => ({ ...prev, requested_duration_months: value }))
            }
          />
          <TextInput
            style={styles.input}
            placeholder={ui("Note to landlord (optional)")}
            value={form.tenant_note}
            onChangeText={(value) => setForm((prev) => ({ ...prev, tenant_note: value }))}
          />
          <Button title={ui("Submit Grace Request")} onPress={submitTenantRequest} loading={loading} />

          {myRequests.length > 0 ? (
            <>
              <AppText style={styles.sectionTitle}>{ui("Your requests")}</AppText>
              {myRequests.slice(0, visibleMyRequests).map((item) => (
                <View key={item.id} style={styles.card}>
                  <AppText style={styles.cardTitle}>{item.property_title || ui("Property")}</AppText>
                  <AppText style={styles.meta}>{ui("Status: ")}{item.status}</AppText>
                </View>
              ))}
              {visibleMyRequests < myRequests.length ? (
                <TouchableOpacity accessibilityRole="button" accessibilityLabel={ui('More')} onPress={() => setVisibleMyRequests((count) => count + 8)} style={styles.moreButton}>
                  <AppText style={styles.link}>{ui('More')}</AppText>
                </TouchableOpacity>
              ) : null}
            </>
          ) : null}

          <OptionPickerModal
            visible={showPaymentPicker}
            title={ui("Select tenancy")}
            options={eligiblePayments}
            selectedValue={form.payment_id}
            getOptionLabel={(item) =>
              `${item.property_title || 'Property'} · expires ${new Date(
                item.tenancy_expires_at
              ).toLocaleDateString()}`
            }
            getOptionValue={(item) => item.id}
            onClose={() => setShowPaymentPicker(false)}
            onSelect={(item) => setForm((prev) => ({ ...prev, payment_id: String(item.id) }))}
          />
        </>
      ) : null}

      {isLandlord ? (
        <>
          <View style={styles.chipRow}>
            {['pending', 'landlord_approved', 'landlord_rejected', 'all'].map((filter) => (
              <TouchableOpacity
                key={filter}
                style={[styles.chip, landlordFilter === filter && styles.chipActive]}
                onPress={() => setLandlordFilter(filter)}
              >
                <AppText
                  style={[styles.chipText, landlordFilter === filter && styles.chipTextActive]}
                >
                  {filter.replace(/_/g, ' ')}
                </AppText>
              </TouchableOpacity>
            ))}
          </View>
          <Button title={ui("Refresh")} onPress={loadLandlordData} loading={loading} />
          {landlordRequests.slice(0, visibleLandlordRequests).map((item) => (
            <View key={item.id} style={styles.card}>
              <AppText style={styles.cardTitle}>
                {item.tenant_name || ui("Tenant")} · {item.property_title || ui("Property")}
              </AppText>
              <AppText style={styles.meta}>{ui("Status: ")}{item.status}</AppText>
              {activeRequestId === item.id ? (
                <>
                  <TextInput
                    style={styles.input}
                    placeholder={ui("Approved days")}
                    keyboardType="number-pad"
                    value={approveForm.approved_duration_days}
                    onChangeText={(value) =>
                      setApproveForm((prev) => ({ ...prev, approved_duration_days: value }))
                    }
                  />
                  <TextInput
                    style={styles.input}
                    placeholder={ui("Approved months")}
                    keyboardType="number-pad"
                    value={approveForm.approved_duration_months}
                    onChangeText={(value) =>
                      setApproveForm((prev) => ({ ...prev, approved_duration_months: value }))
                    }
                  />
                  <TextInput
                    style={styles.input}
                    placeholder={ui("Landlord note")}
                    value={approveForm.landlord_note}
                    onChangeText={(value) =>
                      setApproveForm((prev) => ({ ...prev, landlord_note: value }))
                    }
                  />
                  <TextInput
                    style={styles.input}
                    placeholder={ui("Rejection reason")}
                    value={rejectNote}
                    onChangeText={setRejectNote}
                  />
                  <View style={styles.row}>
                    <TouchableOpacity style={styles.actionButton} accessibilityRole="button" accessibilityLabel={ui('Approve')} onPress={() => respondLandlord(item.id, 'approve')}>
                      <AppText style={styles.link}>{ui("Approve")}</AppText>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.actionButton} accessibilityRole="button" accessibilityLabel={ui('Reject')} onPress={() => respondLandlord(item.id, 'reject')}>
                      <AppText style={styles.danger}>{ui("Reject")}</AppText>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.actionButton} accessibilityRole="button" accessibilityLabel={ui('Cancel')} onPress={() => setActiveRequestId(null)}>
                      <AppText style={styles.meta}>{ui("Cancel")}</AppText>
                    </TouchableOpacity>
                  </View>
                </>
              ) : (
                <TouchableOpacity style={styles.actionButton} accessibilityRole="button" accessibilityLabel={ui('Review')} onPress={() => setActiveRequestId(item.id)}>
                  <AppText style={styles.link}>{ui("Review")}</AppText>
                </TouchableOpacity>
              )}
            </View>
          ))}
          {visibleLandlordRequests < landlordRequests.length ? (
            <TouchableOpacity accessibilityRole="button" accessibilityLabel={ui('More')} onPress={() => setVisibleLandlordRequests((count) => count + 8)} style={styles.moreButton}>
              <AppText style={styles.link}>{ui('More')}</AppText>
            </TouchableOpacity>
          ) : null}
        </>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    marginTop: 16,
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
  },
  heading: { fontSize: typeScale.md, lineHeight: 26, fontWeight: '700', color: '#0f172a' },
  subheading: { fontSize: typeScale.xs, lineHeight: 18, color: '#64748b', marginTop: 4, marginBottom: 10 },
  sectionTitle: { fontSize: typeScale.base, lineHeight: 24, fontWeight: '600', marginTop: 12, color: '#0f172a' },
  input: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    padding: 10,
    marginTop: 8,
    fontSize: typeScale.sm,
    lineHeight: 20,
  },
  card: {
    marginTop: 10,
    padding: 10,
    backgroundColor: '#f8fafc',
    borderRadius: 8,
  },
  cardTitle: { fontSize: typeScale.sm, lineHeight: 20, fontWeight: '600', color: '#0f172a' },
  meta: { fontSize: typeScale.xs, lineHeight: 18, color: '#64748b', marginTop: 4 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 8 },
  chip: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chipActive: { backgroundColor: '#1769E0', borderColor: '#1769E0' },
  chipText: { fontSize: typeScale.xs, lineHeight: 18, color: '#334155' },
  chipTextActive: { color: '#fff' },
  row: { flexDirection: 'row', gap: 12, marginTop: 8, flexWrap: 'wrap' },
  actionButton: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 8 },
  link: { color: '#2563eb', fontWeight: '600' },
  loadError: { color: '#b45309', fontSize: typeScale.xs, lineHeight: 18, marginTop: 6 },
  moreButton: { alignItems: 'center', justifyContent: 'center', minHeight: 48 },
  danger: { color: '#dc2626', fontWeight: '600' },
});

export default TenancyGracePanel;
