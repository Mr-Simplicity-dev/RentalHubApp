

import React, { useEffect, useState } from 'react';
import {FlatList, StyleSheet, TouchableOpacity, View} from 'react-native';
import Toast from 'react-native-toast-message';
import api from '../../services/api';
import { colors, typography, radius, typeScale } from '../../theme';
import { getErrorMessage } from '../../utils/http';
import AppText from '../../components/common/AppText';
import {
DashboardHero,
  DashboardScreen,
  DashboardSection,
  MetricCard,
  MetricGrid,
} from '../../components/dashboard/DashboardKit';
import useAdminNotificationHeader from '../../hooks/useAdminNotificationHeader';

const SuperAdminSupportGovernanceScreen = ({ navigation }) => {
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [staleSavedAt, setStaleSavedAt] = useState(null);
  const [visibleEscalations, setVisibleEscalations] = useState(8);

  useAdminNotificationHeader(navigation);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const response = await api.get('/support/governance/summary');
      setDashboard(response?.data?.data || {});
      setLoadError(false);
      setStaleSavedAt(response?.__offlineSnapshot ? response.__offlineSnapshotSavedAt : null);
    } catch (error) {
      setLoadError(true);
      Toast.show({
        type: 'error',
        text1: "Failed",
        text2: getErrorMessage(error, 'Could not load support governance'),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const summary = dashboard?.summary || {};
  const escalatedTickets = Array.isArray(dashboard?.recent_escalations)
    ? dashboard.recent_escalations
    : [];
  const departments = Array.isArray(dashboard?.by_department) ? dashboard.by_department : [];
  const slaBreakdown = Array.isArray(dashboard?.by_sla) ? dashboard.by_sla : [];

  const cardValue = (value) => (dashboard ? String(value ?? '—') : '—');
  const summaryCards = [
    { label: "Total Tickets", value: cardValue(summary.total_tickets), icon: 'chatbox-ellipses-outline', color: colors.blue },
    { label: "Active", value: cardValue(summary.active_tickets), icon: 'time-outline', color: '#A66B00' },
    { label: "Escalated", value: cardValue(summary.escalated_tickets), icon: 'arrow-up-circle-outline', color: colors.navySoft },
    { label: "SLA Breached", value: cardValue(summary.breached_sla), icon: 'warning-outline', color: colors.danger },
    { label: "Unassigned", value: cardValue(summary.unassigned_active), icon: 'person-remove-outline', color: colors.warning },
  ];

  return (
    <DashboardScreen refreshing={loading} onRefresh={loadDashboard} isStale={Boolean(staleSavedAt)} lastUpdatedAt={staleSavedAt}>
      <DashboardHero
        eyebrow={"GOVERNANCE"}
        title={"Support governance"}
        subtitle={"Oversee support operations, response metrics and escalated ticket resolution."}
        icon="shield-outline"
        onRefresh={loadDashboard}
      />

      <MetricGrid>
        {summaryCards.map((card) => (
          <MetricCard key={card.label} {...card} />
        ))}
      </MetricGrid>

      <DashboardSection title={"Department accountability"}>
        {departments.length === 0 ? (
          <AppText style={styles.empty}>{loadError && !dashboard ? "Could not load department accountability. Reconnect and refresh." : "No department escalations at this time."}</AppText>
        ) : (
          departments.map((item, index) => (
            <View key={`${item.department || 'department'}-${index}`} style={styles.ticketCard}>
              <AppText style={styles.ticketTitle}>{formatLabel(item.department || 'Unassigned department')}</AppText>
              <AppText style={styles.ticketMeta}>
                {item.needs_action ?? '—'}{" need action | "}{item.breached_sla ?? '—'}{" breached | "}{item.total ?? '—'}{"total"}</AppText>
            </View>
          ))
        )}
      </DashboardSection>

      <DashboardSection title={"SLA position"}>
        {slaBreakdown.length === 0 ? (
          <AppText style={styles.empty}>{loadError && !dashboard ? "Could not load the SLA position. Reconnect and refresh." : "No SLA breakdown is available."}</AppText>
        ) : (
          slaBreakdown.map((item, index) => (
            <View key={`${item.sla_status || 'status'}-${index}`} style={styles.ticketCard}>
              <AppText style={styles.ticketTitle}>{formatLabel(item.sla_status || 'Not set')}</AppText>
              <AppText style={styles.ticketMeta}>{item.total ?? '—'}{" ticket(s)"}</AppText>
            </View>
          ))
        )}
      </DashboardSection>

      <DashboardSection title={"Recent escalated tickets"}>
        {escalatedTickets.length === 0 ? (
          <AppText style={styles.empty}>{loadError && !dashboard ? "Could not load escalated tickets. Reconnect and refresh." : "No escalated tickets at this time."}</AppText>
        ) : (
          <>
          <FlatList
            data={escalatedTickets.slice(0, visibleEscalations)}
            scrollEnabled={false}
            keyExtractor={(item, index) => String(item.id ?? index)}
            renderItem={({ item }) => (
              <View style={styles.ticketCard}>
                <AppText style={styles.ticketTitle}>{item.subject || item.title || `Ticket #${item.id ?? "{value0}"}`}</AppText>
                <AppText style={styles.ticketMeta}>
                  {item.status ? `Status: ${item.status ?? "{value0}"}` : ''}
                  {item.priority ? ` | Priority: ${item.priority ?? "{value0}"}` : ''}
                </AppText>
                <AppText style={styles.ticketMeta}>
                  {formatLabel(item.escalation_department || 'Unassigned department')}
                  {item.escalation_status ? ` | ${formatLabel(item.escalation_status) ?? "{value0}"}` : ''}
                </AppText>
              </View>
            )}
          />
          {visibleEscalations < escalatedTickets.length ? (
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="More" onPress={() => setVisibleEscalations((count) => count + 8)} style={styles.moreButton}>
              <AppText style={styles.moreText}>{"More"}</AppText>
            </TouchableOpacity>
          ) : null}
          </>
        )}
      </DashboardSection>
    </DashboardScreen>
  );
};

const formatLabel = (value) => String(value || '').replace(/_/g, ' ');

const styles = StyleSheet.create({
  empty: {
    color: colors.muted,
    fontFamily: typography.regular,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  ticketCard: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: 9,
    padding: 14,
  },
  ticketTitle: {
    color: colors.ink,
    fontFamily: typography.bold,
    fontSize: typeScale.sm,
    lineHeight: 20,
  },
  moreButton: { alignItems: 'center', justifyContent: 'center', minHeight: 48 },
  moreText: { color: colors.blue, fontFamily: typography.semibold },
  ticketMeta: {
    color: colors.text,
    fontFamily: typography.regular,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 4,
  },
});

export default SuperAdminSupportGovernanceScreen;
