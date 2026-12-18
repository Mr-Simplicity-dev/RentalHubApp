

import React, { useContext, useEffect, useState } from 'react';
import { AuthContext } from '../../context/AuthContext';
import BrandLogoMark from '../../components/brand/BrandLogoMark';
import { DashboardSearchBar } from '../../components/dashboard/DashboardSearch';
import {FlatList, StyleSheet, TouchableOpacity, View} from 'react-native';
import Toast from 'react-native-toast-message';
import api from '../../services/api';
import { colors, typography, radius, typeScale } from '../../theme';
import { getErrorMessage } from '../../utils/http';
import AppText from '../../components/common/AppText';
import {
  AlertBanner,
  DashboardScreen,
  DashboardSection,
  MainActions,
  ServiceGrid,
  StatusCard,
} from '../../components/dashboard/DashboardKit';
import useAdminNotificationHeader from '../../hooks/useAdminNotificationHeader';

const SuperAdminSupportGovernanceScreen = ({ navigation }) => {
  const { user } = useContext(AuthContext) || {};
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
    { label: "Active", value: cardValue(summary.active_tickets), icon: 'time-outline', color: colors.success },
    { label: "Escalated", value: cardValue(summary.escalated_tickets), icon: 'arrow-up-circle-outline', color: colors.blue },
    { label: "SLA Breached", value: cardValue(summary.breached_sla), icon: 'warning-outline', color: colors.success },
    { label: "Unassigned", value: cardValue(summary.unassigned_active), icon: 'person-remove-outline', color: colors.blue },
  ];
  const breachedCount = dashboard ? Number(summary.breached_sla) || 0 : 0;
  const escalatedCount = dashboard ? Number(summary.escalated_tickets) || 0 : 0;
  // These metric cards have no detail destination in the existing code, so
  // they stay display-only (no invented route). Search covers the existing
  // Refresh action and the escalated tickets listed below; tapping a ticket
  // result reveals it in the recent-escalations list.
  const searchItems = escalatedTickets.map((item, index) => ({
    label: item.subject || item.title || `Ticket #${item.id ?? index}`,
    subLabels: [item.status, formatLabel(item.escalation_department || 'Unassigned department')].filter(Boolean),
    icon: 'chatbox-ellipses-outline',
    destination: `support-ticket:${item.id ?? index}`,
    onPress: () => setVisibleEscalations(escalatedTickets.length),
  }));

  return (
    <DashboardScreen refreshing={loading} onRefresh={loadDashboard} isStale={Boolean(staleSavedAt)} lastUpdatedAt={staleSavedAt} showSearch={false} searchItems={searchItems}>
      {/* Fintech layout/grouping only, in Amana RentalHub colours: navy
          brand panel (real logo, Amana in its original burgundy
          AmanaScript — never yellow), scoped search under the panel,
          status card with real figures, 4 round main actions, one white
          grouped grid. Bell/avatar stay in the navigation header
          (top-right) and are not duplicated in the panel. */}
      <View style={styles.brandPanel}>
        <BrandLogoMark size={42} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText numberOfLines={1} style={styles.brandLine}>
            <AppText style={styles.brandAmana}>Amana </AppText>RentalHub
          </AppText>
          <AppText style={styles.brandEyebrow}>SUPPORT GOVERNANCE</AppText>
          <AppText accessibilityRole="header" style={styles.brandTitle}>Hello, {String(user?.full_name || 'there').split(' ')[0]}</AppText>
        </View>
      </View>
      <DashboardSearchBar />
      <StatusCard
        name={"Support governance"}
        meta={"Governance"}
        leftLabel={summaryCards[0].label}
        leftValue={summaryCards[0].value}
        rightLabel={summaryCards[1].label}
        rightValue={summaryCards[1].value}
        footer={`${summaryCards[2].label}: ${summaryCards[2].value} · ${summaryCards[3].label}: ${summaryCards[3].value} · ${summaryCards[4].label}: ${summaryCards[4].value}`}
      />
      <MainActions actions={summaryCards.slice(0, 4).map((card) => ({
        label: card.label,
        icon: card.icon,
        color: card.color,
        badge: card.value === '—' ? undefined : card.value,
      }))} />
      {breachedCount > 0 ? (
        <AlertBanner title={`${summaryCards[3].label}: ${summaryCards[3].value}`} />
      ) : escalatedCount > 0 ? (
        <AlertBanner title={`${summaryCards[2].label}: ${summaryCards[2].value}`} />
      ) : null}
      <ServiceGrid services={[
        { label: 'Support Tickets', icon: 'chatbox-ellipses-outline', destination: 'SupportTickets', onPress: () => navigation.navigate('SupportTickets') },
        { label: summaryCards[4].label, icon: summaryCards[4].icon, badge: summaryCards[4].value === '—' ? undefined : summaryCards[4].value },
        { label: "Refresh", icon: 'refresh-outline', destination: 'support-governance-refresh', onPress: loadDashboard },
      ]} />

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
  brandPanel: { backgroundColor: colors.accountNavy || colors.navy, borderRadius: radius.lg, padding: 14, marginBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  brandLine: { color: colors.white, fontFamily: typography.bold, fontSize: 17, lineHeight: 22 },
  // Amana keeps its ORIGINAL burgundy colour and script font — never yellow.
  brandAmana: { color: '#a12a40', fontFamily: 'AmanaScript', fontSize: 20, letterSpacing: 0.5 },
  brandEyebrow: { color: colors.gold, fontFamily: typography.bold, fontSize: 12, lineHeight: 18, letterSpacing: 0.8 },
  brandTitle: { color: colors.white, fontFamily: typography.semibold, fontSize: 20, lineHeight: 26, marginTop: 2 },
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
