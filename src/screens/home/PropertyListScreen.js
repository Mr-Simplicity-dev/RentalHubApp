import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import React, {
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, TouchableOpacity, View } from 'react-native';
import TextInput from '../../components/common/AppTextInput';
import Icon from 'react-native-vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import PropertyCard from '../../components/properties/PropertyCard';
import PropertyFilters from '../../components/properties/PropertyFilters';
import { AuthContext } from '../../context/AuthContext';
import { paymentService } from '../../services/paymentService';
import { propertyService } from '../../services/propertyService';
import { savePendingPayment } from '../../services/paymentRecoveryService';
import useNativePaystackCheckout from '../../hooks/useNativePaystackCheckout';
import { hasPaystackCheckout } from '../../services/nativePaymentService';
import AdSpace from '../../components/common/AdSpace';
import { colors, radius, shadows, typography, typeScale } from
'../../theme';
import { getErrorMessage, pickList } from '../../utils/http';

import AppText from '../../components/common/AppText';
const PAGE_SIZE = 15;
const FILTER_KEYS = [
  'min_price',
  'max_price',
  'bedrooms',
  'bathrooms',
  'property_type',
  'state',
  'city',
  'payment_frequency',
];

const PropertyListScreen = ({ route, navigation }) => {
  const interfaceLanguage = useInterfaceLanguage();
  const { isAuthenticated } = useContext(AuthContext);
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [search, setSearch] = useState(route?.params?.search || '');
  const [filtersVisible, setFiltersVisible] = useState(false);
  const [savedIds, setSavedIds] = useState(new Set());
  const [savingId, setSavingId] = useState(null);
  const [locationAccessRequirement, setLocationAccessRequirement] = useState(null);
  const [locationAccessLoading, setLocationAccessLoading] = useState(false);
  const [pendingLocationAccessReference, setPendingLocationAccessReference] = useState('');
  const handledRequestRedirect = useRef(false);
  const handledLocationAccessRef = useRef('');
  const { openNativeCheckout, NativePaystackCheckoutModal } = useNativePaystackCheckout();

  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation, interfaceLanguage]);

  const filters = useMemo(() => route?.params || {}, [route?.params, interfaceLanguage]);
  const genericPaymentReference = route?.params?.reference || route?.params?.trxref || '';
  const locationAccessReference =
    route?.params?.location_access_ref ||
    (String(genericPaymentReference).startsWith('LOC_') ||
    String(genericPaymentReference).startsWith('ARH_LOC_') ? genericPaymentReference : '');
  const activeFilterCount = FILTER_KEYS.filter(
    (key) => filters[key] !== '' && filters[key] !== null && filters[key] !== undefined
  ).length;

  useEffect(() => {
    setSearch(filters.search || '');
  }, [filters.search]);

  const loadPage = async ({ nextPage = 1, append = false, refresh = false } = {}) => {
    if (append) {
      setLoadingMore(true);
    } else if (refresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const hasSearch = ['search', 'state_id', 'lga_name', ...FILTER_KEYS].some(
        (key) => filters[key] !== '' && filters[key] !== null && filters[key] !== undefined
      );
      const params = { ...filters, page: nextPage, limit: PAGE_SIZE };
      const response = hasSearch
        ? await propertyService.searchProperties(params)
        : await propertyService.browseProperties(nextPage, PAGE_SIZE);
      const list = pickList(response, ['data', 'properties']);

      setLocationAccessRequirement(null);
      setItems((previous) => (append ? [...previous, ...list] : list));
      setSavedIds((previous) => {
        const next = append ? new Set(previous) : new Set();
        list.forEach((item) => {
          if (item?.is_saved || item?.saved) next.add(item.id);
        });
        return next;
      });
      setHasMore(list.length >= PAGE_SIZE);
      setPage(nextPage);
    } catch (error) {
      const responseData = error?.response?.data;
      if (
        error?.response?.status === 402 &&
        responseData?.code === 'LOCATION_ACCESS_PAYMENT_REQUIRED'
      ) {
        setLocationAccessRequirement({
          message: responseData.message,
          ...(responseData.data || {}),
        });
        setItems([]);
        setHasMore(false);
        return;
      }

      Toast.show({
        type: 'error',
        text1: ui("Could not load homes"),
        text2: getErrorMessage(error, 'Check your connection and try again.'),
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    loadPage({ nextPage: 1 });
  }, [
    filters.search,
    filters.state_id,
    filters.lga_name,
    filters.city,
    filters.state,
    filters.property_type,
    filters.min_price,
    filters.max_price,
    filters.bedrooms,
    filters.bathrooms,
    filters.payment_frequency,
  ]);

  useEffect(() => {
    const refValue = String(genericPaymentReference);
    // LEGACY compatibility: LOC_ (historical) and ARH_LOC_ (new).
    const isLocationReference = refValue.startsWith('LOC_') || refValue.startsWith('ARH_LOC_');
    const shouldOpenRequest =
      route?.params?.request === '1' ||
      route?.params?.request === 1 ||
      Boolean(route?.params?.alert_ref) ||
      (Boolean(genericPaymentReference) && !isLocationReference);

    if (shouldOpenRequest && !handledRequestRedirect.current) {
      handledRequestRedirect.current = true;
      navigation.navigate('PropertyAlertRequest', route?.params || {});
    }
  }, [genericPaymentReference, navigation, route?.params]);

  const completeLocationAccessPayment = async (
    reference = pendingLocationAccessReference
  ) => {
    if (!reference) return;

    setLocationAccessLoading(true);
    try {
      const response = await paymentService.verifyLocationAccess(reference);
      if (!response.success) {
        throw new Error(response.message || 'Verification failed');
      }

      setLocationAccessRequirement(null);
      setPendingLocationAccessReference('');
      navigation.setParams({
        location_access_ref: undefined,
        reference: undefined,
        trxref: undefined,
      });
      await loadPage({ nextPage: 1 });
      Toast.show({
        type: 'success',
        text1: ui("Location unlocked"),
        text2: response.message || ui("You can now browse homes in this location."),
      });
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: ui("Verification failed"),
        text2: getErrorMessage(error, 'Could not verify location access payment'),
      });
    } finally {
      setLocationAccessLoading(false);
    }
  };

  useEffect(() => {
    if (
      locationAccessReference &&
      handledLocationAccessRef.current !== locationAccessReference
    ) {
      handledLocationAccessRef.current = locationAccessReference;
      completeLocationAccessPayment(locationAccessReference);
    }
  }, [locationAccessReference]);

  const handleLocationAccessPayment = async () => {
    const location = locationAccessRequirement?.location;
    if (!location?.state_id) {
      Toast.show({
        type: 'error',
        text1: ui("Invalid location"),
        text2: ui("Select a valid location before paying."),
      });
      return;
    }

    setLocationAccessLoading(true);
    try {
      const response = await paymentService.initializeLocationAccess({
        state_id: location.state_id,
        lga_name: location.lga_name || undefined,
      });

      if (response.payment_required === false) {
        setLocationAccessRequirement(null);
        await loadPage({ nextPage: 1 });
        Toast.show({
          type: 'success',
          text1: ui("Access active"),
          text2: response.message || ui("You already have access to this location."),
        });
        return;
      }

      const reference = response?.data?.reference;
      if (reference) {
        setPendingLocationAccessReference(reference);
        await savePendingPayment({
          flow: 'location_access',
          reference,
          stateId: location.state_id,
          lgaName: location.lga_name || '',
        });
      }

      if (hasPaystackCheckout(response?.data)) {
        openNativeCheckout({
          transaction: response.data,
          title: ui("Unlock location"),
          subtitle: ui("Pay once to browse verified homes in {value0}.", {value0: (location.lga_name || ui("this location"))}),
          amountLabel: response?.data?.amount
            ? ui("₦{value0}", {value0: (Number(response.data.amount).toLocaleString())})
            : accessFeeLabel,
          onSuccess: (paymentResponse) =>
            completeLocationAccessPayment(paymentResponse?.reference || reference),
          onBrowserFallback: () => {
            Toast.show({
              type: 'info',
              text1: ui("Paystack checkout opened"),
              text2: ui("Complete payment securely, then return here to confirm."),
            });
          },
        });
        return;
      }

      if (reference) {
        await completeLocationAccessPayment(reference);
        return;
      }

      throw new Error(response.message || 'Could not start location access payment.');
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: ui("Payment failed"),
        text2: getErrorMessage(error, 'Could not start location access payment'),
      });
    } finally {
      setLocationAccessLoading(false);
    }
  };

  const submitSearch = () => {
    navigation.setParams({ search: search.trim() || undefined });
  };

  const applyFilters = (nextFilters) => {
    const cleared = Object.fromEntries(FILTER_KEYS.map((key) => [key, undefined]));
    navigation.setParams({ ...cleared, ...nextFilters });
    setFiltersVisible(false);
  };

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
        isSaved ? next.delete(id) : next.add(id);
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
        text2: getErrorMessage(error, ui("Please try again.")),
      });
    } finally {
      setSavingId(null);
    }
  };

  const loadMore = () => {
    if (!loadingMore && hasMore && !loading && !locationAccessRequirement) {
      loadPage({ nextPage: page + 1, append: true });
    }
  };

  const locationLabel = locationAccessRequirement?.location
    ? [
        locationAccessRequirement.location.lga_name,
        locationAccessRequirement.location.state_name,
      ]
        .filter(Boolean)
        .join(', ')
    : 'this location';
  const homeLocationLabel = locationAccessRequirement?.home_location
    ? [
        locationAccessRequirement.home_location.lga_name,
        locationAccessRequirement.home_location.state_name,
      ]
        .filter(Boolean)
        .join(', ')
    : '';
  const accessFeeLabel = `₦${Number(
    locationAccessRequirement?.amount || 10000
  ).toLocaleString()}`;

  const listHeader = (
    <>
      {locationAccessRequirement ? (
        <View style={styles.accessCard}>
          <View style={styles.accessIcon}>
            <Icon name="location" size={20} color={colors.gold} />
          </View>
          <AppText style={styles.accessEyebrow}>{ui("LOCATION ACCESS")}</AppText>
          <AppText style={styles.accessTitle}>{ui("Unlock homes in")}{locationLabel}
          </AppText>
          <AppText style={styles.accessText}>
            {locationAccessRequirement.message ||
              ui('Pay once to browse verified homes outside your registered location.')}
          </AppText>
          {homeLocationLabel ? (
            <AppText style={styles.accessMeta}>{ui("Your registered area: ")}{homeLocationLabel}</AppText>
          ) : null}
          {locationAccessRequirement.access_days ? (
            <AppText style={styles.accessMeta}>{ui("Access remains active for")}{locationAccessRequirement.access_days}{ui("days.")}</AppText>
          ) : null}
          <TouchableOpacity
            disabled={locationAccessLoading}
            onPress={
              pendingLocationAccessReference
                ? () => completeLocationAccessPayment()
                : handleLocationAccessPayment
            }
            style={[styles.accessButton, locationAccessLoading && styles.disabled]}>
            {locationAccessLoading ? (
              <ActivityIndicator color={colors.navy} size="small" />
            ) : (
              <>
                <AppText style={styles.accessButtonText}>
                  {pendingLocationAccessReference
                    ? ui('Confirm payment')
                    : ui("Unlock for {value0}", {value0: (accessFeeLabel)})}
                </AppText>
                <Icon name="arrow-forward" size={18} color={colors.navy} />
              </>
            )}
          </TouchableOpacity>
        </View>
      ) : null}

      {!locationAccessRequirement && !loading ? (
        <View style={styles.resultRow}>
          <AppText style={styles.resultText}>
            {items.length ? ui("{value0}{value1} homes found", {value0: (items.length), value1: (hasMore ? '+' : '')}) : ui('No homes found')}
          </AppText>
          {activeFilterCount ? (
            <AppText style={styles.filterSummary}>{activeFilterCount}{ui(" filters active")}</AppText>
          ) : null}
        </View>
      ) : null}

      <AdSpace placement="properties_inline" />

    </>
  );

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={ui("Go back")}
            onPress={() => navigation.goBack()}
            style={styles.iconButton}>
            <Icon name="arrow-back" size={22} color={colors.navy} />
          </TouchableOpacity>
          <View style={styles.headerCopy}>
            <AppText accessibilityRole="header" style={styles.title}>{ui("Verified homes")}</AppText>
          </View>
        </View>

        <View style={styles.searchRow}>
          <View style={styles.searchField}>
            <Icon name="search-outline" size={20} color={colors.muted} />
            <TextInput
              accessibilityLabel={ui("Search an area or city")}
              onChangeText={setSearch}
              onSubmitEditing={submitSearch}
              placeholder={ui("Search an area or city")}
              placeholderTextColor={colors.muted}
              returnKeyType="search"
              selectionColor={colors.blue}
              style={styles.searchInput}
              value={search}
            />
            {search ? (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={ui("Clear search")}
                hitSlop={8}
                onPress={() => {
                  setSearch('');
                  navigation.setParams({ search: undefined });
                }}>
                <Icon name="close-circle" size={19} color={colors.muted} />
              </TouchableOpacity>
            ) : null}
          </View>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={ui("Search")} onPress={submitSearch} style={styles.searchButton}>
            <Icon name="search-outline" size={21} color={colors.navy} />
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={ui("Open filters")}
            onPress={() => setFiltersVisible(true)}
            style={[styles.filterButton, activeFilterCount && styles.filterButtonActive]}>
            <Icon
              name="options-outline"
              size={21}
              color={activeFilterCount ? colors.white : colors.navy}
            />
            {activeFilterCount ? (
              <View style={styles.filterCount}>
                <AppText style={styles.filterCountText}>{activeFilterCount}</AppText>
              </View>
            ) : null}
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => navigation.navigate('PropertyAlertRequest', {
            search: filters.search,
            state_id: filters.state_id,
            city: filters.city,
            property_type: filters.property_type,
          })}
          style={styles.requestLink}>
          <AppText style={styles.requestLinkText}>{ui("Create property request")}</AppText>
        </TouchableOpacity>
      </View>

      <FlatList
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.list,
          !items.length && !locationAccessRequirement && styles.emptyList,
        ]}
        data={items}
        keyExtractor={(item) => String(item.id)}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          loading ? (
            <View style={styles.loadingState}>
              <ActivityIndicator color={colors.blue} size="large" />
              <AppText style={styles.loadingText}>{ui("Finding the right homes…")}</AppText>
            </View>
          ) : !locationAccessRequirement ? (
            <View style={styles.emptyState}>
              <View style={styles.emptyIcon}>
                <Icon name="search-outline" size={30} color={colors.blue} />
              </View>
              <AppText style={styles.emptyTitle}>{ui("No matching homes yet")}</AppText>
              <AppText style={styles.emptyText}>{ui("Adjust your filters or create a request and we’ll notify you when one arrives.")}</AppText>
              <TouchableOpacity
                onPress={() => navigation.navigate('PropertyAlertRequest', filters)}
                style={styles.emptyAction}>
                <AppText style={styles.emptyActionText}>{ui("Create property request")}</AppText>
              </TouchableOpacity>
            </View>
          ) : null
        }
        ListFooterComponent={
          loadingMore ? (
            <View style={styles.footer}>
              <ActivityIndicator color={colors.blue} size="small" />
            </View>
          ) : !hasMore && items.length ? (
            <View style={styles.endRow}>
              <View style={styles.endLine} />
              <AppText style={styles.endText}>{ui("You’ve seen every home")}</AppText>
              <View style={styles.endLine} />
            </View>
          ) : null
        }
        onEndReached={loadMore}
        onEndReachedThreshold={0.35}
        refreshControl={
          <RefreshControl
            colors={[colors.blue]}
            onRefresh={() => loadPage({ nextPage: 1, refresh: true })}
            refreshing={refreshing}
            tintColor={colors.blue}
          />
        }
        renderItem={({ item }) => (
          <PropertyCard
            isSaved={savedIds.has(item.id)}
            onPress={() => navigation.navigate('PropertyDetail', { id: item.id })}
            onSave={savingId === item.id ? undefined : toggleSave}
            property={item}
          />
        )}
        showsVerticalScrollIndicator={false}
      />

      <PropertyFilters
        initialFilters={filters}
        onApply={applyFilters}
        onClose={() => setFiltersVisible(false)}
        visible={filtersVisible}
      />
      {NativePaystackCheckoutModal}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: colors.surface,
    flex: 1,
  },
  header: {
    backgroundColor: '#08172C',
    paddingBottom: 5,
    paddingHorizontal: 18,
    paddingTop: 7,
  },
  headerTop: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
  },
  iconButton: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 21,
    borderWidth: 1,
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  headerCopy: {
    flex: 1,
  },
  title: {
    color: colors.white,
    fontFamily: typography.bold,
    fontSize: typeScale.xxl,
    lineHeight: 34,
    letterSpacing: -0.5,
    marginTop: 2,
  },
  searchRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  searchField: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    flex: 1,
    flexDirection: 'row',
    minHeight: 52,
    minWidth: 0,
    paddingHorizontal: 10,
  },
  searchInput: {
    color: colors.ink,
    flex: 1,
    minWidth: 0,
    fontFamily: typography.regular,
    fontSize: typeScale.sm,
    lineHeight: 20,
    paddingHorizontal: 10,
  },
  filterButton: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    height: 52,
    justifyContent: 'center',
    position: 'relative',
    width: 46,
  },
  searchButton: {
    alignItems: 'center',
    backgroundColor: '#FFD16A',
    borderRadius: radius.md,
    justifyContent: 'center',
    minHeight: 52,
    width: 46,
  },
  requestLink: {
    alignSelf: 'flex-start',
    justifyContent: 'center',
    minHeight: 44,
  },
  requestLinkText: {
    color: colors.white,
    fontFamily: typography.semibold,
    fontSize: typeScale.sm,
    textDecorationLine: 'underline',
  },
  filterButtonActive: {
    backgroundColor: colors.blue,
    borderColor: colors.blue,
  },
  filterCount: {
    alignItems: 'center',
    backgroundColor: colors.gold,
    borderRadius: 9,
    height: 18,
    justifyContent: 'center',
    position: 'absolute',
    right: -4,
    top: -5,
    width: 18,
  },
  filterCountText: {
    color: colors.navy,
    fontFamily: typography.bold,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  list: {
    padding: 16,
    paddingBottom: 32,
  },
  emptyList: {
    flexGrow: 1,
  },
  resultRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 13,
  },
  resultText: {
    color: colors.ink,
    fontFamily: typography.semibold,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  filterSummary: {
    color: colors.blue,
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  accessCard: {
    backgroundColor: colors.navy,
    borderRadius: radius.lg,
    marginBottom: 18,
    overflow: 'hidden',
    padding: 20,
  },
  accessIcon: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,201,40,0.14)',
    borderRadius: 18,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  accessEyebrow: {
    color: '#9BC3F4',
    fontFamily: typography.bold,
    fontSize: typeScale.xs,
    lineHeight: 18,
    letterSpacing: 0.8,
    marginTop: 17,
  },
  accessTitle: {
    color: colors.white,
    fontFamily: typography.semibold,
    fontSize: typeScale.lg,
    lineHeight: 28,
    letterSpacing: -0.5,
    marginTop: 5,
  },
  accessText: {
    color: '#B7C8E2',
    fontFamily: typography.regular,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 9,
  },
  accessMeta: {
    color: '#8FA8CA',
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 6,
  },
  accessButton: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.gold,
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: 9,
    justifyContent: 'center',
    marginTop: 18,
    minHeight: 44,
    paddingHorizontal: 16,
  },
  accessButtonText: {
    color: colors.navy,
    fontFamily: typography.semibold,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  disabled: {
    opacity: 0.6,
  },
  loadingState: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    minHeight: 330,
  },
  loadingText: {
    color: colors.muted,
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 12,
  },
  emptyState: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    minHeight: 380,
    paddingHorizontal: 25,
  },
  emptyIcon: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBlue,
    borderRadius: 32,
    height: 64,
    justifyContent: 'center',
    width: 64,
  },
  emptyTitle: {
    color: colors.ink,
    fontFamily: typography.semibold,
    fontSize: typeScale.lg,
    lineHeight: 28,
    marginTop: 17,
  },
  emptyText: {
    color: colors.muted,
    fontFamily: typography.regular,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 8,
    textAlign: 'center',
  },
  emptyAction: {
    borderColor: colors.blue,
    borderRadius: radius.pill,
    borderWidth: 1,
    marginTop: 19,
    paddingHorizontal: 17,
    paddingVertical: 11,
  },
  emptyActionText: {
    color: colors.blue,
    fontFamily: typography.semibold,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  footer: {
    paddingVertical: 15,
  },
  endRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 17,
  },
  endLine: {
    backgroundColor: colors.border,
    flex: 1,
    height: 1,
  },
  endText: {
    color: colors.muted,
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
});

export default PropertyListScreen;
