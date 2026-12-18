import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import React, { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import {ActivityIndicator, StyleSheet, View} from 'react-native';
import Toast from 'react-native-toast-message';
import { propertyService } from '../../services/propertyService';
import { getErrorMessage, pickList } from '../../utils/http';
import { colors, radius, typography } from '../../theme';
import AppText from '../../components/common/AppText';
import {
  AlertBanner,
  DashboardScreen,
  DashboardSection,
  MainActions,
  ServiceGrid,
  StatusCard,
} from '../../components/dashboard/DashboardKit';
import { DashboardSearchBar } from '../../components/dashboard/DashboardSearch';
import BrandLogoMark from '../../components/brand/BrandLogoMark';

const normalizeSlug = (value = '') =>
  String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const LocationInfoScreen = ({ navigation, route }) => {
  const interfaceLanguage = useInterfaceLanguage();
  const { stateSlug, citySlug, areaSlug } = route?.params || {};
  const [locations, setLocations] = useState([]);
  const [popular, setPopular] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: navigation.canGoBack() });
  }, [navigation, interfaceLanguage]);

  const loadLocations = async () => {
    setLoading(true);
    try {
      const [optionsRes, popularRes] = await Promise.all([
        propertyService.getLocationOptions(),
        propertyService.getPopularLocations(12),
      ]);
      setLocations(pickList(optionsRes, ['data', 'locations']));
      setPopular(pickList(popularRes, ['data', 'locations']));
      setLoadError(false);
    } catch (error) {
      setLoadError(true);
      Toast.show({
        type: 'error',
        text1: ui("Locations unavailable"),
        text2: getErrorMessage(error, 'Could not load location information'),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLocations();
  }, []);

  const selectedState = useMemo(() => {
    if (!stateSlug) return null;
    return locations.find((state) =>
      normalizeSlug(state.slug || state.state_name || state.name) === normalizeSlug(stateSlug)
    );
  }, [locations, stateSlug, interfaceLanguage]);

  const stateName = selectedState?.state_name || selectedState?.name || stateSlug || 'Nigeria';
  const lgas = selectedState?.lgas || selectedState?.cities || [];
  const locationTitle = areaSlug
    ? `${String(areaSlug).replace(/-/g, ' ')}, ${String(citySlug || '').replace(/-/g, ' ')}`
    : citySlug
      ? `${String(citySlug).replace(/-/g, ' ')}, ${stateName}`
      : stateName;

  const routeNames = navigation.getState?.()?.routeNames || [];
  const canBrowse = routeNames.includes('PropertyList');
  const canRequest = routeNames.includes('PropertyAlertRequest');
  const browseLocation = () => navigation.navigate('PropertyList', {
    state: stateName,
    city: citySlug ? String(citySlug).replace(/-/g, ' ') : undefined,
    area: areaSlug ? String(areaSlug).replace(/-/g, ' ') : undefined,
  });
  const areaItems = selectedState ? lgas : popular;

  return (
    <DashboardScreen refreshing={loading} onRefresh={loadLocations} showSearch={false}>
      {/* Fintech layout/grouping only, in Amana RentalHub colours: navy
          brand panel (real logo, Amana in its original burgundy script,
          location title kept), search under the panel scoped to THIS
          location screen only, status card with the real States/Local
          areas figures, round blue/green main actions, conditional
          load-error alert with green GO, and ONE white grouped grid of
          the existing location cards (first 8, More +8) — tapping a
          location still opens PropertyList filtered to it. Existing
          buttons/words/destinations only; only three main actions exist
          on this screen, so no fourth is invented. */}
      <View style={styles.brandPanel}>
        <BrandLogoMark size={42} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText numberOfLines={1} style={styles.brandLine}>
            <AppText style={styles.brandAmana}>Amana </AppText>RentalHub
          </AppText>
          <AppText style={styles.brandEyebrow}>{ui("LOCATION GUIDE")}</AppText>
          <AppText accessibilityRole="header" numberOfLines={2} style={styles.brandTitle}>
            {locationTitle}
          </AppText>
        </View>
      </View>
      <DashboardSearchBar />

      <StatusCard
        name={String(locationTitle).toUpperCase()}
        meta={ui("LOCATION GUIDE")}
        leftLabel={ui("States")}
        leftValue={locations.length || (loading || loadError ? '—' : 0)}
        rightLabel={ui("Local areas")}
        rightValue={(selectedState ? lgas.length : popular.length) || (loading || loadError ? '—' : 0)}
        footer={ui("Explore Amana RentalHub coverage, property search shortcuts and popular rental areas from the app.")}
        searchOnPress={canBrowse ? browseLocation : undefined}
        onRightSearchPress={canBrowse ? browseLocation : undefined}
      />
      <MainActions actions={[
        ...(canBrowse ? [{
          label: ui("Browse properties in {value0}", { value0: locationTitle }),
          aliases: [ui("Search this location")],
          icon: 'business-outline',
          color: colors.blue,
          destination: `PropertyList:${locationTitle}`,
          onPress: browseLocation,
        }] : []),
        ...(canRequest ? [{
          label: ui("Submit property request"),
          subLabels: [ui("Tell Amana RentalHub what you want in this area.")],
          icon: 'megaphone-outline',
          color: colors.success,
          destination: 'PropertyAlertRequest',
          onPress: () => navigation.navigate('PropertyAlertRequest'),
        }] : []),
        {
          label: ui("Refresh"),
          icon: 'refresh-outline',
          color: canBrowse && canRequest ? colors.blue : colors.success,
          destination: 'refresh:locations',
          onPress: loadLocations,
        },
      ]} />
      {loadError && !loading ? (
        <AlertBanner
          title={ui('Could not load locations. Reconnect and refresh.')}
          destination="refresh:locations"
          onPress={loadLocations}
        />
      ) : null}

      <DashboardSection title={selectedState ? ui("Areas in {value0}", { value0: stateName }) : ui("Popular locations")}>
        {loading && !locations.length ? <ActivityIndicator color={colors.blue} /> : null}
        <ServiceGrid services={areaItems.map((item, index) => {
          const label =
            item.lga_name ||
            item.city ||
            item.name ||
            item.state_name ||
            item.location ||
            `Location ${index + 1}`;
          const count = item.property_count || item.count || item.total_properties;
          return {
            id: `location-${label}-${index}`,
            label,
            subLabels: [count
              ? ui("{value0} listed properties", { value0: count })
              : ui('Tap to browse properties here')],
            icon: 'location-outline',
            badge: count ? String(count) : undefined,
            destination: `PropertyList:location:${label}-${index}`,
            onPress: canBrowse
              ? () => navigation.navigate('PropertyList', selectedState
                ? { state: stateName, lga_name: label, city: label }
                : {
                    state: item.state_name || item.state || undefined,
                    city: item.city || undefined,
                    lga_name: item.lga_name || undefined,
                    search: item.state_name || item.city || item.lga_name ? undefined : label,
                  })
              : undefined,
          };
        })} />
        {!loading && !areaItems.length ? (
          <AppText style={styles.empty}>{loadError ? ui('Could not load locations. Reconnect and refresh.') : ui("No detailed areas are available yet.")}</AppText>
        ) : null}
      </DashboardSection>
    </DashboardScreen>
  );
};

const styles = StyleSheet.create({
  brandPanel: { backgroundColor: colors.accountNavy || colors.navy, borderRadius: radius.lg, padding: 14, marginBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  brandLine: { color: colors.white, fontFamily: typography.bold, fontSize: 17, lineHeight: 22 },
  // Amana keeps its ORIGINAL burgundy colour and script font — never yellow.
  brandAmana: { color: '#a12a40', fontFamily: 'AmanaScript', fontSize: 20, letterSpacing: 0.5 },
  brandEyebrow: { color: colors.gold, fontFamily: typography.bold, fontSize: 12, lineHeight: 18, letterSpacing: 0.8 },
  brandTitle: { color: colors.white, fontFamily: typography.semibold, fontSize: 20, lineHeight: 26, marginTop: 2, textTransform: 'capitalize' },
  empty: {
    color: colors.muted,
    fontFamily: typography.regular,
  },
});

export default LocationInfoScreen;
