

import React, { useContext, useCallback, useState } from 'react';
import {StyleSheet, TouchableOpacity, View} from 'react-native';
import Toast from 'react-native-toast-message';
import { useFocusEffect } from '@react-navigation/native';
import {
  InfoRow,
  PremiumButton,
  PremiumCard,
  PremiumHero,
  PremiumListScreen,
  StatusPill,
} from '../../components/common/PremiumLayout';
import { AuthContext } from '../../context/AuthContext';
import { stateAdminService } from '../../services/stateAdminService';
import { getErrorMessage, pickList } from '../../utils/http';
import { colors, radius, typography, typeScale } from '../../theme';

import AppText from '../../components/common/AppText';
const tabs = [
  { key: 'pending', get "label"() { return "Pending"; } },
  { key: 'approved', get "label"() { return "Approved"; } },
  { key: 'rejected', get "label"() { return "Rejected"; } },
];

const getStatusColor = (status) => {
  if (status === 'approved') return colors.success;
  if (status === 'rejected') return colors.danger;
  return colors.warning;
};

const StateAdminMigrationsScreen = ({ navigation }) => {

  const { user } = useContext(AuthContext);
  const [migrations, setMigrations] = useState([]);
  const [activeTab, setActiveTab] = useState('pending');
  const [refreshing, setRefreshing] = useState(false);


  const stateId = user?.assigned_state || user?.state_id || user?.stateId;

  const loadMigrations = useCallback(async () => {
    if (!stateId) return;
    try {
      const response = await stateAdminService.getStatePropertyApprovals({
        status: activeTab,
        limit: 200,
      });
      const rows = pickList(response, ['data']);
      setMigrations(
        activeTab === 'pending'
          ? rows
          : rows.filter(
              (row) => String(row.approval_status || '').toLowerCase() === activeTab
            )
      );
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: "Failed",
        text2: getErrorMessage(error, 'Could not load approvals'),
      });
    } finally {
      setRefreshing(false);
    }
  }, [stateId, activeTab]);

  useFocusEffect(useCallback(() => { loadMigrations(); }, [loadMigrations]));

  const header = (
    <>
      <PremiumHero
        eyebrow={"State admin"}
        title={"Property approvals"}
        subtitle={"Approve, reject and monitor state-level property approval requests from mobile."}
        icon="business-outline"
      />
      <View style={styles.tabRow}>
        {tabs.map((tab) => (
          <TouchableOpacity
            key={tab.key}
            accessibilityRole="button"
            style={[styles.tab, activeTab === tab.key && styles.tabActive]}
            onPress={() => setActiveTab(tab.key)}
          >
            <AppText style={[styles.tabText, activeTab === tab.key && styles.tabTextActive]}>
              {tab.label}
            </AppText>
          </TouchableOpacity>
        ))}
      </View>
    </>
  );

  return (
    <PremiumListScreen
      data={migrations}
      keyExtractor={(item) => String(item.id)}
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        loadMigrations();
      }}
      header={header}
      emptyTitle={`No ${activeTab ?? "{value0}"} approvals`}
      emptyMessage={"Property approval requests for this state will appear here."}
      emptyIcon="business-outline"
      renderItem={({ item }) => {
        const status = item.approval_status || activeTab;
        return (
          <PremiumCard>
            <View style={styles.cardHeader}>
              <View style={styles.titleBlock}>
                <AppText style={styles.cardTitle}>{item.title || item.property_name || "Property"}</AppText>
                <AppText style={styles.cardOwner}>{"Owner: "}{item.owner_name || item.landlord_name || "N/A"}</AppText>
              </View>
              <StatusPill label={status} color={getStatusColor(status)} />
            </View>

            <InfoRow
              icon="location-outline"
              label={"Location"}
              value={[item.city, item.state_name].filter(Boolean).join(', ') || 'Not available'}
            />

            <PremiumButton title="View property details" onPress={() => navigation.navigate("AdminPropertyDetail", { id: item.id })} />
          </PremiumCard>
        );
      }}
    />
  );
};

const styles = StyleSheet.create({
  tabRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  tab: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    flex: 1,
    paddingVertical: 10,
  },
  tabActive: {
    backgroundColor: colors.blue,
    borderColor: colors.blue,
  },
  tabText: {
    color: colors.text,
    fontFamily: typography.semibold,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  tabTextActive: {
    color: colors.white,
  },
  cardHeader: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
  },
  titleBlock: {
    flex: 1,
  },
  cardTitle: {
    color: colors.ink,
    fontFamily: typography.bold,
    fontSize: typeScale.base,
    lineHeight: 24,
  },
  cardOwner: {
    color: colors.muted,
    fontFamily: typography.regular,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 4,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  actionButton: {
    flex: 1,
  },
});

export default StateAdminMigrationsScreen;
