import useAdminNotificationHeader from '../../hooks/useAdminNotificationHeader';
import useUnreadActivity from '../../hooks/useUnreadActivity';
import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import React, { useContext, useEffect, useLayoutEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AuthContext } from '../../context/AuthContext';
import AppText from '../../components/common/AppText';
import BrandLogoMark from '../../components/brand/BrandLogoMark';
import { DashboardSearchBar } from '../../components/dashboard/DashboardSearch';
import { entryFor } from '../../propertyProtection/workflow.cjs';
import Toast from 'react-native-toast-message';
import { agentService } from '../../services/agentService';
import { getErrorMessage, pickObject } from '../../utils/http';
import {
  DashboardNotice,
  DashboardScreen,
  MainActions,
  ServiceGrid,
  StatusCard,
} from '../../components/dashboard/DashboardKit';
import { colors, radius, typography } from '../../theme';

const AgentDashboardScreen = ({ navigation }) => {
  const { unreadMessages } = useUnreadActivity();
  const interfaceLanguage = useInterfaceLanguage();
  const { user } = useContext(AuthContext);
  const [profile, setProfile] = useState(null);
  const [profileLoadFailed, setProfileLoadFailed] = useState(false);

  useAdminNotificationHeader(navigation);

  // Property Protection entrance regrouped from its old stacked section
  // into the service grid; same entry, route guard and destination.
  const protectionEntry = (() => {
    const entry = entryFor(user);
    const routeNames = navigation.getState?.()?.routeNames || [];
    return entry && (!routeNames.length || routeNames.includes('PropertyProtection')) ? entry : null;
  })();

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const response = await agentService.getProfile();
        setProfile(pickObject(response, ['data']) || null);
        setProfileLoadFailed(false);
      } catch (error) {
        setProfileLoadFailed(true);
        Toast.show({
          type: 'error',
          text1: ui("Failed"),
          text2: getErrorMessage(error, 'Could not load agent profile'),
        });
      }
    };

    loadProfile();
  }, []);

  const assignment = profile?.agent_assignment;

  return (
    <DashboardScreen showSearch={false}>
      {/* Approved fintech layout: navy brand panel (real logo, Amana in
          its original burgundy AmanaScript, never yellow), scoped search
          under the panel, status card, 4 round main actions in own
          blue/green, conditional GO alert, one white service grid. */}
      <View style={styles.brandPanel}>
        <BrandLogoMark size={42} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText numberOfLines={1} style={styles.brandLine}>
            <AppText style={styles.brandAmana}>Amana </AppText>RentalHub
          </AppText>
          <AppText style={styles.brandEyebrow}>{ui('AGENT')}</AppText>
          <AppText accessibilityRole="header" style={styles.brandTitle}>
            Hello, {String(profile?.full_name || user?.full_name || 'there').split(' ')[0]}
          </AppText>
        </View>
      </View>
      <DashboardSearchBar />

      <StatusCard
        name={String(profile?.full_name || assignment?.landlord_name || 'Amana RentalHub Agent').toUpperCase()}
        meta={ui('Agent')}
        leftLabel={ui('Assignment')}
        leftValue={profileLoadFailed ? '-' : assignment ? ui('Active') : ui('Pending')}
        rightLabel={ui('Unread messages')}
        rightValue={String(unreadMessages || 0)}
        footer={profileLoadFailed ? ui('Could not load agent profile') : assignment ? `${ui('Assigned to')} ${assignment.landlord_name || ui('your landlord')}` : ui('No active assignment yet')}
        searchOnPress={() => navigation.navigate('Messages')}
      />
      <MainActions actions={[
        { label: ui('Properties'), icon: 'business-outline', color: colors.blue, destination: 'MyProperties', tourTarget: 'agent_properties', onPress: () => navigation.navigate('MyProperties') },
        { label: ui('Add Property'), icon: 'add-circle-outline', color: colors.success, destination: 'AddProperty', onPress: () => navigation.navigate('AddProperty') },
        { label: ui('Messages'), icon: 'mail-outline', color: colors.blue, destination: 'Messages', badge: unreadMessages > 0 ? String(unreadMessages) : undefined, onPress: () => navigation.navigate('Messages') },
        { label: ui('Earnings'), icon: 'trending-up-outline', color: colors.success, destination: 'AgentEarnings', tourTarget: 'agent_commissions', onPress: () => navigation.navigate('AgentEarnings') },
      ]} />
      <ServiceGrid services={[
        { label: ui('Withdrawals'), icon: 'wallet-outline', destination: 'AgentWithdrawals', tourTarget: 'agent_withdrawals', onPress: () => navigation.navigate('AgentWithdrawals') },
        { label: 'Staff ID', icon: 'id-card-outline', destination: 'MyStaffIdentity', onPress: () => navigation.navigate('MyStaffIdentity') },
        { label: ui('Migration'), icon: 'swap-horizontal-outline', destination: 'StateMigration', onPress: () => navigation.navigate('StateMigration') },
        { label: ui('Property Market'), icon: 'home-outline', destination: 'PropertyList', onPress: () => navigation.navigate('PropertyList') },
        { label: ui('Location'), icon: 'location-outline', destination: 'LocationInfo', onPress: () => navigation.navigate('LocationInfo') },
        { label: ui('Payment History'), icon: 'receipt-outline', destination: 'PaymentHistory', onPress: () => navigation.navigate('PaymentHistory') },
        { label: ui('My Disputes'), icon: 'shield-half-outline', destination: 'MyDisputes', onPress: () => navigation.navigate('MyDisputes') },
        { label: ui('Property Reports'), icon: 'alert-circle-outline', destination: 'MyDamageReports', onPress: () => navigation.navigate('MyDamageReports') },
        { label: ui('My Subscriptions'), icon: 'key-outline', destination: 'SubscribedProperties', onPress: () => navigation.navigate('SubscribedProperties') },
        { label: ui('Careers'), icon: 'briefcase-outline', destination: 'Careers', onPress: () => navigation.navigate('Careers') },
        { label: ui('Transport Bookings'), icon: 'bus-outline', destination: 'TransportationBookings', onPress: () => navigation.navigate('TransportationBookings') },
        { label: ui('Fumigation Bookings'), icon: 'sparkles-outline', destination: 'FumigationCleaningBookings', onPress: () => navigation.navigate('FumigationCleaningBookings') },
        { label: ui('Fumigation & Cleaning Catalog'), icon: 'list-outline', destination: 'FumigationCleaningCatalog', onPress: () => navigation.navigate('FumigationCleaningCatalog') },
        ...(protectionEntry ? [{ label: protectionEntry.title, subLabels: ['Property Protection', protectionEntry.description], icon: 'shield-checkmark-outline', destination: 'PropertyProtection', onPress: () => navigation.navigate('PropertyProtection', { view: protectionEntry.view }) }] : []),
      ]} />

      {profileLoadFailed ? (
        <DashboardNotice
          variant="warning"
          title={ui("Failed")}
          message={ui('Could not load agent profile')}
          tourTarget="agent_assignment"
        />
      ) : !assignment ? (
        <DashboardNotice
          variant="warning"
          title={ui("No active assignment yet")}
          message={ui("Your account is active but not yet linked to a landlord profile.")}
          tourTarget="agent_assignment"
        />
      ) : (
        <DashboardNotice
          title={ui("Assigned to {value0}", {value0: (assignment.landlord_name || ui("your landlord"))})}
          tourTarget="agent_assignment"
          message={ui("Property enquiries")}
        />
      )}

    </DashboardScreen>
  );
};

const styles = StyleSheet.create({
  brandPanel: { backgroundColor: colors.accountNavy || colors.navy, borderRadius: radius.lg, padding: 14, marginBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  brandLine: { color: colors.white, fontFamily: typography.bold, fontSize: 17, lineHeight: 22 },
  // Amana keeps its ORIGINAL burgundy colour and script font — never yellow.
  brandAmana: { color: '#a12a40', fontFamily: 'AmanaScript', fontSize: 20, letterSpacing: 0.5 },
  brandEyebrow: { color: colors.gold, fontFamily: typography.bold, fontSize: 12, lineHeight: 18, letterSpacing: 0.8 },
  brandTitle: { color: colors.white, fontFamily: typography.semibold, fontSize: 20, lineHeight: 26, marginTop: 2 },
});

export default AgentDashboardScreen;
