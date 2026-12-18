import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import React, { useEffect, useState } from 'react';
import {Alert, StyleSheet, TouchableOpacity, View} from 'react-native';
import Toast from 'react-native-toast-message';
import { transportationService } from '../../services/transportationService';
import { getErrorMessage } from '../../utils/http';
import { recoverPayment, savePendingPayment } from '../../services/paymentRecoveryService';
import useNativePaystackCheckout from '../../hooks/useNativePaystackCheckout';
import { hasPaystackCheckout } from '../../services/nativePaymentService';
import {
  formatNaira,
  InfoRow,
  PremiumButton,
  PremiumCard,
  PremiumCenter,
  PremiumHero,
  PremiumScreen,
  PremiumSectionTitle,
  StatusPill,
} from '../../components/common/PremiumLayout';
import { colors, radius, typography, typeScale } from '../../theme';

import AppText from '../../components/common/AppText';
import FinancialReceiptModal from '../../components/payments/FinancialReceiptModal';
const STATUS_COLORS = {
  pending: '#B7791F',
  confirmed: colors.blue,
  scheduled: colors.navySoft,
  in_progress: '#0891B2',
  completed: colors.success,
  cancelled: colors.danger,
  rescheduled: '#EA580C',
};

const TransportationBookingDetailScreen = ({ route, navigation }) => {
  useInterfaceLanguage();
  const { bookingId } = route?.params || {};
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showReceipt, setShowReceipt] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [paying, setPaying] = useState(false);
  const { openNativeCheckout, NativePaystackCheckoutModal } = useNativePaystackCheckout();

  useEffect(() => {
    loadBookingDetails();
  }, [bookingId]);

  const loadBookingDetails = async () => {
    setLoading(true);
    try {
      const response = await transportationService.getBookingDetails(bookingId);
      setBooking(response?.data);
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: ui("Load Failed"),
        text2: getErrorMessage(error, 'Could not load booking details'),
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    Alert.alert(
      ui("Cancel Booking"),
      ui("Are you sure you want to cancel this transportation booking?"),
      [
        { text: ui("No"), style: 'cancel' },
        {
          text: ui("Yes, Cancel"),
          style: 'destructive',
          onPress: async () => {
            setCancelling(true);
            try {
              await transportationService.cancelBooking(bookingId);
              Toast.show({ type: 'success', text1: ui("Booking cancelled") });
              loadBookingDetails();
            } catch (error) {
              Toast.show({
                type: 'error',
                text1: ui("Failed to cancel"),
                text2: getErrorMessage(error),
              });
            } finally {
              setCancelling(false);
            }
          },
        },
      ]
    );
  };

  const handlePay = async () => {
    setPaying(true);
    try {
      const response = await transportationService.initializeBookingPayment(bookingId);
      if (response?.success) {
        const reference = response.data?.reference;
        if (reference) {
          await savePendingPayment({
            flow: 'transportation',
            reference,
            bookingId,
          });
        }
        if (hasPaystackCheckout(response.data)) {
          openNativeCheckout({
            transaction: response.data,
            title: ui("Pay transportation booking"),
            subtitle: ui("Complete your transport booking with secure in-app Paystack card payment."),
            amountLabel: formatNaira(booking?.total_price, ''),
            onSuccess: (paymentResponse) =>
              completeNativePayment(paymentResponse?.reference || reference),
            onBrowserFallback: () => {
              Toast.show({
                type: 'info',
                text1: ui("Paystack checkout opened"),
                text2: ui("Complete payment securely, then return to Amana RentalHub."),
              });
            },
          });
        } else if (reference) {
          await completeNativePayment(reference);
        }
      } else {
        Toast.show({ type: 'error', text1: response?.message || ui("Payment initialization failed") });
      }
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: ui("Payment Error"),
        text2: getErrorMessage(error),
      });
    } finally {
      setPaying(false);
    }
  };

  const completeNativePayment = async (reference) => {
    if (!reference) return;

    try {
      const response = await recoverPayment({
        reference,
        fallbackFlow: 'transportation',
      });
      if (response?.success) {
        Toast.show({ type: 'success', text1: ui("Payment verified") });
        await loadBookingDetails();
      } else {
        Toast.show({ type: 'error', text1: response?.message || ui("Payment verification failed") });
      }
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: ui("Verification Error"),
        text2: getErrorMessage(error),
      });
    }
  };

  if (loading) {
    return <PremiumCenter loading title={ui("Loading booking")} message={ui("Fetching your transportation booking details.")} />;
  }

  if (!booking) {
    return (
      <PremiumCenter
        tone="danger"
        icon="alert-circle-outline"
        title={ui("Booking unavailable")}
        message={ui("We could not load this transportation booking. Reconnect and try again.")}
        actionLabel={ui("Try again")}
        onAction={loadBookingDetails}
      />
    );
  }

  const canCancel = ['pending', 'confirmed'].includes(booking.status);
  const canPay = booking.status === 'pending' && !booking.payment_status;
  const statusColor = STATUS_COLORS[booking.status] || colors.muted;

  return (
    <>
      <PremiumScreen>
        <PremiumHero
          eyebrow={ui("Transportation")}
          title={booking.service_name || ui("Transportation booking")}
          subtitle={ui("Track trip details, payment status and next actions from one clean screen.")}
          icon="car-outline"
          right={<StatusPill label={booking.status || ui("pending")} color={statusColor} />}
        />

        <PremiumButton title={ui('Ask the transport team')} icon="mail-outline" variant="secondary" onPress={() => navigation.navigate('ContactWidget', { initialView: 'form', topic: 'transport', bookingId })} />

        <PremiumCard>
          <PremiumSectionTitle title={ui("Trip details")} subtitle={ui("Pickup, destination and schedule.")} />
          <InfoRow icon="location-outline" label={ui("Pickup")} value={booking.pickup_address} />
          <InfoRow icon="navigate-outline" label={ui("Destination")} value={booking.destination_address} />
          <InfoRow icon="calendar-outline" label={ui("Date & time")} value={`${booking.booking_date || '—'} at ${booking.booking_time || '—'}`} />
          <InfoRow icon="resize-outline" label={ui("Distance")} value={booking.estimated_distance_km ? `${booking.estimated_distance_km} km` : '—'} />
        </PremiumCard>

        <PremiumCard>
          <PremiumSectionTitle title={ui("Payment")} subtitle={ui("Charges and payment completion status.")} />
          <View style={styles.priceLine}>
            <AppText style={styles.priceLabel}>{ui("Base price")}</AppText>
            <AppText style={styles.priceValue}>{booking.base_price == null ? '—' : formatNaira(booking.base_price)}</AppText>
          </View>
          <View style={styles.priceLine}>
            <AppText style={styles.priceLabel}>{ui("Distance charge")}</AppText>
            <AppText style={styles.priceValue}>{booking.distance_price == null ? '—' : formatNaira(booking.distance_price)}</AppText>
          </View>
          <View style={styles.totalPanel}>
            <View>
              <AppText style={styles.totalLabel}>{ui("Total")}</AppText>
              {['completed', 'paid', 'success'].includes(String(booking?.payment_status || '').toLowerCase()) ? (
                <TouchableOpacity
                  onPress={() => setShowReceipt(true)}
                  style={{ marginBottom: 8, alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: '#0284C7', backgroundColor: '#F0F9FF' }}
                >
                  <AppText style={{ color: '#0284C7', fontSize: 12, fontWeight: '600' }}>{ui('View receipt')}</AppText>
                </TouchableOpacity>
              ) : null}
              <AppText style={styles.paymentStatus}>{ui("Payment")}{booking.payment_status ? (booking.payment_status === "paid" ? ui("completed") : ui(booking.payment_status)) : ui("unknown")}
              </AppText>
            </View>
            <AppText style={styles.totalValue}>{booking.total_price == null ? '—' : formatNaira(booking.total_price)}</AppText>
          </View>
        </PremiumCard>

        {booking.items_description ? (
          <PremiumCard>
            <PremiumSectionTitle title={ui("Items")} />
            <AppText style={styles.bodyText}>{booking.items_description}</AppText>
          </PremiumCard>
        ) : null}

        {booking.special_requirements ? (
          <PremiumCard>
            <PremiumSectionTitle title={ui("Special requirements")} />
            <AppText style={styles.bodyText}>{booking.special_requirements}</AppText>
          </PremiumCard>
        ) : null}

        <View style={styles.actions}>
          <PremiumButton title={ui("Track service")} icon="navigate-outline" variant="secondary" onPress={() => navigation.navigate("TransportationLiveTracking", { bookingId })} />
          {canPay ? (
            <PremiumButton
              title={ui("Pay now")}
              icon="card-outline"
              loading={paying}
              disabled={paying}
              onPress={handlePay}
            />
          ) : null}
          {canCancel ? (
            <PremiumButton
              title={ui("Cancel booking")}
              variant="ghost"
              icon="close-circle-outline"
              loading={cancelling}
              disabled={cancelling}
              onPress={handleCancel}
            />
          ) : null}
        </View>
      </PremiumScreen>
      <FinancialReceiptModal
        visible={showReceipt}
        onClose={() => setShowReceipt(false)}
        record={{
          documentType: ui('Transportation receipt'),
          subtitle: booking.service_name || ui('Transportation booking'),
          receiptNumber: booking.payment_reference || booking.reference || `#${bookingId}`,
          status: booking.payment_status === 'paid' ? ui('completed') : (booking.payment_status || ui('unknown')),
          date: [booking.booking_date, booking.booking_time].filter(Boolean).join(' ') || undefined,
          reference: booking.payment_reference || booking.reference || undefined,
          currency: 'NGN',
          contextRows: [
            ...(booking.pickup_address ? [{ label: ui('Pickup'), value: booking.pickup_address }] : []),
            ...(booking.destination_address ? [{ label: ui('Destination'), value: booking.destination_address }] : []),
            { label: ui('Booking status'), value: booking.status || ui('pending') },
          ],
          items: [
            ...(booking.base_price != null ? [{ label: ui('Base price'), amount: formatNaira(booking.base_price) }] : []),
            ...(booking.distance_price != null ? [{ label: ui('Distance charge'), amount: formatNaira(booking.distance_price) }] : []),
          ],
          totalLabel: ui('Total'),
          total: booking.total_price == null ? '—' : formatNaira(booking.total_price),
        }}
      />
      {NativePaystackCheckoutModal}
    </>
  );
};

const styles = StyleSheet.create({
  priceLine: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  priceLabel: {
    color: colors.text,
    fontFamily: typography.regular,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  priceValue: {
    color: colors.ink,
    fontFamily: typography.semibold,
    fontSize: typeScale.sm,
    lineHeight: 20,
  },
  totalPanel: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBlue,
    borderColor: '#CFE2FF',
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    padding: 14,
  },
  totalLabel: {
    color: colors.ink,
    fontFamily: typography.bold,
    fontSize: typeScale.sm,
    lineHeight: 20,
  },
  paymentStatus: {
    color: colors.muted,
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 3,
  },
  totalValue: {
    color: colors.blue,
    fontFamily: typography.bold,
    fontSize: typeScale.lg,
    lineHeight: 28,
  },
  bodyText: {
    color: colors.text,
    fontFamily: typography.regular,
    fontSize: typeScale.reading,
    lineHeight: 22,
  },
  actions: {
    gap: 10,
    marginTop: 2,
  },
});

export default TransportationBookingDetailScreen;
