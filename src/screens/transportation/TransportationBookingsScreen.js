import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import React, { useEffect, useState } from 'react';
import {ActivityIndicator, StyleSheet, TouchableOpacity, View} from 'react-native';
import Toast from 'react-native-toast-message';
import {
  InfoRow,
  PremiumCard,
  PremiumHero,
  PremiumListScreen,
  StatusPill,
  formatNaira,
} from '../../components/common/PremiumLayout';
import { transportationService } from '../../services/transportationService';
import { getErrorMessage } from '../../utils/http';
import { colors, typography, typeScale } from '../../theme';

import AppText from '../../components/common/AppText';
import AnimatedCount from '../../components/dashboard/AnimatedCount';
import TourTarget from '../../components/tour/TourTarget';
const STATUS_COLORS = {
  pending: colors.warning,
  confirmed: colors.blue,
  scheduled: colors.navySoft,
  in_progress: colors.info || '#06B6D4',
  completed: colors.success,
  cancelled: colors.danger,
  rescheduled: colors.warning,
};

const STATUS_LABELS = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  scheduled: 'Scheduled',
  in_progress: 'In progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
  rescheduled: 'Rescheduled',
};

const StatCard = ({ value, label, tone }) => { useInterfaceLanguage(); return (<PremiumCard style={styles.statCard}>
    <AnimatedCount value={value ?? '—'} style={[styles.statNumber, tone ? { color: tone } : null]} />
    <AppText style={styles.statLabel}>{label}</AppText>
  </PremiumCard>); };

const TransportationBookingsScreen = ({ navigation }) => {
  useInterfaceLanguage();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [stats, setStats] = useState(null);
  const [loadError, setLoadError] = useState(false);

  const loadBookings = async (pageNum = 1, isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else if (pageNum === 1) setLoading(true);

    try {
      const [bookingsRes, statsRes] = await Promise.all([
        transportationService.getMyBookings({ page: pageNum, limit: 8 }),
        transportationService.getTenantStats(),
      ]);

      const newBookings = bookingsRes?.data || [];
      if (pageNum === 1) {
        setBookings(newBookings);
      } else {
        setBookings((prev) => [...prev, ...newBookings]);
      }

      setStats(statsRes?.data);
      setLoadError(false);
      setHasMore(newBookings.length === 8);
      setPage(pageNum);
    } catch (error) {
      setLoadError(true);
      Toast.show({
        type: 'error',
        text1: ui("Load Failed"),
        text2: getErrorMessage(error, 'Could not load bookings'),
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadBookings();
  }, []);

  const handleLoadMore = () => {
    if (hasMore && !loading) {
      loadBookings(page + 1);
    }
  };

  const header = (
    <>
      <TourTarget id="tenant_services" padding={6} radius={18}>
        <PremiumHero
          eyebrow={ui("Transportation")}
          title={ui("My moving bookings")}
          subtitle={ui("Track upcoming transport jobs, route details, schedules and payment totals in a native booking timeline.")}
          icon="car-outline"
        />
      </TourTarget>
      {stats ? (
        <View style={styles.statsContainer}>
          <StatCard value={stats.total_bookings} label={ui("Total")} />
          <StatCard value={stats.upcoming_bookings} label={ui("Upcoming")} />
          <StatCard value={stats.completed_bookings} label={ui("Completed")} tone={colors.success} />
          <StatCard value={stats.pending_bookings} label={ui("Pending")} tone={colors.warning} />
        </View>
      ) : null}
    </>
  );

  return (
    <PremiumListScreen
      data={bookings}
      renderItem={({ item }) => {
        const status = item.status || 'pending';
        return (
          <TouchableOpacity
            activeOpacity={0.86}
            onPress={() => navigation.navigate('TransportationBookingDetail', { bookingId: item.id })}
          >
            <PremiumCard>
              <View style={styles.bookingHeader}>
                <View style={styles.titleBlock}>
                  <AppText style={styles.serviceName}>{item.service_name || ui("Transportation")}</AppText>
                  <AppText style={styles.routeText} numberOfLines={2}>
                    {item.pickup_address || ui("Pickup")}{ui(" to ")}{item.destination_address || ui("Destination")}
                  </AppText>
                </View>
                <StatusPill label={STATUS_LABELS[status] || status} color={STATUS_COLORS[status] || colors.muted} />
              </View>

              <InfoRow
                icon="calendar-outline"
                label={ui("Schedule")}
                value={`${item.booking_date || 'Date pending'} at ${item.booking_time || 'time pending'}`}
              />
              <InfoRow icon="cash-outline" label={ui("Total")} value={item.total_price == null ? '—' : formatNaira(item.total_price)} />
            </PremiumCard>
          </TouchableOpacity>
        );
      }}
      keyExtractor={(item) => String(item.id)}
      header={header}
      emptyTitle={loading ? 'Loading bookings' : loadError ? 'Could not load bookings' : 'No transportation bookings'}
      emptyMessage={loading ? 'Please wait while we prepare your bookings.' : loadError ? 'Reconnect and pull to refresh.' : "You haven't made any transportation bookings yet."}
      emptyIcon="car-outline"
      refreshing={refreshing}
      onRefresh={() => loadBookings(1, true)}
      ListFooterComponent={
        loading && bookings.length > 0 ? (
          <ActivityIndicator style={styles.loader} color={colors.blue} />
        ) : hasMore && bookings.length > 0 ? (
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={ui('More')} onPress={handleLoadMore} style={styles.moreButton}>
            <AppText style={styles.moreText}>{ui('More')}</AppText>
          </TouchableOpacity>
        ) : null
      }
    />
  );
};

const styles = StyleSheet.create({
  statsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 4,
  },
  statCard: {
    alignItems: 'center',
    flex: 1,
    minWidth: '22%',
    paddingHorizontal: 8,
    paddingVertical: 13,
  },
  statNumber: {
    color: colors.blue,
    fontFamily: typography.bold,
    fontSize: typeScale.lg,
    lineHeight: 28,
  },
  statLabel: {
    color: colors.muted,
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 2,
    textTransform: 'uppercase',
  },
  bookingHeader: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
  },
  titleBlock: {
    flex: 1,
  },
  serviceName: {
    color: colors.ink,
    fontFamily: typography.bold,
    fontSize: typeScale.base,
    lineHeight: 24,
  },
  routeText: {
    color: colors.muted,
    fontFamily: typography.regular,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 4,
  },
  moreButton: { alignItems: 'center', justifyContent: 'center', minHeight: 48 },
  moreText: { color: colors.blue, fontFamily: typography.semibold },
  loader: {
    paddingVertical: 20,
  },
});

export default TransportationBookingsScreen;
