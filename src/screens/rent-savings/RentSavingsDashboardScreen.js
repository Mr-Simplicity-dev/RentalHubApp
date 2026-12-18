import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import React, { useContext, useEffect, useState, useCallback, useLayoutEffect } from 'react';
import { AuthContext } from '../../context/AuthContext';
import BrandLogoMark from '../../components/brand/BrandLogoMark';
import {View, StyleSheet, TouchableOpacity, ScrollView, RefreshControl} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import { rentSavingsService } from '../../services/rentSavingsService';
import { getErrorMessage, pickObject } from '../../utils/http';
import { colors, radius, shadows, typography, typeScale } from '../../theme';

import AppText from '../../components/common/AppText';
import { AlertBanner, MainActions, StatusCard } from '../../components/dashboard/DashboardKit';
import { DashboardSearchBar, DashboardSearchProvider } from '../../components/dashboard/DashboardSearch';
import useAdminNotificationHeader from '../../hooks/useAdminNotificationHeader';
const formatCurrency = (value) => (value == null ? '—' : `₦${Number(value || 0).toLocaleString()}`);

const RentSavingsDashboardScreen = ({ navigation }) => {
  const interfaceLanguage = useInterfaceLanguage();
  const { user } = useContext(AuthContext) || {};
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Bell (notifications only) + real avatar -> Profile; Profile and
  // Notifications routes exist in the tenant stack.
  useAdminNotificationHeader(navigation);

  const loadDashboard = useCallback(async () => {
    try {
      const response = await rentSavingsService.getSummary();
      setDashboard(pickObject(response, ['data', 'dashboard']) || {});
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: ui("Failed"),
        text2: getErrorMessage(error, 'Could not load savings dashboard'),
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const onRefresh = () => {
    setRefreshing(true);
    loadDashboard();
  };

  const totalSaved = dashboard?.total_saved_across_plans;
  const totalGoals = dashboard?.total_plans ?? '—';
  const activeGoals = dashboard?.active_plans;

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
    <DashboardSearchProvider extraItems={[
      { label: ui('Total plans'), icon: 'list-outline', destination: 'SavingsGoalList', onPress: () => navigation.navigate('SavingsGoalList') },
      ...(dashboard?.upcoming_due || []).map((goal) => ({
        label: `${ui('Plan #')}${goal.id}`,
        subLabels: [ui('Upcoming rent'), goal.rent_due_date ? new Date(goal.rent_due_date).toLocaleDateString() : null].filter(Boolean),
        icon: 'home-outline',
        destination: `SavingsGoalDetail:${goal.id}`,
        onPress: () => navigation.navigate('SavingsGoalDetail', { goalId: goal.id }),
      })),
    ]}>
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.blue} />}
    >
      {/* Fintech layout/grouping only, in Amana RentalHub colours: navy
          brand panel (real logo, Amana in its original burgundy
          AmanaScript — never yellow), scoped search under the panel,
          status card, 4 round main actions, conditional alert, then the
          upcoming-rent activity list. Bell/avatar stay in the navigation
          header (top-right); no headset is added on this screen and
          none is duplicated in the panel. */}
      <View style={styles.brandPanel}>
        <BrandLogoMark size={42} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText numberOfLines={1} style={styles.brandLine}>
            <AppText style={styles.brandAmana}>Amana </AppText>RentalHub
          </AppText>
          <AppText style={styles.brandEyebrow}>{ui('RENT SAVINGS')}</AppText>
          <AppText accessibilityRole="header" style={styles.brandTitle}>{ui('Hello, ')}{String(user?.full_name || 'there').split(' ')[0]}</AppText>
        </View>
      </View>
      <DashboardSearchBar />
      <StatusCard
        tourTarget="rent_savings_status"
        name={ui('RENT SAVINGS')}
        meta={ui('Amana RentalHub')}
        leftLabel={ui('Total saved')}
        leftValue={formatCurrency(totalSaved)}
        rightLabel={ui('Active plans')}
        rightValue={activeGoals == null ? '—' : String(activeGoals)}
        footer={`${ui('Total plans')}: ${totalGoals} · ${ui('Upcoming')}: ${dashboard ? (dashboard.upcoming_due?.length || 0) : '—'}`}
        searchOnPress={() => navigation.navigate('SavingsGoalList')}
        onRightSearchPress={() => navigation.navigate('SavingsGoalList')}
      />
      <MainActions actions={[
        { label: ui('Create'), icon: 'add-circle-outline', color: colors.blue, destination: 'SavingsGoalCreate', onPress: () => navigation.navigate('SavingsGoalCreate') },
        { label: ui('My plans'), icon: 'list-outline', color: colors.success, badge: activeGoals ? String(activeGoals) : undefined, destination: 'SavingsGoalList', onPress: () => navigation.navigate('SavingsGoalList') },
        { label: ui('Upcoming'), icon: 'calendar-outline', color: colors.blue, badge: dashboard?.upcoming_due?.length ? String(dashboard.upcoming_due.length) : undefined, destination: dashboard?.upcoming_due?.[0] ? `SavingsGoalDetail:${dashboard.upcoming_due[0].id}` : 'SavingsGoalList', onPress: () => dashboard?.upcoming_due?.[0] ? navigation.navigate('SavingsGoalDetail', { goalId: dashboard.upcoming_due[0].id }) : navigation.navigate('SavingsGoalList') },
        { label: ui('Refresh'), icon: 'refresh-outline', color: colors.success, destination: 'rent-savings-refresh', onPress: onRefresh },
      ]} />
      {dashboard?.upcoming_due?.length > 0 ? (
        <AlertBanner
          title={ui('Upcoming rent')}
          destination={`SavingsGoalDetail:${dashboard.upcoming_due[0].id}`}
          onPress={() => navigation.navigate('SavingsGoalDetail', { goalId: dashboard.upcoming_due[0].id })}
        />
      ) : null}

      {dashboard?.upcoming_due?.length > 0 && (
        <>
          <View style={styles.sectionHeader}><AppText style={styles.sectionTitle}>{ui("Upcoming rent")}</AppText><AppText style={styles.sectionCount}>{dashboard.upcoming_due.length}{ui(" due")}</AppText></View>
          {dashboard.upcoming_due.map((goal) => (
            <TouchableOpacity
              key={goal.id}
              style={styles.goalCard}
              onPress={() => navigation.navigate('SavingsGoalDetail', { goalId: goal.id })}
            >
              <View style={styles.goalHeader}>
                <View style={styles.goalIcon}><Icon name="home-outline" size={18} color={colors.blue} /></View>
                <AppText style={styles.goalName}>{ui("Plan #")}{goal.id}</AppText>
                <AppText style={styles.goalStatus}>
                  {new Date(goal.rent_due_date).toLocaleDateString()}
                </AppText>
              </View>
              <AppText style={styles.goalTarget}>{formatCurrency(goal.target_savings_amount)}</AppText>
              <View style={styles.progressBar}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${Math.min(
                        Number(goal.target_savings_amount)
                          ? (Number(goal.total_saved || 0) / Number(goal.target_savings_amount)) * 100
                          : 0,
                        100
                      )}%`,
                    },
                  ]}
                />
              </View>
              <AppText style={styles.goalProgress}>
                {formatCurrency(goal.total_saved || 0)}{ui("saved")}</AppText>
            </TouchableOpacity>
          ))}
        </>
      )}
    </ScrollView>
    </DashboardSearchProvider>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  brandPanel: { backgroundColor: colors.accountNavy || colors.navy, borderRadius: radius.lg, padding: 14, marginBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  brandLine: { color: colors.white, fontFamily: typography.bold, fontSize: 17, lineHeight: 22 },
  // Amana keeps its ORIGINAL burgundy colour and script font — never yellow.
  brandAmana: { color: '#a12a40', fontFamily: 'AmanaScript', fontSize: 20, letterSpacing: 0.5 },
  brandEyebrow: { color: colors.gold, fontFamily: typography.bold, fontSize: 12, lineHeight: 18, letterSpacing: 0.8 },
  brandTitle: { color: colors.white, fontFamily: typography.semibold, fontSize: 20, lineHeight: 26, marginTop: 2 },
  safeArea: { flex: 1, backgroundColor: colors.surface },
  screen: { flex: 1, backgroundColor: colors.surface },
  content: { padding: 18, paddingBottom: 36 },
  summaryCard: {
    backgroundColor: colors.navy,
    borderRadius: radius.lg,
    padding: 22,
    marginBottom: 14,
    ...shadows.soft,
  },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  heroIcon: { width: 43, height: 43, borderRadius: 14, backgroundColor: colors.navySoft, alignItems: 'center', justifyContent: 'center' },
  refreshButton: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.navySoft, alignItems: 'center', justifyContent: 'center' },
  summaryLabel: { color: colors.gold, fontFamily: typography.semibold, fontSize: typeScale.xs, lineHeight: 18, letterSpacing: 0.8 },
  summaryValue: { color: colors.white, fontFamily: typography.bold, fontSize: typeScale.hero, lineHeight: 40, marginTop: 5 },
  heroCaption: { marginTop: 7, color: '#B9C9E5', fontFamily: typography.regular, lineHeight: 20 },
  summaryRow: { flexDirection: 'row', marginTop: 16, gap: 16 },
  summaryItem: { flex: 1, backgroundColor: colors.navySoft, borderRadius: radius.md, padding: 12 },
  summaryItemValue: { color: colors.white, fontFamily: typography.bold, fontSize: typeScale.lg, lineHeight: 28 },
  summaryItemLabel: { color: '#AFC3E6', fontFamily: typography.regular, fontSize: typeScale.xs, lineHeight: 18, marginTop: 2 },
  actionsGrid: { gap: 9, marginBottom: 22 },
  actionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 13,
  },
  actionIcon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceBlue, marginRight: 11 },
  actionCopy: { flex: 1 },
  actionText: { color: colors.ink, fontFamily: typography.semibold },
  actionSub: { marginTop: 3, color: colors.muted, fontFamily: typography.regular, fontSize: typeScale.xs, lineHeight: 18 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sectionTitle: { fontFamily: typography.semibold, fontSize: typeScale.md, lineHeight: 26, color: colors.ink },
  sectionCount: { fontFamily: typography.medium, fontSize: typeScale.xs, lineHeight: 18, color: colors.muted },
  goalCard: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 14,
    marginBottom: 10,
  },
  goalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  goalIcon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceBlue, marginRight: 9 },
  goalName: { flex: 1, fontFamily: typography.semibold, color: colors.ink },
  goalStatus: { fontFamily: typography.semibold, fontSize: typeScale.xs, lineHeight: 18, color: colors.blue },
  goalTarget: { fontFamily: typography.bold, fontSize: typeScale.xl, lineHeight: 32, color: colors.ink, marginTop: 12 },
  progressBar: {
    height: 8,
    backgroundColor: colors.border,
    borderRadius: 4,
    marginTop: 10,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: colors.blue, borderRadius: 4 },
  goalProgress: { color: colors.muted, fontFamily: typography.regular, fontSize: typeScale.xs, lineHeight: 18, marginTop: 6 },
});

export default RentSavingsDashboardScreen;
