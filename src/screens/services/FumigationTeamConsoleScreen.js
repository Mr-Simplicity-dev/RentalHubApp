import TextInput from '../../components/common/AppTextInput';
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
import fumigationTrackingService from '../../services/fumigationTrackingService';

export default function FumigationTeamConsoleScreen({ navigation }) {
  const [jobs, setJobs] = useState([]);
  const [selectedJob, setSelectedJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [gpsActive, setGpsActive] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [chemicalName, setChemicalName] = useState('');
  const [nafdacNo, setNafdacNo] = useState('');
  const [ventilationHours, setVentilationHours] = useState('4');
  const watchIdRef = useRef(null);

  const loadJobs = async () => {
    try {
      const data = await fumigationTrackingService.getAssignedJobs();
      setJobs(data);
      if (data.length > 0 && !selectedJob) {
        setSelectedJob(data[0]);
      }
    } catch (err) {
      console.warn('Failed to load assigned jobs:', err?.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJobs();
  }, []);

  // This legacy screen has no real location adapter; never send simulated coordinates.
  const handleStageAdvance = async (nextStatus) => {
    if (!selectedJob) return;
    if (nextStatus === 'service_completed') { Alert.alert('Completion evidence required','Open the field tools to submit actual photos and chemical records.'); return; }
    setUpdatingStatus(true);
    try {
      const payload = {
        newStatus: nextStatus,
        note: `Squad updated status to ${nextStatus}`
      };
      if (nextStatus === 'service_completed') {
        payload.chemicalName = chemicalName;
        payload.nafdacRegNumber = nafdacNo;
        payload.ventilationHours = Number(ventilationHours) || 4;
        payload.afterPhotos = [];
      }
      await fumigationTrackingService.updateJobStatus(selectedJob.id, payload);
      Alert.alert('Status Updated', `Operation progressed to ${nextStatus.replace(/_/g, ' ')}`);
      loadJobs();
    } catch (err) {
      Alert.alert('Validation Error', err?.response?.data?.message || err?.message || 'Could not update status');
    } finally {
      setUpdatingStatus(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.success} />
        <AppText style={styles.loadingText}>Loading assigned operations...</AppText>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Console Header */}
        <View style={styles.consoleHeader}>
          <AppText accessibilityRole="header" style={styles.consoleTitle}>Fumigation Specialist Squad</AppText>
          <AppText style={styles.consoleSub}>Operational Field Dispatch Console</AppText>

          {/* GPS Broadcast Switch */}
          <View style={styles.gpsRow}>
            <View>
              <AppText style={styles.gpsLabel}>Broadcast Live GPS Telemetry</AppText>
              <AppText style={styles.gpsSub}>{gpsActive ? 'Transmitting active coordinates' : 'Use the web field console for real GPS sharing'}</AppText>
            </View>
            <Switch
              value={gpsActive}
              disabled
              onValueChange={setGpsActive}
              trackColor={{ false: colors.border, true: '#a7f3d0' }}
              thumbColor={gpsActive ? colors.success : colors.surface}
            />
          </View>
        </View>

        {/* Selected Job Card */}
        {selectedJob && (
          <View style={styles.jobCard}>
            <View style={styles.jobTop}>
              <AppText style={styles.jobRef}>JOB #{selectedJob.id}</AppText>
              <View style={styles.stageBadge}>
                <AppText style={styles.stageBadgeText}>
                  {String(selectedJob.tracking_status || 'ASSIGNED').replace(/_/g, ' ').toUpperCase()}
                </AppText>
              </View>
            </View>

            <AppText style={styles.jobTitle}>{selectedJob.service_name || 'Premises Pest Treatment'}</AppText>
            <AppText style={styles.jobAddr}>{selectedJob.property_address || 'Abuja Municipal'}</AppText>

            {/* Quick Action Progression */}
            <AppText style={styles.actionTitle}>Stage Progression Actions</AppText>
            <View style={styles.buttonGrid}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityState={{ disabled: updatingStatus }}
                style={styles.stageBtn}
                onPress={() => handleStageAdvance('dispatched_travelling')}
                disabled={updatingStatus}
              >
                <AppText style={styles.stageBtnText}>🚗 Dispatch &amp; En Route</AppText>
              </TouchableOpacity>

              <TouchableOpacity
                accessibilityRole="button"
                accessibilityState={{ disabled: updatingStatus }}
                style={styles.stageBtn}
                onPress={() => handleStageAdvance('arrived_on_site')}
                disabled={updatingStatus}
              >
                <AppText style={styles.stageBtnText}>📍 Arrived on Site</AppText>
              </TouchableOpacity>

              <TouchableOpacity
                accessibilityRole="button"
                accessibilityState={{ disabled: updatingStatus }}
                style={styles.stageBtn}
                onPress={() => handleStageAdvance('chemical_treatment_active')}
                disabled={updatingStatus}
              >
                <AppText style={styles.stageBtnText}>💨 Start Application</AppText>
              </TouchableOpacity>

              <TouchableOpacity
                accessibilityRole="button"
                accessibilityState={{ disabled: updatingStatus }}
                style={styles.stageBtn}
                onPress={() => handleStageAdvance('ventilation_period')}
                disabled={updatingStatus}
              >
                <AppText style={styles.stageBtnText}>⏳ Start Ventilation</AppText>
              </TouchableOpacity>
            </View>

            {/* Mandatory Completion Inputs */}
            <View style={styles.completionBox}>
              <AppText style={styles.completionTitle}>Mandatory Completion Safety Proof</AppText>
              <AppText style={styles.completionSub}>Required by law prior to certifying service completion</AppText>

              <AppText style={styles.inputLabel}>Applied Chemical Compound:</AppText>
              <TextInput
                style={styles.input}
                value={chemicalName}
                onChangeText={setChemicalName}
                placeholder="e.g. Deltamethrin 2.5% EC"
              />

              <AppText style={styles.inputLabel}>NAFDAC Registration Number:</AppText>
              <TextInput
                style={styles.input}
                value={nafdacNo}
                onChangeText={setNafdacNo}
                placeholder="e.g. A4-2281"
              />

              <AppText style={styles.inputLabel}>Ventilation Period (Hours):</AppText>
              <TextInput
                style={styles.input}
                value={ventilationHours}
                onChangeText={setVentilationHours}
                keyboardType="numeric"
                placeholder="4"
              />

              <TouchableOpacity
                accessibilityRole="button"
                accessibilityState={{ disabled: updatingStatus, busy: updatingStatus }}
                style={styles.completeJobBtn}
                onPress={() => handleStageAdvance('service_completed')}
                disabled={updatingStatus}
              >
                {updatingStatus ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <AppText style={styles.completeJobBtnText}>✅ Certify Job Complete</AppText>
                )}
              </TouchableOpacity>
            </View>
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
  consoleHeader: { backgroundColor: colors.white, borderRadius: radius.md, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: colors.border },
  consoleTitle: { fontSize: typeScale.xl, lineHeight: 29, fontFamily: typography.bold, color: colors.ink },
  consoleSub: { fontSize: typeScale.sm, lineHeight: 20, color: colors.muted, marginTop: 3, marginBottom: 12 },
  gpsRow: { flexDirection: 'row', gap: 10, justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#effaf5', padding: 12, borderRadius: 12 },
  gpsLabel: { fontSize: typeScale.sm, lineHeight: 20, fontFamily: typography.semibold, color: '#166534' },
  gpsSub: { fontSize: typeScale.xs, color: colors.muted, marginTop: 2, lineHeight: 18 },
  jobCard: { backgroundColor: colors.white, borderRadius: radius.md, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: colors.border },
  jobTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  jobRef: { fontSize: typeScale.xs, lineHeight: 18, fontFamily: typography.semibold, color: colors.success },
  stageBadge: { backgroundColor: '#effaf5', paddingHorizontal: 9, paddingVertical: 5, borderRadius: radius.pill },
  stageBadgeText: { fontSize: typeScale.xs, fontFamily: typography.semibold, color: '#047857', lineHeight: 18 },
  jobTitle: { fontSize: typeScale.md, lineHeight: 24, fontFamily: typography.semibold, color: colors.ink },
  jobAddr: { fontSize: typeScale.sm, lineHeight: 20, color: colors.muted, marginTop: 3, marginBottom: 14 },
  actionTitle: { fontSize: typeScale.xs, fontFamily: typography.semibold, color: colors.muted, marginBottom: 9, textTransform: 'uppercase', letterSpacing: 0.6 },
  buttonGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  stageBtn: { flexBasis: '48%', backgroundColor: colors.surfaceBlue, borderColor: `${colors.blue}22`, borderWidth: 1, minHeight: 48, paddingHorizontal: 8, paddingVertical: 10, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  stageBtnText: { fontSize: typeScale.xs, lineHeight: 18, fontFamily: typography.semibold, color: colors.navy, textAlign: 'center' },
  completionBox: { backgroundColor: colors.surface, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.border },
  completionTitle: { fontSize: typeScale.sm, lineHeight: 20, fontFamily: typography.semibold, color: colors.ink },
  completionSub: { fontSize: typeScale.xs, color: colors.muted, marginBottom: 12, lineHeight: 18 },
  inputLabel: { fontSize: typeScale.sm, fontFamily: typography.medium, color: colors.text, marginBottom: 4, lineHeight: 20 },
  input: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: typeScale.base, marginBottom: 10 },
  completeJobBtn: { backgroundColor: colors.success, minHeight: 48, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  completeJobBtnText: { color: colors.white, fontSize: typeScale.sm, lineHeight: 20, fontFamily: typography.semibold, textAlign: 'center' }
});
