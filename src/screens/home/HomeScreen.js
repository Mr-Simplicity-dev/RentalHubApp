import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { ActivityIndicator, Animated, FlatList, Image, RefreshControl, ScrollView, StatusBar, StyleSheet, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import TextInput from '../../components/common/AppTextInput';
import Icon from 'react-native-vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import AdSpace from '../../components/common/AdSpace';
import BrandMark from '../../components/brand/BrandMark';
import HeadphoneSupportButton from '../../components/calls/HeadphoneSupportButton';
import PropertyCard from '../../components/properties/PropertyCard';
import { useTourTarget } from '../../components/tour/TourTarget';
import { AuthContext } from '../../context/AuthContext';
import useUnreadActivity from '../../hooks/useUnreadActivity';
import { propertyService } from '../../services/propertyService';
import { colors, radius, typography, typeScale } from '../../theme';
import { getErrorMessage, pickList } from '../../utils/http';
import { exploreEntranceStyle, isExploreRowVisible, useExploreEntrance, useExploreMotionEnabled } from './exploreMotion';

import AppText from '../../components/common/AppText';
const defaultLocations = [
  [25, 'Lagos'], [1, 'Abuja'], [33, 'Rivers'], [31, 'Oyo'], [20, 'Kano'], [15, 'Enugu'],
  [2, 'Abia'], [3, 'Adamawa'], [4, 'Akwa Ibom'], [5, 'Anambra'], [6, 'Bauchi'], [7, 'Bayelsa'],
  [8, 'Benue'], [9, 'Borno'], [10, 'Cross River'], [11, 'Delta'], [12, 'Ebonyi'], [13, 'Edo'],
  [14, 'Ekiti'], [16, 'Gombe'], [17, 'Imo'], [18, 'Jigawa'], [19, 'Kaduna'], [21, 'Katsina'],
  [22, 'Kebbi'], [23, 'Kogi'], [24, 'Kwara'], [26, 'Nasarawa'], [27, 'Niger'], [28, 'Ogun'],
  [29, 'Ondo'], [30, 'Osun'], [32, 'Plateau'], [34, 'Sokoto'], [35, 'Taraba'], [36, 'Yobe'],
  [37, 'Zamfara'],
].map(([id, state_name]) => ({ id, state_id: id, state_name, property_count: 0 }));
const propertyTypes = [
  { get "label"() { return ui("Apartment"); }, value: 'apartment', icon: 'business-outline' },
  { get "label"() { return ui("House"); }, value: 'house', icon: 'home-outline' },
  { get "label"() { return ui("Duplex"); }, value: 'duplex', icon: 'layers-outline' },
  { get "label"() { return ui("Short let"); }, value: 'short_let', icon: 'bed-outline' },
];

const featuredGap = 12;
const featuredViewability = { itemVisiblePercentThreshold: 45 };
const FeaturedSeparator = () => <View style={styles.featuredSeparator} />;

const FeaturedHomeEntry = ({ enabled, visible, index, width, children }) => {
  const progress = useExploreEntrance(enabled, visible, 360, Math.min(index, 2) * 60);
  return <Animated.View style={[{ width }, exploreEntranceStyle(progress)]}>{children}</Animated.View>;
};

const HomeScreen = ({ navigation }) => {
  const interfaceLanguage = useInterfaceLanguage();
  const isRTL = interfaceLanguage?.split('-')[0] === 'ar';
  const focused = useIsFocused();
  const motionEnabled = useExploreMotionEnabled() && focused;
  const { width } = useWindowDimensions();
  const featuredWidth = Math.max(248, Math.min(340, width - 64));
  const photoProgress = useExploreEntrance(motionEnabled, true, 8000);
  const headingProgress = useExploreEntrance(motionEnabled, true, 350);
  const subtitleProgress = useExploreEntrance(motionEnabled, true, 350, 80);
  const { isAuthenticated, user } = useContext(AuthContext);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [featured, setFeatured] = useState([]);
  const [locations, setLocations] = useState(defaultLocations);
  const [showAllStates, setShowAllStates] = useState(false);
  const [savedIds, setSavedIds] = useState(() => new Set());
  const [savingId, setSavingId] = useState(null);
  // Bell badge = notifications only; messages are badged on the Messages tab.
  const { unreadNotifications } = useUnreadActivity();
  const [featuredReached, setFeaturedReached] = useState(false);
  const [visibleFeaturedIds, setVisibleFeaturedIds] = useState(() => new Set());
  const featuredRowLayout = useRef(null);
  const viewportHeight = useRef(0);
  const scrollOffset = useRef(0);
  const hasReachedFeatured = useRef(false);

  const checkFeaturedPosition = () => {
    if (!hasReachedFeatured.current && isExploreRowVisible(featuredRowLayout.current, scrollOffset.current, viewportHeight.current)) {
      hasReachedFeatured.current = true;
      setFeaturedReached(true);
    }
  };

  const updateVisibleFeatured = useCallback(({ viewableItems }) => {
    setVisibleFeaturedIds(new Set(viewableItems.map(({ item }) => item.id)));
  }, []);

  const featuredCards = useMemo(() => featured.slice(0, 6), [featured]);
  const firstName = String(user?.full_name || user?.name || '').trim().split(/\s+/)[0];
  const notificationsTourTarget = useTourTarget('header_notifications', {
    padding: 6,
    radius: 18,
  });

  const loadHome = async ({ refresh = false } = {}) => {
    if (refresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const [featuredRes, statesRes, allStatesRes] = await Promise.all([
        propertyService.getFeaturedProperties(8),
        propertyService.getPopularLocations(37).catch(() => null),
        propertyService.getStates().catch(() => null),
      ]);
      setFeatured(pickList(featuredRes, ['data', 'properties']));
      const popularList = pickList(statesRes, ['data', 'locations', 'states']);
      const stateList = pickList(allStatesRes, ['data', 'states', 'locations']);
      const mergedMap = new Map();
      for (const item of popularList) {
        const key = String(item?.state_name || item?.name || '').trim().toLowerCase();
        if (key) mergedMap.set(key, item);
      }
      for (const item of [...stateList, ...defaultLocations]) {
        const key = String(item?.state_name || item?.name || '').trim().toLowerCase();
        if (key && !mergedMap.has(key)) {
          mergedMap.set(key, {
            ...item,
            state_id: item.state_id || item.id,
            property_count: Number(item.property_count || 0),
          });
        }
      }
      const mergedLocations = Array.from(mergedMap.values());
      setLocations(mergedLocations.length ? mergedLocations : defaultLocations);
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: ui("Could not refresh Explore"),
        text2: getErrorMessage(error, 'Please check your connection and try again.'),
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadHome();
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      setSavedIds(new Set());
      return undefined;
    }
    let cancelled = false;
    const loadSaved = async () => {
      try {
        const savedRes = await propertyService.getSavedProperties({ limit: 100 });
        if (cancelled) return;
        const list = pickList(savedRes, ['data', 'properties']);
        setSavedIds(new Set(list.map((item) => item.id)));
      } catch {
        // Ignore transient saved list load failures
      }
    };
    loadSaved();
    const unsubscribe = navigation.addListener('focus', loadSaved);
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [isAuthenticated, navigation]);

  const toggleSave = async (id) => {
    if (!isAuthenticated) {
      navigation.navigate('Login');
      return;
    }
    const isSaved = savedIds.has(id);
    setSavingId(id);
    try {
      if (isSaved) {
        await propertyService.unsaveProperty(id);
      } else {
        await propertyService.saveProperty(id);
      }
      setSavedIds((previous) => {
        const next = new Set(previous);
        if (isSaved) {
          next.delete(id);
        } else {
          next.add(id);
        }
        return next;
      });
      Toast.show({
        type: 'success',
        text1: isSaved ? ui("Removed from saved homes") : ui("Home saved"),
      });
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: ui("Could not update saved homes"),
        text2: getErrorMessage(error, 'Please try again.'),
      });
    } finally {
      setSavingId(null);
    }
  };

  const goToPropertyList = (params = {}) => {
    navigation.navigate('PropertyList', params);
  };

  const submitSearch = () => {
    const value = search.trim();
    goToPropertyList(value ? { search: value } : {});
  };

  // Guests arrive here from "Explore homes" on the welcome screen — the brand mark
  // doubles as the way back to it.
  const goBackToWelcome = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('Welcome');
    }
  };

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.surface} />
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        onLayout={({ nativeEvent }) => {
          viewportHeight.current = nativeEvent.layout.height;
          checkFeaturedPosition();
        }}
        onScroll={featuredReached ? undefined : ({ nativeEvent }) => {
          scrollOffset.current = nativeEvent.contentOffset.y;
          checkFeaturedPosition();
        }}
        scrollEventThrottle={32}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadHome({ refresh: true })}
            colors={[colors.blue]}
            tintColor={colors.blue}
          />
        }>
        <View style={styles.topBar}>
          {isAuthenticated ? (
            <View style={styles.brandWrap}>
              <BrandMark compact />
            </View>
          ) : (
            <TouchableOpacity
              accessibilityLabel={ui("Back to welcome screen")}
              accessibilityRole="button"
              activeOpacity={0.75}
              onPress={goBackToWelcome}
              style={styles.brandButton}>
              <BrandMark compact />
            </TouchableOpacity>
          )}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {isAuthenticated ? <HeadphoneSupportButton variant="light" /> : null}
            <TouchableOpacity
            {...notificationsTourTarget}
            accessibilityLabel={
              isAuthenticated
                ? ui("Open notifications{value0}", {value0: (unreadNotifications ? `, ${unreadNotifications} unread` : '')})
                : ui("Sign in")
            }
            accessibilityRole="button"
            onPress={() =>
              navigation.navigate(isAuthenticated ? 'Notifications' : 'Login')
            }
            style={styles.topAction}>
            <Icon
              name={isAuthenticated ? 'notifications-outline' : 'person-outline'}
              size={21}
              color={colors.navy}
            />
            {isAuthenticated && unreadNotifications > 0 ? (
              <View style={styles.actionBadge}>
                <AppText style={styles.actionBadgeText}>
                  {unreadNotifications > 99 ? '99+' : unreadNotifications}
                </AppText>
              </View>
            ) : null}
          </TouchableOpacity>
          </View>
        </View>

        <View style={styles.hero}>
          <View pointerEvents="none" accessible={false} style={StyleSheet.absoluteFillObject}>
            <Animated.Image
              source={require('../../../assets/brand/explore-hero.jpg')}
              resizeMode="cover"
              fadeDuration={0}
              style={[styles.heroPhoto, motionEnabled && {
                transform: [{ scale: photoProgress.interpolate({ inputRange: [0, 1], outputRange: [1, 1.016] }) }],
              }]}
            />
            <Image source={require('../../../assets/brand/explore-hero-shade.png')} resizeMode="stretch" fadeDuration={0} style={styles.heroShade} />
          </View>
          <View style={[styles.heroContent, { direction: isRTL ? 'rtl' : 'ltr', paddingTop: width < 360 ? 92 : 118 }]}>
            <Animated.View style={exploreEntranceStyle(headingProgress)}>
              {firstName ? <AppText style={[styles.greeting, isRTL && styles.rightAligned]}>{ui("Hello, ")}{firstName}</AppText> : null}
              <AppText accessibilityRole="header" style={[styles.title, width < 360 && styles.titleSmall, isRTL && styles.rightAligned]}>{ui("Find your next home in Nigeria.")}</AppText>
              <View style={styles.heroRule} />
            </Animated.View>
            <Animated.View style={exploreEntranceStyle(subtitleProgress)}>
              <AppText style={[styles.subtitle, isRTL && styles.rightAligned]}>{ui("Explore verified rental homes across Nigeria.")}</AppText>
            </Animated.View>
            <View style={styles.searchCard}>
              <Icon name="search-outline" size={21} color={colors.muted} />
              <TextInput
                accessibilityLabel={ui("City, state or neighbourhood")}
                value={search}
                onChangeText={setSearch}
                placeholder={ui("Search properties")}
                placeholderTextColor="#475569"
                style={[styles.searchInput, isRTL && styles.rightAligned]}
                returnKeyType="search"
                selectionColor={colors.blue}
                onSubmitEditing={submitSearch}
              />
            </View>
            <TouchableOpacity accessibilityRole="button" onPress={submitSearch} style={styles.searchButton}>
              <AppText style={styles.searchButtonText}>{ui("Search")}</AppText>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" onPress={() => navigation.navigate('PropertyAlertRequest')} style={styles.heroRequest}>
              <AppText style={[styles.heroRequestText, isRTL && styles.rightAligned]}>{ui("Create property request")}</AppText>
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView
          horizontal
          contentContainerStyle={styles.typeRow}
          showsHorizontalScrollIndicator={false}>
          {propertyTypes.map((type) => (
            <TouchableOpacity
              key={type.value}
              activeOpacity={0.8}
              onPress={() => goToPropertyList({ property_type: type.value })}
              style={styles.typeChip}>
              <View style={styles.typeIcon}>
                <Icon name={type.icon} size={18} color={colors.blue} />
              </View>
              <AppText style={styles.typeText}>{type.label}</AppText>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={styles.sectionHeader}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <AppText style={styles.sectionEyebrow}>{ui("CURATED FOR YOU")}</AppText>
            <AppText style={styles.sectionTitle}>{ui("Featured homes")}</AppText>
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => goToPropertyList()}
            style={styles.seeAllButton}>
            <AppText style={styles.seeAllText}>{ui("See all")}</AppText>
            <Icon name="chevron-forward" size={16} color={colors.blue} />
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.loadingState}>
            <ActivityIndicator size="large" color={colors.blue} />
            <AppText style={styles.loadingText}>{ui("Finding verified homes…")}</AppText>
          </View>
        ) : featuredCards.length ? (
          <View onLayout={({ nativeEvent }) => {
            featuredRowLayout.current = nativeEvent.layout;
            checkFeaturedPosition();
          }}>
            <FlatList
              horizontal
              data={featuredCards}
              keyExtractor={(item) => String(item.id)}
              contentContainerStyle={styles.featuredRow}
              ItemSeparatorComponent={FeaturedSeparator}
              initialNumToRender={6}
              removeClippedSubviews={false}
              decelerationRate="fast"
              snapToInterval={featuredWidth + featuredGap}
              showsHorizontalScrollIndicator={false}
              viewabilityConfig={featuredViewability}
              onViewableItemsChanged={updateVisibleFeatured}
              renderItem={({ item, index }) => (
                <FeaturedHomeEntry enabled={motionEnabled} visible={featuredReached && visibleFeaturedIds.has(item.id)} index={index} width={featuredWidth}>
                  <PropertyCard
                    property={item}
                    isSaved={savedIds.has(item.id)}
                    onSave={savingId === item.id ? undefined : toggleSave}
                    onPress={() => navigation.navigate('PropertyDetail', { id: item.id })}
                  />
                </FeaturedHomeEntry>
              )}
            />
          </View>
        ) : (
          <View style={styles.emptyState}>
            <Icon name="home-outline" size={25} color={colors.blue} />
            <View style={styles.emptyCopy}>
              <AppText style={styles.emptyTitle}>{ui("Fresh listings are on the way")}</AppText>
              <AppText style={styles.emptyText}>{ui("Browse all available properties for now.")}</AppText>
            </View>
          </View>
        )}

        <View style={styles.sectionHeader}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <AppText style={styles.sectionEyebrow}>{ui("NATIONWIDE COVERAGE")}</AppText>
            <AppText style={styles.sectionTitle}>{ui("All 36 States & FCT")}</AppText>
          </View>
          <TouchableOpacity
            onPress={() => setShowAllStates((prev) => !prev)}
            style={styles.seeAllButton}>
            <AppText style={styles.seeAllText}>
              {showAllStates ? ui("Show fewer states") : ui("Show all 37 states")}
            </AppText>
            <Icon
              name={showAllStates ? 'chevron-up' : 'chevron-down'}
              size={16}
              color={colors.blue}
              style={{ marginLeft: 4 }}
            />
          </TouchableOpacity>
        </View>

        {showAllStates ? (
          <View style={styles.locationGrid}>
            {locations.map((item) => (
              <TouchableOpacity
                key={item.id || item.state_name}
                activeOpacity={0.82}
                onPress={() => goToPropertyList({ state_id: item.state_id || item.id })}
                style={styles.locationGridCard}>
                <View style={styles.locationIcon}>
                  <Icon name="location" size={17} color={colors.blue} />
                </View>
                <AppText style={styles.locationName} numberOfLines={2}>
                  {item.state_name || item.name}
                </AppText>
                <AppText style={styles.locationMeta}>
                  {Number(item.property_count || 0).toLocaleString()} {ui("homes")}
                </AppText>
              </TouchableOpacity>
            ))}
          </View>
        ) : (
          <ScrollView
            horizontal
            contentContainerStyle={styles.locationRow}
            showsHorizontalScrollIndicator={false}>
            {locations.slice(0, 8).map((item) => (
              <TouchableOpacity
                key={item.id || item.state_name}
                activeOpacity={0.82}
                onPress={() => goToPropertyList({ state_id: item.state_id || item.id })}
                style={styles.locationCard}>
                <View style={styles.locationIcon}>
                  <Icon name="location" size={18} color={colors.blue} />
                </View>
                <AppText style={styles.locationName} numberOfLines={2}>
                  {item.state_name || item.name}
                </AppText>
                <AppText style={styles.locationMeta}>
                  {Number(item.property_count || 0).toLocaleString()} {ui("homes")}
                </AppText>
                <Icon
                  name="arrow-forward-circle-outline"
                  size={23}
                  color={colors.blue}
                  style={styles.locationArrow}
                />
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        <View style={styles.sectionHeader}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <AppText style={styles.sectionEyebrow}>{ui("SPONSORED")}</AppText>
            <AppText style={styles.sectionTitle}>{ui("Featured offers")}</AppText>
          </View>
        </View>
        <View style={styles.adSection}>
          <AdSpace placement="home_featured" />
        </View>

        <TouchableOpacity
          activeOpacity={0.88}
          style={styles.requestCard}
          onPress={() => navigation.navigate('PropertyAlertRequest')}>
          <View style={styles.requestWatermark}>
            <Icon name="search" size={112} color="rgba(255,255,255,0.05)" />
          </View>
          <View style={styles.requestIcon}>
            <Icon name="sparkles" size={20} color={colors.gold} />
          </View>
          <AppText style={styles.requestTitle}>{ui("Can’t find the right home?")}</AppText>
          <AppText style={styles.requestText}>{ui("Tell us what you need and we’ll alert you when a matching property arrives.")}</AppText>
          <View style={styles.requestAction}>
            <AppText style={styles.requestActionText}>{ui("Create property request")}</AppText>
            <Icon name="arrow-forward" size={18} color={colors.navy} />
          </View>
        </TouchableOpacity>

        <View style={styles.trustLine}>
          <Icon name="shield-checkmark" size={16} color={colors.success} />
          <AppText style={styles.trustText}>{ui("Listings reviewed for a safer rental journey")}</AppText>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: colors.surface,
    flex: 1,
  },
  screen: {
    backgroundColor: colors.surface,
    flex: 1,
  },
  content: {
    paddingBottom: 34,
  },
  topBar: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 9,
  },
  brandButton: {
    alignItems: 'center',
    flexDirection: 'row',
    minHeight: 48,
    minWidth: 48,
    flexShrink: 1,
    minWidth: 0,
    paddingRight: 12,
    paddingVertical: 6,
  },
  topAction: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 24,
    borderWidth: 1,
    height: 48,
    minHeight: 48,
    minWidth: 48,
    justifyContent: 'center',
    position: 'relative',
    width: 48,
  },
  brandWrap: {
    alignItems: 'center',
    flexDirection: 'row',
    position: 'relative',
  },
  logoBadge: {
    alignItems: 'center',
    backgroundColor: colors.danger,
    borderColor: colors.white,
    borderRadius: 9,
    borderWidth: 2,
    justifyContent: 'center',
    minWidth: 24,
    paddingHorizontal: 4,
    position: 'absolute',
    right: -8,
    top: -6,
  },
  logoBadgeText: {
    color: colors.white,
    fontFamily: typography.bold,
    fontSize: 12,
    lineHeight: 16,
  },
  actionBadge: {
    alignItems: 'center',
    backgroundColor: colors.danger,
    borderColor: colors.white,
    borderRadius: 9,
    borderWidth: 2,
    justifyContent: 'center',
    minWidth: 24,
    paddingHorizontal: 4,
    position: 'absolute',
    right: -2,
    top: -4,
  },
  actionBadgeText: {
    color: colors.white,
    fontFamily: typography.bold,
    fontSize: 12,
    lineHeight: 16,
  },
  hero: {
    marginTop: 12,
    overflow: 'hidden',
    backgroundColor: '#08172C',
  },
  heroPhoto: {
    width: '100%',
    height: '86%',
  },
  heroShade: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  heroContent: {
    alignSelf: 'center',
    maxWidth: 580,
    width: '100%',
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  greeting: {
    color: colors.gold,
    fontFamily: typography.semibold,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginBottom: 7,
    textAlign: 'left',
  },
  title: {
    textAlign: 'left',
    maxWidth: 440,
    color: colors.white,
    fontFamily: typography.bold,
    fontSize: typeScale.hero + 2,
    letterSpacing: -0.7,
    lineHeight: 39,
  },
  titleSmall: {
    fontSize: 26,
    lineHeight: 34,
  },
  heroRule: {
    alignSelf: 'flex-start',
    width: 44,
    height: 3,
    marginVertical: 10,
    backgroundColor: colors.gold,
    borderRadius: radius.pill,
  },
  subtitle: {
    textAlign: 'left',
    color: '#F1F4F9',
    fontFamily: typography.regular,
    fontSize: typeScale.base,
    lineHeight: 23,
  },
  rightAligned: {
    textAlign: 'right',
  },
  searchCard: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: '#E6EBF3',
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    marginTop: 16,
    minHeight: 48,
    paddingHorizontal: 12,
  },
  searchInput: {
    color: colors.ink,
    flex: 1,
    minWidth: 0,
    fontFamily: typography.regular,
    fontSize: typeScale.sm,
    lineHeight: 20,
    paddingHorizontal: 11,
    paddingVertical: 7,
    textAlignVertical: 'center',
  },
  searchButton: {
    alignItems: 'center',
    backgroundColor: '#FFD16A',
    borderRadius: radius.md,
    minHeight: 48,
    justifyContent: 'center',
    marginTop: 7,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchButtonText: {
    color: colors.navy,
    fontFamily: typography.bold,
    fontSize: typeScale.base,
  },
  heroRequest: {
    alignSelf: 'flex-start',
    justifyContent: 'center',
    minHeight: 48,
    maxWidth: '100%',
    marginTop: 4,
  },
  heroRequestText: {
    color: colors.white,
    fontFamily: typography.semibold,
    fontSize: typeScale.sm,
    textDecorationLine: 'underline',
  },
  typeRow: {
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 17,
  },
  typeChip: {
    alignItems: 'center',
    minHeight: 48,
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    minHeight: 48,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  typeIcon: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBlue,
    borderRadius: 15,
    height: 30,
    justifyContent: 'center',
    width: 30,
  },
  typeText: {
    color: colors.text,
    fontFamily: typography.semibold,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginHorizontal: 9,
  },
  sectionHeader: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 14,
    marginHorizontal: 20,
    marginTop: 27,
  },
  sectionEyebrow: {
    color: colors.blue,
    fontFamily: typography.bold,
    fontSize: typeScale.xs,
    lineHeight: 18,
    letterSpacing: 0.8,
  },
  sectionTitle: {
    color: colors.ink,
    fontFamily: typography.bold,
    fontSize: typeScale.xl,
    lineHeight: 32,
    letterSpacing: -0.5,
    marginTop: 5,
  },
  seeAllButton: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    minHeight: 48,
    minWidth: 48,
    flexShrink: 0,
    justifyContent: 'center',
    minHeight: 48,
    paddingLeft: 12,
    paddingVertical: 6,
  },
  seeAllText: {
    color: colors.blue,
    fontFamily: typography.semibold,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  loadingState: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: radius.md,
    justifyContent: 'center',
    marginHorizontal: 20,
    minHeight: 320,
  },
  loadingText: {
    color: colors.text,
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 12,
  },
  featuredRow: {
    paddingHorizontal: 20,
  },
  featuredSeparator: {
    width: featuredGap,
  },
  emptyState: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    marginHorizontal: 20,
    padding: 18,
  },
  emptyCopy: {
    flex: 1,
    marginLeft: 13,
  },
  emptyTitle: {
    color: colors.ink,
    fontFamily: typography.semibold,
    fontSize: typeScale.sm,
    lineHeight: 20,
  },
  emptyText: {
    color: colors.text,
    fontFamily: typography.regular,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 3,
  },
  locationRow: {
    gap: 12,
    paddingHorizontal: 20,
  },
  locationGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    paddingHorizontal: 20,
  },
  locationGridCard: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    minHeight: 118,
    overflow: 'hidden',
    padding: 14,
    flexBasis: '46%',
    flexGrow: 1,
    minWidth: 132,
    maxWidth: '100%',
  },
  locationCard: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    minHeight: 145,
    overflow: 'hidden',
    padding: 16,
    width: 156,
  },
  locationIcon: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBlue,
    borderRadius: 17,
    height: 34,
    justifyContent: 'center',
    width: 34,
  },
  locationName: {
    color: colors.navy,
    fontFamily: typography.bold,
    fontSize: typeScale.reading,
    lineHeight: 21,
    marginTop: 15,
  },
  locationMeta: {
    color: colors.text,
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 4,
  },
  locationArrow: {
    bottom: 13,
    position: 'absolute',
    right: 13,
  },
  adSection: {
    marginHorizontal: 20,
  },
  requestCard: {
    alignItems: 'center',
    backgroundColor: colors.navy,
    borderRadius: radius.lg,
    marginHorizontal: 20,
    marginTop: 35,
    overflow: 'hidden',
    padding: 21,
  },
  requestWatermark: {
    position: 'absolute',
    right: -18,
    top: -15,
  },
  requestIcon: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,201,40,0.14)',
    borderRadius: 19,
    height: 38,
    justifyContent: 'center',
    width: 38,
  },
  requestTitle: {
    textAlign: 'center',
    maxWidth: '100%',
    color: colors.white,
    fontFamily: typography.semibold,
    fontSize: typeScale.lg,
    lineHeight: 28,
    letterSpacing: -0.5,
    marginTop: 18,
  },
  requestText: {
    textAlign: 'center',
    width: '100%',
    color: '#D7E3F5',
    fontFamily: typography.regular,
    fontSize: typeScale.sm,
    lineHeight: 20,
    marginTop: 8,
    maxWidth: 300,
  },
  requestAction: {
    alignItems: 'center',
    alignSelf: 'center',
    justifyContent: 'center',
    maxWidth: '100%',
    minHeight: 48,
    backgroundColor: colors.gold,
    borderRadius: radius.pill,
    flexDirection: 'row',
    marginTop: 20,
    paddingHorizontal: 15,
    paddingVertical: 11,
  },
  requestActionText: {
    textAlign: 'center',
    flexShrink: 1,
    color: colors.navy,
    fontFamily: typography.bold,
    fontSize: typeScale.sm,
    lineHeight: 20,
    marginRight: 9,
  },
  trustLine: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    marginHorizontal: 20,
    marginTop: 24,
  },
  trustText: {
    color: colors.text,
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginLeft: 7,
  },
});

export default HomeScreen;
