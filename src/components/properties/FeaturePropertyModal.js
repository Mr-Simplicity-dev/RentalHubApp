import React, { useMemo, useState } from 'react';
import { Linking, Modal, StyleSheet, TouchableOpacity, View } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import Toast from 'react-native-toast-message';
import AppText from '../common/AppText';
import Button from '../common/Button';
import useNativePaystackCheckout from '../../hooks/useNativePaystackCheckout';
import { getPaystackAuthorizationUrl } from '../../services/nativePaymentService';
import { paymentService } from '../../services/paymentService';
import { getErrorMessage } from '../../utils/http';
import { colors, radius, typography, typeScale } from '../../theme';

const formatDate = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
};

const FeaturePropertyModal = ({ visible, property, plan, onClose, onBankTransfer, onUpdated }) => {
  const [method, setMethod] = useState('paystack');
  const [starting, setStarting] = useState(false);
  const { openNativeCheckout, NativePaystackCheckoutModal } = useNativePaystackCheckout();

  const active = useMemo(() => {
    if (!property) return false;
    if (property.featured_active === true) return true;
    if (!property.featured) return false;
    return !property.featured_until || new Date(property.featured_until) > new Date();
  }, [property]);

  if (!visible || !property) return null;

  const price = Number(plan?.price || 10000);
  const days = Number(plan?.duration_days || 30);
  const planId = plan?.id || 'featured_listing_30';
  const featuredUntil = formatDate(property.featured_until);

  const start = async () => {
    setStarting(true);
    try {
      const response = await paymentService.initializeListingPayment(planId, property.id, method);
      if (!response?.success) {
        throw new Error(response?.message || 'Could not start the featured payment');
      }

      if (method === 'bank_transfer') {
        onClose?.();
        onBankTransfer?.(response.data);
        return;
      }

      const reference = response.data?.reference;
      if (!reference) throw new Error('Paystack did not return a payment reference');

      onClose?.();
      openNativeCheckout({
        transaction: response.data,
        title: 'Feature property',
        subtitle: `${property.title} • ${days} days`,
        amountLabel: `₦${price.toLocaleString()}`,
        onSuccess: async () => {
          try {
            await paymentService.verifyListingPayment(reference);
            Toast.show({
              type: 'success',
              text1: 'Payment confirmed',
              text2: 'This property is now featured.',
            });
            onUpdated?.();
          } catch (error) {
            Toast.show({
              type: 'error',
              text1: 'Payment received, but confirmation failed',
              text2: getErrorMessage(error, 'Please refresh My Properties.'),
            });
          }
        },
        onBrowserFallback: async (checkout) => {
          const url = getPaystackAuthorizationUrl(checkout?.transaction || response.data);
          if (url) {
            await Linking.openURL(url);
          } else {
            Toast.show({ type: 'error', text1: 'Could not open Paystack', text2: 'Please try again.' });
          }
        },
      });
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: 'Could not start featured payment',
        text2: getErrorMessage(error, 'Please try again.'),
      });
    } finally {
      setStarting(false);
    }
  };

  const disabled = !property.is_verified || !property.is_available;

  return (
    <>
      <Modal visible transparent animationType="slide" onRequestClose={onClose}>
        <View style={styles.overlay}>
          <View style={styles.sheet}>
            <View style={styles.header}>
              <View style={{ flex: 1 }}>
                <AppText style={styles.eyebrow}>FEATURED PLACEMENT</AppText>
                <AppText style={styles.title}>{active ? 'Extend featured placement' : 'Feature this property'}</AppText>
                <AppText style={styles.propertyName} numberOfLines={2}>{property.title}</AppText>
              </View>
              <TouchableOpacity onPress={onClose} accessibilityRole="button" style={styles.close}>
                <Icon name="close" size={24} color={colors.muted} />
              </TouchableOpacity>
            </View>

            <View style={styles.body}>
              <View style={styles.priceCard}>
                <AppText style={styles.price}>₦{price.toLocaleString()}</AppText>
                <AppText style={styles.priceNote}>
                  {days} days of featured placement. Your normal listing expiry does not change.
                </AppText>
                {active && featuredUntil ? (
                  <AppText style={styles.priceNote}>
                    Current featured placement ends {featuredUntil}. This purchase extends it.
                  </AppText>
                ) : null}
              </View>

              <AppText style={styles.sectionTitle}>How do you want to pay?</AppText>
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => setMethod('paystack')}
                style={[styles.choice, method === 'paystack' && styles.choiceActive]}>
                <Icon name="card-outline" size={22} color={method === 'paystack' ? colors.blue : colors.muted} />
                <View style={{ flex: 1 }}>
                  <AppText style={styles.choiceTitle}>Pay now with Paystack</AppText>
                  <AppText style={styles.choiceText}>The badge appears after the server confirms the payment.</AppText>
                </View>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => setMethod('bank_transfer')}
                style={[styles.choice, method === 'bank_transfer' && styles.choiceActive]}>
                <Icon name="business-outline" size={22} color={method === 'bank_transfer' ? colors.blue : colors.muted} />
                <View style={{ flex: 1 }}>
                  <AppText style={styles.choiceTitle}>Bank transfer</AppText>
                  <AppText style={styles.choiceText}>Send proof after paying. A super admin approves it before the badge appears.</AppText>
                </View>
              </TouchableOpacity>

              {disabled ? (
                <View style={styles.warning}>
                  <Icon name="alert-circle-outline" size={18} color="#B46B00" />
                  <AppText style={styles.warningText}>Only verified and available properties can be featured.</AppText>
                </View>
              ) : null}

              <View style={styles.actions}>
                <Button title="Cancel" onPress={onClose} variant="outline" style={{ flex: 1 }} />
                <Button
                  title={starting ? 'Starting…' : method === 'paystack' ? 'Continue to Paystack' : 'Show bank account'}
                  onPress={start}
                  loading={starting}
                  disabled={starting || disabled}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
          </View>
        </View>
      </Modal>
      {NativePaystackCheckoutModal}
    </>
  );
};

const styles = StyleSheet.create({
  overlay: { backgroundColor: 'rgba(0,0,0,0.5)', flex: 1, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    maxHeight: '92%',
  },
  header: {
    alignItems: 'flex-start',
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  eyebrow: { color: colors.blue, fontFamily: typography.bold, fontSize: typeScale.xs, lineHeight: 18, letterSpacing: 0.8 },
  title: { color: colors.ink, fontFamily: typography.bold, fontSize: typeScale.lg, lineHeight: 28, marginTop: 2 },
  propertyName: { color: colors.muted, fontFamily: typography.regular, fontSize: typeScale.xs, lineHeight: 18, marginTop: 2 },
  close: { padding: 4 },
  body: { gap: 12, padding: 18, paddingBottom: 28 },
  priceCard: { backgroundColor: '#FFFAEB', borderColor: '#FDE68A', borderRadius: radius.lg, borderWidth: 1, padding: 14 },
  price: { color: '#92400E', fontFamily: typography.bold, fontSize: typeScale.xl, lineHeight: 34 },
  priceNote: { color: '#92400E', fontFamily: typography.regular, fontSize: typeScale.xs, lineHeight: 18, marginTop: 4 },
  sectionTitle: { color: colors.ink, fontFamily: typography.semibold, fontSize: typeScale.sm, lineHeight: 22, marginTop: 4 },
  choice: {
    alignItems: 'flex-start',
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    padding: 13,
  },
  choiceActive: { backgroundColor: colors.surfaceBlue, borderColor: colors.blue },
  choiceTitle: { color: colors.ink, fontFamily: typography.semibold, fontSize: typeScale.sm, lineHeight: 21 },
  choiceText: { color: colors.muted, fontFamily: typography.regular, fontSize: typeScale.xs, lineHeight: 18, marginTop: 2 },
  warning: { alignItems: 'flex-start', backgroundColor: '#FFF6DD', borderRadius: radius.md, flexDirection: 'row', gap: 8, padding: 11 },
  warningText: { color: '#92400E', flex: 1, fontFamily: typography.regular, fontSize: typeScale.xs, lineHeight: 18 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 6 },
});

export default FeaturePropertyModal;
