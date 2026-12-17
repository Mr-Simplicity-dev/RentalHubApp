import LawyerTransfers from '../../components/admin/LawyerTransfers';
import useAdminNotificationHeader from '../../hooks/useAdminNotificationHeader';
import PropertyProtectionEntry from '../../components/dashboard/PropertyProtectionEntry';
import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import Toast from 'react-native-toast-message';
import { legalService } from '../../services/legalService';
import { colors } from '../../theme';
import { getErrorMessage, pickList } from '../../utils/http';
import {
  ActionRow,
  AlertBanner,
  DashboardHero,
  DashboardScreen,
  DashboardSection,
  MainActions,
  PromoCard,
  ServiceGrid,
  StatusCard,
} from '../../components/dashboard/DashboardKit';

const ZonalLawyerDashboardScreen = ({ navigation }) => {
  const interfaceLanguage = useInterfaceLanguage();
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);

  useAdminNotificationHeader(navigation);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const response = await legalService.getAuthorizedProperties();
      setProperties(pickList(response, ['data', 'properties']));
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: ui("Failed"),
        text2: getErrorMessage(error, 'Could not load zonal lawyer dashboard'),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const representedClients = new Set(
    properties
      .map((property) => property.client_email || property.client_name)
      .filter(Boolean)
  ).size;
  const coveredLocations = new Set(
    properties
      .map((property) => {
        const state = property.state_name || property.state || '';
        return [property.city, state].filter(Boolean).join(', ');
      })
      .filter(Boolean)
  ).size;

  const summaryCards = [
    { label: ui("Authorized Properties"), value: String(properties.length), icon: 'business-outline', color: colors.blue },
    { label: ui("Represented Clients"), value: String(representedClients), icon: 'people-outline', color: '#A66B00' },
    { label: ui("Covered Locations"), value: String(coveredLocations), icon: 'location-outline', color: colors.success },
  ];

  return (
    <DashboardScreen refreshing={loading} onRefresh={loadDashboard}>
      <DashboardHero
        eyebrow={ui("ZONAL LAWYER")}
        title={ui("Zonal legal oversight")}
        subtitle={ui("Review the property assignments and client matters you are authorised to access across your zone.")}
        icon="scale-outline"
        onRefresh={loadDashboard}
      />

      <StatusCard
        name={ui('ZONAL LEGAL OVERSIGHT')}
        meta={ui('Zonal Lawyer')}
        leftLabel={summaryCards[0].label}
        leftValue={summaryCards[0].value}
        rightLabel={summaryCards[1].label}
        rightValue={summaryCards[1].value}
        footer={summaryCards.slice(2).map((card) => `${card.label}: ${card.value}`).join(' · ')}
        onPress={() => navigation.navigate('LawyerDashboard')}
      />
      <MainActions actions={[
        { label: ui('Properties'), icon: 'business-outline', color: colors.blue, badge: summaryCards[0].value !== '-' ? String(summaryCards[0].value) : undefined, onPress: () => navigation.navigate('LawyerDashboard') },
        { label: ui('Clients'), icon: 'people-outline', color: colors.success, badge: summaryCards[1].value !== '-' ? String(summaryCards[1].value) : undefined, onPress: () => navigation.navigate('LawyerDashboard') },
        { label: ui('Locations'), icon: 'location-outline', color: colors.blue, badge: summaryCards[2].value !== '-' ? String(summaryCards[2].value) : undefined, onPress: () => navigation.navigate('LawyerDashboard') },
        { label: ui('Verify'), icon: 'shield-checkmark-outline', color: colors.success, onPress: () => navigation.navigate('VerifyCase') },
      ]} />
      <AlertBanner title={ui('Review authorized properties and client matters')} icon="scale-outline" onPress={() => navigation.navigate('LawyerDashboard')} />
      <ServiceGrid services={[
        { label: ui('Properties & disputes'), icon: 'business-outline', onPress: () => navigation.navigate('LawyerDashboard') },
        { label: ui('Verify evidence'), icon: 'shield-checkmark-outline', onPress: () => navigation.navigate('VerifyCase') },
        { label: ui('Authorized'), icon: 'folder-outline', badge: summaryCards[0].value !== '-' ? String(summaryCards[0].value) : undefined, onPress: () => navigation.navigate('LawyerDashboard') },
        { label: ui('Clients'), icon: 'people-outline', badge: summaryCards[1].value !== '-' ? String(summaryCards[1].value) : undefined, onPress: () => navigation.navigate('LawyerDashboard') },
        { label: ui('Locations'), icon: 'map-outline', badge: summaryCards[2].value !== '-' ? String(summaryCards[2].value) : undefined, onPress: () => navigation.navigate('LawyerDashboard') },
        { label: ui('Refresh'), icon: 'refresh-outline', onPress: loadDashboard },
      ]} />
      <PromoCard title={ui('Zonal legal oversight')} subtitle={ui('Review the property assignments and client matters you are authorised to access across your zone.')} actionLabel={ui('Go')} onPress={() => navigation.navigate('LawyerDashboard')} />
<PropertyProtectionEntry />

      <LawyerTransfers />

      <DashboardSection title={ui("Legal tools")}>
        <ActionRow
          title={ui("Properties & disputes")}
          subtitle={ui("Review authorized properties and manage disputes.")}
          icon="business-outline"
          onPress={() => navigation.navigate('LawyerDashboard')}
        />
        <ActionRow
          title={ui("Verify evidence")}
          subtitle={ui("Verify case integrity and evidence authenticity.")}
          icon="shield-checkmark-outline"
          onPress={() => navigation.navigate('VerifyCase')}
        />
      </DashboardSection>
    </DashboardScreen>
  );
};

export default ZonalLawyerDashboardScreen;
