import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import React, { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {ActivityIndicator,
  Alert,
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  TouchableOpacity,
  View,} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import BrandImagePlaceholder from '../../components/common/BrandImagePlaceholder';
import DamageReportCapture from '../../components/properties/DamageReportCapture';
import PropertyUpdateModal from '../../components/properties/PropertyUpdateModal';
import ListingAssistancePanel from '../../components/properties/ListingAssistancePanel';
import FeaturePropertyModal from '../../components/properties/FeaturePropertyModal';
import BankTransferCheckout from '../../components/BankTransferCheckout';
import { AuthContext } from '../../context/AuthContext';
import { propertyService } from '../../services/propertyService';
import { paymentService } from '../../services/paymentService';
import { colors, radius, typography, typeScale } from '../../theme';
import { getErrorMessage, pickList } from '../../utils/http';

import AppText from '../../components/common/AppText';
import { useTourTarget } from '../../components/tour/TourTarget';
const MyPropertiesScreen = ({ navigation, route }) => {
  const interfaceLanguage = useInterfaceLanguage();
  const { user } = useContext(AuthContext);
  const agentPropertiesTarget = useTourTarget('agent_properties', {
    disabled: user?.user_type !== 'agent',
    padding: 6,
    radius: 18,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const actionBusy=useRef(false);
  const openedFixRef=useRef('');
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState('all');
  const [damagePropertyId, setDamagePropertyId] = useState(null);
  const [editingProperty, setEditingProperty] = useState(null);
  const [featuredPlan, setFeaturedPlan] = useState(null);
  const [featureProperty, setFeatureProperty] = useState(null);
  const [listingTransfer, setListingTransfer] = useState(null);

  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation, interfaceLanguage]);

  const loadProperties = async ({ refresh = false } = {}) => {
    refresh ? setRefreshing(true) : setLoading(true);
    try {
      const response = await propertyService.getMyProperties();
      setItems(pickList(response, ['data', 'properties']));
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: ui("Could not load properties"),
        text2: getErrorMessage(error, ui("Please try again.")),
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadProperties();
  }, []);

  useEffect(() => {
    const focusId = route?.params?.focusPropertyId;
    if (!focusId || openedFixRef.current === String(focusId) || !items.length) return;
    const property = items.find(item => String(item.id) === String(focusId));
    if (!property) return;
    openedFixRef.current = String(focusId);
    navigation.setParams({ focusPropertyId: undefined, action: undefined });
    if (String(property.status || '').toLowerCase() === 'rejected') setEditingProperty(property);
  }, [items, navigation, route?.params?.focusPropertyId]);

  useEffect(() => {
    let active = true;
    paymentService.getListingPlans()
      .then((response) => {
        if (!active) return;
        const plans = Array.isArray(response?.data) ? response.data : [];
        setFeaturedPlan(plans.find((plan) => plan.id === 'featured_listing_30') || null);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const isFeatured = (item) => {
    if (item?.featured_active === true) return true;
    if (!item?.featured) return false;
    return !item.featured_until || new Date(item.featured_until) > new Date();
  };

  const statusOf = (item) =>
    item.status==='rejected' ? 'rejected' : !item.is_verified ? 'pending' : item.is_available ? 'available' : 'unavailable';

  const visibleItems = useMemo(
    () => filter === 'all' ? items : items.filter((item) => statusOf(item) === filter),
    [filter, items, interfaceLanguage]
  );

  const updateAvailability = async (item) => {
    if(actionBusy.current)return;
    actionBusy.current=true;
    setBusyId(item.id);
    try {
      const response=await propertyService.toggleAvailability(item.id,!item.is_available);
      if(!response?.success||typeof response.data?.is_available!=='boolean')throw new Error(response?.message||'Could not update availability');
      setItems((current) =>
        current.map((entry) =>
          entry.id === item.id ? { ...entry, is_available: response.data.is_available } : entry
        )
      );
      Toast.show({
        type: 'success',
        text1: response.data.is_available ? ui("Property is now available") : ui("Property marked unavailable"),
      });
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: ui("Could not update availability"),
        text2: getErrorMessage(error, ui("Please try again.")),
      });
    } finally {
      actionBusy.current=false;
      setBusyId(null);
    }
  };

  const confirmUnlist = (item) => {
    if(actionBusy.current)return;
    Alert.alert(
      ui("Unlist this property?"),
      ui("The property will no longer appear in public search results. It will remain in My Properties and be removed from tenants' saved lists."),
      [
        { text: ui("Cancel"), style: 'cancel' },
        {
          text: ui("Unlist"),
          style: 'destructive',
          onPress: async () => {
            if(actionBusy.current)return;
            actionBusy.current=true;
            setBusyId(item.id);
            try {
              const response=await propertyService.unlistProperty(item.id);
              if(!response?.success||response.data?.is_available!==false)throw new Error(response?.message||'Could not unlist property');
              setItems((current) => current.map(entry=>entry.id===item.id?{...entry,is_available:false}:entry));
              Toast.show({ type: 'success', text1: ui("Property unlisted") });
            } catch (error) {
              Toast.show({
                type: 'error',
                text1: ui("Could not unlist property"),
                text2: getErrorMessage(error, ui("Please try again.")),
              });
            } finally {
              actionBusy.current=false;
              setBusyId(null);
            }
          },
        },
      ]
    );
  };

  if (!['landlord', 'agent'].includes(user?.user_type)) {
    return (
      <SafeAreaView style={styles.center}>
        <Icon name="lock-closed-outline" size={32} color={colors.blue} />
        <AppText style={styles.emptyTitle}>{ui("Property management unavailable")}</AppText>
        <AppText style={styles.emptyText}>{ui("This area is for landlords and assigned agents.")}</AppText>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <View {...agentPropertiesTarget} style={styles.header}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={ui("Go back")} onPress={() => navigation.goBack()} style={styles.backButton}>
          <Icon name="arrow-back" size={22} color={colors.navy} />
        </TouchableOpacity>
        <View style={styles.headerCopy}>
          <AppText style={styles.eyebrow}>{ui("PORTFOLIO")}</AppText>
          <AppText accessibilityRole="header" style={styles.title}>{ui("My properties")}</AppText>
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={ui("Add Property")}
          onPress={() => navigation.navigate('AddProperty')}
          style={styles.addButton}>
          <Icon name="add" size={23} color={colors.accountNavy} />
        </TouchableOpacity>
      </View>

      <FlatList
        contentContainerStyle={[styles.list, !visibleItems.length && styles.emptyList]}
        data={visibleItems}
        keyExtractor={(item) => String(item.id)}
        ListHeaderComponent={
          <>
            {user?.user_type === 'landlord' ? (
              <ListingAssistancePanel properties={items} showPropertyPicker />
            ) : null}
            <View style={styles.summaryCard}>
              <View>
                <AppText style={styles.summaryLabel}>{ui("TOTAL PORTFOLIO")}</AppText>
                <AppText style={styles.summaryValue}>{items.length}{ui(" properties")}</AppText>
              </View>
              <View style={styles.summaryIcon}>
                <Icon name="business-outline" size={23} color={colors.gold} />
              </View>
            </View>
            <View style={styles.filterRow}>
              {['all', 'available', 'pending', 'unavailable', 'rejected'].map((value) => (
                <TouchableOpacity
                  key={value}
                  accessibilityRole="button"
                  accessibilityState={{ selected: filter === value }}
                  onPress={() => setFilter(value)}
                  style={[styles.filterChip, filter === value && styles.filterChipActive]}>
                  <AppText style={[styles.filterText, filter === value && styles.filterTextActive]}>
                    {ui(value.charAt(0).toUpperCase() + value.slice(1))}
                  </AppText>
                </TouchableOpacity>
              ))}
            </View>
          </>
        }
        ListEmptyComponent={
          loading ? (
            <View style={styles.center}>
              <ActivityIndicator color={colors.blue} size="large" />
            </View>
          ) : (
            <View style={styles.center}>
              <View style={styles.emptyIcon}>
                <Icon name="home-outline" size={31} color={colors.blue} />
              </View>
              <AppText style={styles.emptyTitle}>
                {filter === "all" ? ui('Build your property portfolio') : ui("No {value0} properties", {value0: (filter)})}
              </AppText>
              <AppText style={styles.emptyText}>
                {filter === "all"
                  ? ui('Add your first property and submit it for verification.')
                  : ui('Try another portfolio filter.')}
              </AppText>
              {filter === "all" ? (
                <TouchableOpacity
                  onPress={() => navigation.navigate('AddProperty')}
                  style={styles.emptyAction}>
                  <AppText style={styles.emptyActionText}>{ui("Add a property")}</AppText>
                  <Icon name="arrow-forward" size={17} color={colors.white} />
                </TouchableOpacity>
              ) : null}
            </View>
          )
        }
        refreshControl={
          <RefreshControl
            colors={[colors.blue]}
            onRefresh={() => loadProperties({ refresh: true })}
            refreshing={refreshing}
            tintColor={colors.blue}
          />
        }
        renderItem={({ item }) => {
          const status = statusOf(item);
          const cover =
            item.primary_photo ||
            item.photo_url ||
            item.photos?.[0]?.photo_url;
          const statusColor =
            status === 'available' ? colors.success : status === 'pending' ? '#B46B00' : status==='rejected'?colors.danger:colors.muted;
          const statusBg =
            status === 'available' ? '#EAF9F2' : status === 'pending' ? '#FFF6DD' : '#EEF1F5';
          return (
            <View style={styles.card}>
              <TouchableOpacity
                accessibilityRole="button"
                activeOpacity={0.84}
                onPress={() => navigation.navigate('PropertyDetail', { id: item.id })}>
                {cover ? (
                  <Image source={{ uri: cover }} style={styles.image} />
                ) : (
                  <BrandImagePlaceholder compact style={styles.image} />
                )}
                <View style={[styles.statusPill, { backgroundColor: statusBg }]}>
                  <AppText style={[styles.statusText, { color: statusColor }]}>{ui(status.charAt(0).toUpperCase() + status.slice(1))}</AppText>
                </View>
                {isFeatured(item) ? (
                  <View style={styles.featuredPill}>
                    <Icon name="star" size={12} color={colors.white} />
                    <AppText style={styles.featuredText}>{ui("Featured")}</AppText>
                  </View>
                ) : null}
                <View style={styles.cardBody}>
                  <AppText style={styles.cardTitle}>{item.title || ui('Rental property')}</AppText>
                  <AppText style={styles.cardMeta}>
                    {[item.area, item.city, item.state_name].filter(Boolean).join(', ') ||
                      ui("Location unavailable")}
                  </AppText>
                  <AppText style={styles.price}>₦{Number(item.rent_amount || 0).toLocaleString()}</AppText>
                  {(item.tour_status || item.video_url) && <AppText accessibilityLiveRegion="polite" style={styles.cardMeta}>{ui(item.tour_status === 'failed' ? 'Property video needs attention' : ['pending', 'processing'].includes(item.tour_status) ? 'Property video is being prepared' : item.video_url ? 'Property video ready' : 'Property video is being prepared')}</AppText>}
                </View>
              </TouchableOpacity>
              {status === 'rejected' ? (
                <View style={styles.rejectionCard}>
                  <View style={styles.rejectionCopy}>
                    <AppText style={styles.rejectionTitle}>{ui("Why it was not approved")}</AppText>
                    <AppText style={styles.rejectionText}>
                      {item.rejection_reason || ui("Open the property and fix the details that need attention.")}
                    </AppText>
                  </View>
                  <TouchableOpacity accessibilityRole="button" onPress={() => setEditingProperty(item)} style={styles.rejectionAction}>
                    <AppText style={styles.rejectionActionText}>{ui("Fix and resubmit")}</AppText>
                    <Icon name="arrow-forward" size={16} color={colors.white} />
                  </TouchableOpacity>
                </View>
              ) : null}
              {user?.user_type === 'landlord' ? (
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => setFeatureProperty(item)}
                  style={[styles.featureAction, isFeatured(item) && styles.featureActionActive]}>
                  <Icon name="star-outline" size={18} color={colors.gold} />
                  <AppText style={styles.featureActionText}>
                    {isFeatured(item)
                      ? ui("Extend featured placement")
                      : ui("Feature for ₦{value0}", { value0: Number(featuredPlan?.price || 10000).toLocaleString() })}
                  </AppText>
                  <Icon name="chevron-forward" size={17} color={colors.gold} />
                </TouchableOpacity>
              ) : null}
              {status !== 'rejected' ? (
                <TouchableOpacity accessibilityRole="button" onPress={() => setEditingProperty(item)} style={{padding:14,alignItems:'center',borderTopWidth:1,borderTopColor:colors.border}}><AppText style={styles.actionText}>{ui("Update property details")}</AppText>{item.update_request_status && <AppText>{ui(item.update_request_status)}</AppText>}</TouchableOpacity>
              ) : null}
              <View style={styles.actions}>
                <TouchableOpacity
                  accessibilityRole="button"
                  disabled={busyId !== null || !item.is_verified}
                  onPress={() => updateAvailability(item)}
                  style={styles.action}>
                  <Icon name={item.is_available ? 'pause-circle-outline' : 'play-circle-outline'} size={18} color={colors.blue} />
                  <AppText style={styles.actionText}>{item.is_available ? ui('Pause') : ui('Activate')}</AppText>
                </TouchableOpacity>
                <TouchableOpacity accessibilityRole="button" disabled={busyId!==null} onPress={() => setDamagePropertyId(item.id)} style={styles.action}>
                  <Icon name="construct-outline" size={18} color={colors.blue} />
                  <AppText style={styles.actionText}>{ui("Property Maintenance Assessment")}</AppText>
                </TouchableOpacity>
                <TouchableOpacity accessibilityRole="button" disabled={busyId!==null} onPress={() => confirmUnlist(item)} style={styles.action}>
                  <Icon name="eye-off-outline" size={18} color={colors.danger} />
                  <AppText style={styles.dangerText}>{ui("Unlist")}</AppText>
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
        showsVerticalScrollIndicator={false}
      />

      {editingProperty && <PropertyUpdateModal property={editingProperty} onClose={() => {setEditingProperty(null);loadProperties({refresh:true});}} />}
      <FeaturePropertyModal
        visible={Boolean(featureProperty)}
        property={featureProperty}
        plan={featuredPlan}
        onClose={() => setFeatureProperty(null)}
        onBankTransfer={setListingTransfer}
        onUpdated={() => loadProperties({ refresh: true })}
      />
      <BankTransferCheckout
        visible={Boolean(listingTransfer)}
        mode="listing"
        amount={listingTransfer?.amount}
        reference={listingTransfer?.reference}
        accounts={listingTransfer?.accounts}
        onClose={() => setListingTransfer(null)}
        onSubmitted={() => {
          setListingTransfer(null);
          loadProperties({ refresh: true });
        }}
      />
      <DamageReportCapture
        onClose={() => setDamagePropertyId(null)}
        onSaved={() => loadProperties({ refresh: true })}
        propertyId={damagePropertyId}
        visible={Boolean(damagePropertyId)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { backgroundColor: colors.surface, flex: 1 },
  header: {
    alignItems: 'center',
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  backButton: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 21,
    borderWidth: 1,
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  headerCopy: { alignItems: 'center', flex: 1 },
  eyebrow: { color: colors.blue, fontFamily: typography.bold, fontSize: typeScale.xs, lineHeight: 18, letterSpacing: 0.8 },
  title: { color: colors.ink, fontFamily: typography.semibold, fontSize: typeScale.lg, lineHeight: 28, marginTop: 2 },
  addButton: {
    alignItems: 'center',
    backgroundColor: colors.accountGold,
    borderRadius: 21,
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  list: { padding: 16, paddingBottom: 28 },
  emptyList: { flexGrow: 1 },
  summaryCard: {
    alignItems: 'center',
    backgroundColor: colors.accountNavy,
    borderTopColor: colors.accountGold,
    borderTopWidth: 3,
    borderRadius: radius.lg,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 13,
    padding: 19,
  },
  summaryLabel: { color: '#9BC3F4', fontFamily: typography.bold, fontSize: typeScale.xs, lineHeight: 18, letterSpacing: 0.8 },
  summaryValue: { color: colors.white, fontFamily: typography.bold, fontSize: typeScale.xl, lineHeight: 32, marginTop: 4 },
  summaryIcon: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,201,40,0.14)',
    borderRadius: 21,
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  filterRow: { flexDirection: 'row', flexWrap:'wrap', gap: 7, marginBottom: 14 },
  filterChip: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: radius.pill,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 9,
    paddingVertical: 7,
  },
  filterChipActive: { backgroundColor: colors.blue, borderColor: colors.blue },
  filterText: { color: colors.text, fontFamily: typography.medium, fontSize: typeScale.xs, lineHeight: 18 },
  filterTextActive: { color: colors.white, fontFamily: typography.semibold },
  card: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    marginBottom: 13,
    overflow: 'hidden',
  },
  image: { height: 170, width: '100%' },
  statusPill: {
    borderRadius: radius.pill,
    left: 12,
    paddingHorizontal: 9,
    paddingVertical: 5,
    position: 'absolute',
    top: 12,
  },
  statusText: { fontFamily: typography.bold, fontSize: typeScale.xs, lineHeight: 18, textTransform: 'uppercase' },
  featuredPill: {
    alignItems: 'center',
    backgroundColor: '#B45309',
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    position: 'absolute',
    right: 12,
    top: 12,
  },
  featuredText: { color: colors.white, fontFamily: typography.bold, fontSize: typeScale.xs, lineHeight: 18, textTransform: 'uppercase' },
  featureAction: {
    alignItems: 'center',
    backgroundColor: '#FFFAEB',
    borderTopColor: colors.border,
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  featureActionActive: { backgroundColor: '#FFF3C4' },
  featureActionText: { color: '#92400E', flex: 1, fontFamily: typography.semibold, fontSize: typeScale.xs, lineHeight: 18, textAlign: 'center' },
  rejectionCard: { backgroundColor: '#FFF5F5', borderTopColor: '#FECACA', borderTopWidth: 1, padding: 14 },
  rejectionCopy: { marginBottom: 11 },
  rejectionTitle: { color: colors.danger, fontFamily: typography.bold, fontSize: typeScale.xs, lineHeight: 18, textTransform: 'uppercase' },
  rejectionText: { color: '#7F1D1D', fontFamily: typography.regular, fontSize: typeScale.sm, lineHeight: 20, marginTop: 4 },
  rejectionAction: { alignItems: 'center', alignSelf: 'flex-start', backgroundColor: colors.danger, borderRadius: radius.pill, flexDirection: 'row', gap: 6, paddingHorizontal: 14, paddingVertical: 10 },
  rejectionActionText: { color: colors.white, fontFamily: typography.semibold, fontSize: typeScale.xs, lineHeight: 18 },
  cardBody: { padding: 14 },
  cardTitle: { color: colors.ink, fontFamily: typography.bold, fontSize: typeScale.base, lineHeight: 24 },
  cardMeta: { color: colors.muted, fontFamily: typography.regular, fontSize: typeScale.xs, lineHeight: 18, marginTop: 4 },
  price: { color: colors.blue, fontFamily: typography.bold, fontSize: typeScale.md, lineHeight: 26, marginTop: 8 },
  actions: { borderTopColor: colors.border, borderTopWidth: 1, flexDirection: 'row' },
  action: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'column',
    gap: 5,
    justifyContent: 'center',
    minHeight: 72,
    paddingHorizontal: 5,
    paddingVertical: 9,
  },
  actionText: { color: colors.blue, fontFamily: typography.semibold, fontSize: typeScale.xs, lineHeight: 18,textAlign:'center',maxWidth:'100%' },
  dangerText: { color: colors.danger, fontFamily: typography.semibold, fontSize: typeScale.xs, lineHeight: 18,textAlign:'center' },
  center: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    flex: 1,
    justifyContent: 'center',
    minHeight: 380,
    paddingHorizontal: 28,
  },
  emptyIcon: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBlue,
    borderRadius: 34,
    height: 68,
    justifyContent: 'center',
    width: 68,
  },
  emptyTitle: { color: colors.ink, fontFamily: typography.semibold, fontSize: typeScale.lg, lineHeight: 28, marginTop: 17, textAlign: 'center' },
  emptyText: { color: colors.muted, fontFamily: typography.regular, fontSize: typeScale.xs, lineHeight: 18, marginTop: 7, textAlign: 'center' },
  emptyAction: {
    alignItems: 'center',
    backgroundColor: colors.blue,
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: 8,
    marginTop: 18,
    paddingHorizontal: 17,
    paddingVertical: 12,
  },
  emptyActionText: { color: colors.white, fontFamily: typography.semibold, fontSize: typeScale.xs, lineHeight: 18 },
});

export default MyPropertiesScreen;
