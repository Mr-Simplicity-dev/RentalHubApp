import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Switch,
  SafeAreaView
} from 'react-native';
import AppText from '../../components/common/AppText';
import { colors, radius, typography, typeScale } from '../../theme';
import transportationTrackingService from '../../services/transportationTrackingService';

export default function DriverTripConsoleScreen({ navigation }) {
  const [trips, setTrips] = useState([]);
  const [selectedTrip, setSelectedTrip] = useState(null);
  const [loading, setLoading] = useState(true);
  const [gpsActive, setGpsActive] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const pingIntervalRef = useRef(null);

  const loadTrips = async () => {
    try {
      const data = await transportationTrackingService.getDriverTrips();
      setTrips(data);
      if (data.length > 0 && !selectedTrip) {
        setSelectedTrip(data[0]);
      }
    } catch (err) {
      console.warn('Failed to load driver trips:', err?.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTrips();
  }, []);

  // This legacy screen has no real location adapter; never send simulated coordinates.
  const handleAdvanceStatus = async (newStatus) => {
    if (!selectedTrip) return;
    setUpdatingStatus(true);
    try {
      await transportationTrackingService.updateTripStatus(selectedTrip.id, {
        newStatus,
        note: `Driver marked trip as ${newStatus}`
      });
      Alert.alert('Trip Status Updated', `Status changed to ${newStatus.replace(/_/g, ' ')}`);
      loadTrips();
    } catch (err) {
      Alert.alert('Error', err?.response?.data?.message || err?.message || 'Could not update status');
    } finally {
      setUpdatingStatus(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.blue} />
        <AppText style={styles.loadingText}>Loading assigned trips...</AppText>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.headerCard}>
          <AppText accessibilityRole="header" style={styles.headerTitle}>Driver Transit Console</AppText>
          <AppText style={styles.headerSub}>Real-Time GPS Dispatch &amp; Delivery</AppText>

          {/* GPS Broadcast toggle */}
          <View style={styles.gpsRow}>
            <View>
              <AppText style={styles.gpsLabel}>Share Vehicle GPS with Customer</AppText>
              <AppText style={styles.gpsSub}>{gpsActive ? 'Transmitting road speed & telemetry' : 'Use the web field console for real GPS sharing'}</AppText>
            </View>
            <Switch
              value={gpsActive}
              disabled
              onValueChange={setGpsActive}
              trackColor={{ false: colors.border, true: colors.sky }}
              thumbColor={gpsActive ? colors.blue : colors.surface}
            />
          </View>
        </View>

        {selectedTrip && (
          <View style={styles.tripCard}>
            <View style={styles.tripTop}>
              <AppText style={styles.tripRef}>TRIP #{selectedTrip.id}</AppText>
              <View style={styles.badge}>
                <AppText style={styles.badgeText}>
                  {String(selectedTrip.tracking_status || 'ASSIGNED').replace(/_/g, ' ').toUpperCase()}
                </AppText>
              </View>
            </View>

            <AppText style={styles.tripTitle}>{selectedTrip.service_name || 'Relocation Transit'}</AppText>
            <AppText style={styles.tripRoute}>
              {selectedTrip.pickup_address || 'Origin'} ➔ {selectedTrip.destination_address || 'Destination'}
            </AppText>

            {/* Stages */}
            <AppText style={styles.actionHeader}>Trip Milestones</AppText>
            <View style={styles.btnRow}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityState={{ disabled: updatingStatus }}
                style={styles.stageButton}
                onPress={() => handleAdvanceStatus('driver_en_route_pickup')}
                disabled={updatingStatus}
              >
                <AppText style={styles.stageButtonText}>🚙 En Route to Pickup</AppText>
              </TouchableOpacity>

              <TouchableOpacity
                accessibilityRole="button"
                accessibilityState={{ disabled: updatingStatus }}
                style={styles.stageButton}
                onPress={() => handleAdvanceStatus('arrived_pickup')}
                disabled={updatingStatus}
              >
                <AppText style={styles.stageButtonText}>📍 Arrived at Pickup</AppText>
              </TouchableOpacity>
            </View>

            <View style={styles.btnRow}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityState={{ disabled: updatingStatus }}
                style={styles.stageButton}
                onPress={() => handleAdvanceStatus('in_transit')}
                disabled={updatingStatus}
              >
                <AppText style={styles.stageButtonText}>🚚 Cargo Loaded &amp; In Transit</AppText>
              </TouchableOpacity>

              <TouchableOpacity
                accessibilityRole="button"
                accessibilityState={{ disabled: updatingStatus }}
                style={styles.stageButton}
                onPress={() => handleAdvanceStatus('arrived_dropoff')}
                disabled={updatingStatus}
              >
                <AppText style={styles.stageButtonText}>🏁 Arrived at Destination</AppText>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              accessibilityRole="button"
              accessibilityState={{ disabled: updatingStatus, busy: updatingStatus }}
              style={styles.completedButton}
              onPress={() => handleAdvanceStatus('trip_completed')}
              disabled={updatingStatus}
            >
              {updatingStatus ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <AppText style={styles.completedButtonText}>✅ Complete Trip &amp; Unload Cargo</AppText>
              )}
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.surface },
  loadingText: { marginTop: 12, fontSize: typeScale.sm, color: colors.muted },
  scrollContent: { padding: 16, paddingTop: 12, paddingBottom: 28 },
  headerCard: { backgroundColor: colors.white, borderRadius: radius.md, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: colors.border },
  headerTitle: { fontSize: typeScale.xl, lineHeight: 29, fontFamily: typography.bold, color: colors.ink },
  headerSub: { fontSize: typeScale.sm, lineHeight: 20, color: colors.muted, marginTop: 3, marginBottom: 12 },
  gpsRow: { flexDirection: 'row', gap: 10, justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.surfaceBlue, padding: 12, borderRadius: 12 },
  gpsLabel: { fontSize: typeScale.sm, lineHeight: 20, fontFamily: typography.semibold, color: colors.blue },
  gpsSub: { fontSize: typeScale.xs, color: colors.muted, marginTop: 2, lineHeight: 18 },
  tripCard: { backgroundColor: colors.white, borderRadius: radius.md, padding: 16, borderWidth: 1, borderColor: colors.border },
  tripTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  tripRef: { fontSize: typeScale.xs, lineHeight: 18, fontFamily: typography.semibold, color: colors.blue },
  badge: { backgroundColor: colors.surfaceBlue, paddingHorizontal: 9, paddingVertical: 5, borderRadius: radius.pill },
  badgeText: { fontSize: typeScale.xs, fontFamily: typography.semibold, color: colors.blue, lineHeight: 18 },
  tripTitle: { fontSize: typeScale.md, lineHeight: 24, fontFamily: typography.semibold, color: colors.ink },
  tripRoute: { fontSize: typeScale.sm, lineHeight: 20, color: colors.muted, marginTop: 3, marginBottom: 16 },
  actionHeader: { fontSize: typeScale.xs, fontFamily: typography.semibold, color: colors.muted, marginBottom: 9, textTransform: 'uppercase', letterSpacing: 0.6 },
  btnRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  stageButton: { flex: 1, backgroundColor: colors.surfaceBlue, borderColor: `${colors.blue}22`, borderWidth: 1, minHeight: 48, paddingHorizontal: 8, paddingVertical: 10, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  stageButtonText: { fontSize: typeScale.xs, lineHeight: 18, fontFamily: typography.semibold, color: colors.navy, textAlign: 'center' },
  completedButton: { backgroundColor: colors.success, minHeight: 48, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  completedButtonText: { color: colors.white, fontSize: typeScale.sm, lineHeight: 20, fontFamily: typography.semibold, textAlign: 'center' }
});
