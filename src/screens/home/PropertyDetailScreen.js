import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import React, {
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react';
import {ActivityIndicator,
  Image,
  Linking,
  ScrollView,
  Share,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import BrandImagePlaceholder from '../../components/common/BrandImagePlaceholder';
import Button from '../../components/common/Button';
import DamageReportCapture from '../../components/properties/DamageReportCapture';
import PropertyVideoPlayer from '../../components/properties/PropertyVideoPlayer';
import { AuthContext } from '../../context/AuthContext';
import { useRealtime } from '../../context/RealtimeContext';
import { applicationService } from '../../services/applicationService';
import { messageService } from '../../services/messageService';
import { paymentService } from '../../services/paymentService';
import { recoverPayment, savePendingPayment } from '../../services/paymentRecoveryService';
import { propertyService } from '../../services/propertyService';
import useNativePaystackCheckout from '../../hooks/useNativePaystackCheckout';
import { hasPaystackCheckout } from '../../services/nativePaymentService';
import { colors, radius, shadows, typography, typeScale } from '../../theme';
import { getErrorMessage } from '../../utils/http';

import AppText from '../../components/common/AppText';
import { getParkingSummary } from '../../utils/propertyParking';
import { summariseStructuredFeatures } from '../../data/propertyFeatureSchema';
const formatCurrency = (value) => `₦${Number(value || 0).toLocaleString()}`;

const prettyLabel = (value = '') =>
  String(value)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const conditionTypeLabel = (value) =>
  value === 'water_damage' ? 'Water' : prettyLabel(value || 'Condition');

const PropertyDetailScreen = ({ route, navigation }) => {
  const interfaceLanguage = useInterfaceLanguage();
  const propertyId = route?.params?.id;
  const { width } = useWindowDimensions();
  const galleryHeight = Math.min(360, Math.max(226, Math.round(width * 0.72)));
  const { user, isAuthenticated } = useContext(AuthContext);
  const { connected, inviteCall } = useRealtime();
  const [property, setProperty] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [applying, setApplying] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [imageIndex, setImageIndex] = useState(0);
  const [latestDamageReport, setLatestDamageReport] = useState(null);
  const [showDamageCapture, setShowDamageCapture] = useState(false);
  const [requestingTour, setRequestingTour] = useState(false);
  const { openNativeCheckout, NativePaystackCheckoutModal } = useNativePaystackCheckout();

  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation, interfaceLanguage]);

  const canManageDamage = Boolean(
    isAuthenticated && propertyId && ['landlord', 'agent'].includes(user?.user_type)
  );
  const canViewFull = Boolean(
    isAuthenticated &&
      user?.user_type === 'tenant' &&
      (user?.subscription_active || property?.details_unlocked)
  );

  const loadProperty = async () => {
    setLoading(true);
    try {
      const response = canViewFull
        ? await propertyService.getFullPropertyDetails(propertyId)
        : await propertyService.getPropertyById(propertyId);
      const nextProperty = response?.data || null;
      setProperty(nextProperty);
      setSaved(Boolean(nextProperty?.is_saved || nextProperty?.saved));

      try {
        const damageResponse =
          await propertyService.getLatestPublishedDamageReport(propertyId);
        setLatestDamageReport(damageResponse?.success ? damageResponse.data || null : null);
      } catch (damageError) {
        setLatestDamageReport(null);
      }
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: ui("Could not load this home"),
        text2: getErrorMessage(error, ui("Please try again.")),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (propertyId) loadProperty();
  }, [propertyId, canViewFull]);

  const images = useMemo(() => {
    const candidates = [
      property?.primary_photo,
      property?.photo_url,
      ...(property?.photos || []).map((photo) =>
        typeof photo === 'string' ? photo : photo?.photo_url || photo?.url
      ),
    ].filter(Boolean);
    return [...new Set(candidates)];
  }, [property, interfaceLanguage]);

  const amenities = useMemo(() => {
    if (Array.isArray(property?.amenities)) return property.amenities;
    if (typeof property?.amenities === 'string') {
      try {
        const parsed = JSON.parse(property.amenities);
        if (Array.isArray(parsed)) return parsed;
      } catch (error) {
        return property.amenities.split(',').map((item) => item.trim()).filter(Boolean);
      }
    }
    return [];
  }, [property?.amenities, interfaceLanguage]);
  const featureSummary = useMemo(() => {
    let value = property?.structured_features || {};
    if (typeof value === 'string') { try { value = JSON.parse(value); } catch { value = {}; } }
    return summariseStructuredFeatures(value || {});
  }, [property?.structured_features, interfaceLanguage]);

  const handleSave = async () => {
    if (!isAuthenticated) {
      navigation.navigate('Login');
      return;
    }

    setSaving(true);
    try {
      if (saved) {
        await propertyService.unsaveProperty(propertyId);
      } else {
        await propertyService.saveProperty(propertyId);
      }
      setSaved((current) => !current);
      Toast.show({
        type: 'success',
        text1: saved ? ui("Removed from saved homes") : ui("Home saved"),
        text2: saved ? undefined : ui("You can revisit it from My Hub."),
      });
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: ui("Could not update saved homes"),
        text2: getErrorMessage(error, ui("Please try again.")),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleApply = async () => {
    setApplying(true);
    try {
      await applicationService.submitApplication({
        property_id: propertyId,
        message: ui("Application submitted from mobile app"),
      });
      Toast.show({
        type: 'success',
        text1: ui("Application submitted"),
        text2: ui("You can track its progress from Applications."),
      });
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: ui("Application failed"),
        text2: getErrorMessage(error, 'Could not submit your application'),
      });
    } finally {
      setApplying(false);
    }
  };

  const handleUnlock = async () => {
    if (!isAuthenticated) {
      navigation.navigate('Login');
      return;
    }

    setUnlocking(true);
    try {
      const response = await paymentService.initializePropertyUnlock(propertyId);
      const reference = response?.data?.reference;
      if (reference) {
        await savePendingPayment({
          flow: 'unlock',
          reference,
          propertyId,
        });
      }

      if (hasPaystackCheckout(response?.data)) {
        openNativeCheckout({
          transaction: response.data,
          title: ui("Unlock property"),
          subtitle: ui("Pay securely to view the complete property details."),
          amountLabel: response?.data?.amount ? ui("₦{value0}", {value0: (Number(response.data.amount).toLocaleString())}) : '',
          onSuccess: (paymentResponse) =>
            completeUnlockPayment(paymentResponse?.reference || reference),
          onBrowserFallback: () => {
            Toast.show({
              type: 'info',
              text1: ui("Paystack checkout opened"),
              text2: ui("Complete payment securely, then return and refresh the property."),
            });
          },
        });
      } else if (reference) {
        await completeUnlockPayment(reference);
      }
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: ui("Unlock failed"),
        text2: getErrorMessage(error, 'Could not start unlock payment'),
      });
    } finally {
      setUnlocking(false);
    }
  };

  const completeUnlockPayment = async (reference) => {
    if (!reference) return;

    try {
      const response = await recoverPayment({
        reference,
        fallbackFlow: 'unlock',
      });
      if (response?.success) {
        Toast.show({ type: 'success', text1: ui("Property unlocked") });
        await loadProperty();
      } else {
        Toast.show({
          type: 'error',
          text1: ui("Verification failed"),
          text2: response?.message || ui("Could not verify property unlock."),
        });
      }
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: ui("Verification failed"),
        text2: getErrorMessage(error, ui("Could not verify property unlock.")),
      });
    }
  };

  const shareProperty = async () => {
    const link = `https://rentalhub.com.ng/properties/${propertyId}?share=video`;
    await Share.share({
      message: ui("{value0} on Amana RentalHub NG\n{value1}", {value0: ui("View this verified home"), value1: (link)}),
      title: ui("Amana RentalHub property"),
      url: link,
    });
  };

  const requestVirtualTour = async () => {
    if (!isAuthenticated) {
      navigation.navigate('Login');
      return;
    }

    const receiverId = property?.landlord_id || property?.user_id;
    if (!receiverId) {
      Toast.show({
        type: 'error',
        text1: ui("Tour unavailable"),
        text2: ui("This property does not expose a verified tour contact yet."),
      });
      return;
    }

    setRequestingTour(true);
    try {
      if (connected) {
        await inviteCall({
          receiverId,
          callType: 'virtual_tour',
          propertyId,
          propertyTitle: property?.title || ui("Amana RentalHub property"),
        });
        Toast.show({
          type: 'success',
          text1: ui("Virtual tour request sent"),
          text2: ui("Waiting for the landlord or agent to accept."),
        });
      } else {
        await messageService.sendMessage({
          receiver_id: receiverId,
          property_id: propertyId,
          subject: 'Virtual property tour request',
          message_text: `I would like to request a virtual tour for ${property?.title || 'this property'}.`,
        });
        Toast.show({
          type: 'info',
          text1: ui("Tour request saved as message"),
          text2: ui("Realtime is offline, so the request was sent to messages."),
        });
      }
    } catch (error) {
      try {
        await messageService.sendMessage({
          receiver_id: receiverId,
          property_id: propertyId,
          subject: 'Virtual property tour request',
          message_text: `I would like to request a virtual tour for ${property?.title || 'this property'}.`,
        });
        Toast.show({
          type: 'info',
          text1: ui("Tour request sent as message"),
          text2: ui("The live request could not connect, but the contact has your message."),
        });
      } catch (messageError) {
        Toast.show({
          type: 'error',
          text1: ui("Tour request failed"),
          text2: getErrorMessage(messageError, getErrorMessage(error, 'Could not request a virtual tour')),
        });
      }
    } finally {
      setRequestingTour(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator color={colors.blue} size="large" />
        <AppText style={styles.loadingText}>{ui("Preparing property details…")}</AppText>
      </SafeAreaView>
    );
  }

  if (!property) {
    return (
      <SafeAreaView style={styles.center}>
        <View style={styles.notFoundIcon}>
          <Icon name="home-outline" size={32} color={colors.blue} />
        </View>
        <AppText style={styles.notFoundTitle}>{ui("This property is unavailable")}</AppText>
        <AppText style={styles.empty}>{ui("It may have been rented or removed.")}</AppText>
        <Button title={ui("Return to properties")} onPress={() => navigation.goBack()} style={styles.returnButton} />
      </SafeAreaView>
    );
  }

  const location =
    [property.area, property.city, property.state_name].filter(Boolean).join(', ') ||
    'Location available after verification';
  const frequency =
    property.payment_frequency === 'yearly'
      ? 'year'
      : property.payment_frequency === 'quarterly'
        ? 'quarter'
        : 'month';
  const galleryImages = images.length ? images : [null];

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.surface} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        <View style={[styles.gallery, { height: galleryHeight }]}>
          <ScrollView
            horizontal
            onMomentumScrollEnd={(event) =>
              setImageIndex(Math.round(event.nativeEvent.contentOffset.x / width))
            }
            pagingEnabled
            showsHorizontalScrollIndicator={false}>
            {galleryImages.map((uri, index) => (
              uri ? (
                <Image
                  key={`${uri}-${index}`}
                  resizeMode="cover"
                  source={{ uri }}
                  style={{ width, height: galleryHeight }}
                />
              ) : (
                <BrandImagePlaceholder
                  key={`fallback-${index}`}
                  style={{ width, height: galleryHeight }}
                  title={ui("Property media pending")}
                />
              )
            ))}
          </ScrollView>
          <View style={styles.galleryTop}>
            <TouchableOpacity
              accessibilityLabel={ui("Go back")}
              onPress={() => navigation.goBack()}
              style={styles.floatingButton}>
              <Icon name="arrow-back" size={21} color={colors.navy} />
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityLabel={ui("Share property")}
              onPress={shareProperty}
              style={styles.floatingButton}>
              <Icon name="share-outline" size={21} color={colors.navy} />
            </TouchableOpacity>
          </View>
          <View style={styles.photoCount}>
            <Icon name="images-outline" size={14} color={colors.white} />
            <AppText style={styles.photoCountText}>{imageIndex + 1} / {galleryImages.length}</AppText>
          </View>
          {property.featured ? (
            <View style={styles.featuredBadge}>
              <Icon name="sparkles" size={13} color={colors.navy} />
              <AppText style={styles.featuredText}>{ui("Featured")}</AppText>
            </View>
          ) : null}
        </View>

        <View style={styles.content}>
          <View style={styles.headingRow}>
            <View style={styles.headingCopy}>
              <AppText accessibilityRole="header" style={styles.title}>{property.title || ui('Verified rental home')}</AppText>
              <View style={styles.locationRow}>
                <Icon name="location-outline" size={16} color={colors.muted} />
                <AppText style={styles.location}>{location}</AppText>
              </View>
            </View>
            <TouchableOpacity
              accessibilityLabel={saved ? 'Remove saved property' : ui("Save property")}
              disabled={saving}
              onPress={handleSave}
              style={[styles.saveButton, saved && styles.saveButtonActive]}>
              {saving ? (
                <ActivityIndicator color={colors.blue} size="small" />
              ) : (
                <Icon
                  name={saved ? 'heart' : 'heart-outline'}
                  size={22}
                  color={saved ? '#F04438' : colors.navy}
                />
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.priceRow}>
            <AppText style={styles.price}>{formatCurrency(property.rent_amount)}</AppText>
            <AppText style={styles.frequency}> / {frequency}</AppText>
          </View>

          {(!isAuthenticated || user?.user_type === "tenant") ? (
            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.calcCta}
              onPress={() =>
                navigation.navigate('RentCalculator', {
                  rent_amount: String(property.rent_amount || ''),
                  payment_frequency: property.payment_frequency === 'yearly' ? 'yearly' : 'monthly',
                  upfront_months: property.payment_frequency === 'quarterly' ? '3' : '',
                })
              }
            >
              <Icon name="calculator-outline" size={16} color={colors.blue} />
              <AppText style={styles.calcCtaText}>{ui("What's this per month & move-in?")}</AppText>
            </TouchableOpacity>
          ) : null}

          <View style={styles.factGrid}>
            <View style={styles.fact}>
              <View style={styles.factIcon}>
                <Icon name="bed-outline" size={20} color={colors.blue} />
              </View>
              <AppText style={styles.factValue}>{Number(property.bedrooms || 0)}</AppText>
              <AppText style={styles.factLabel}>{ui("Bedrooms")}</AppText>
            </View>
            <View style={styles.factDivider} />
            <View style={styles.fact}>
              <View style={styles.factIcon}>
                <Icon name="water-outline" size={20} color={colors.blue} />
              </View>
              <AppText style={styles.factValue}>{Number(property.bathrooms || 0)}</AppText>
              <AppText style={styles.factLabel}>{ui("Bathrooms")}</AppText>
            </View>
            <View style={styles.factDivider} />
            <View style={styles.fact}>
              <View style={styles.factIcon}>
                <Icon name="car-outline" size={20} color={colors.blue} />
              </View>
              <AppText style={styles.factValue}>{getParkingSummary(property).label}</AppText>
              <AppText style={styles.factLabel}>{ui("Parking")}</AppText>
            </View>
            <View style={styles.factDivider} />
            <View style={styles.fact}>
              <View style={styles.factIcon}>
                <Icon name="home-outline" size={20} color={colors.blue} />
              </View>
              <AppText style={styles.factValue} numberOfLines={1}>
                {prettyLabel(property.property_type || 'Home')}
              </AppText>
              <AppText style={styles.factLabel}>{ui("Property")}</AppText>
            </View>
          </View>

          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => Linking.openURL('https://rentalhub.com.ng/api/properties/' + propertyId + '/share')
              .catch(() => Toast.show({ type: 'error', text1: ui('Could not open property preview') }))}
            style={styles.previewLink}>
            <AppText style={styles.previewLinkText}>{ui('Watch or download public property preview')}</AppText>
          </TouchableOpacity>
          {property.video_url ? (
            <View style={styles.videoWrap}>
              <PropertyVideoPlayer uri={property.video_url} />
            </View>
          ) : null}

          <View style={styles.section}>
            <AppText style={styles.sectionTitle}>{ui("About this home")}</AppText>
            <AppText style={styles.description}>
              {property.description || ui('The property owner has not added a description yet.')}
            </AppText>
          </View>

          {featureSummary.answeredCount > 0 && <View style={styles.section}>
            <AppText style={styles.sectionTitle}>{ui("Amenities")}</AppText>
            {featureSummary.available.map(feature => <View key={feature.key} style={{marginBottom:12}}><AppText style={styles.amenityText}>{ui(feature.label)} · {ui("Available")}</AppText>{feature.details.map(detail => <AppText key={detail.key} style={styles.description}>{ui(detail.label)}: {ui(String(detail.value))}</AppText>)}{!!feature.description && <AppText style={styles.description}>{feature.description}</AppText>}</View>)}
            {featureSummary.unavailable.map(feature => <AppText key={feature.key} style={styles.description}>{ui(feature.label)} · {ui("Not available")}</AppText>)}
          </View>}
          {amenities.length ? (
            <View style={styles.section}>
              <AppText style={styles.sectionTitle}>{ui("Amenities")}</AppText>
              <View style={styles.amenities}>
                {amenities.slice(0, 10).map((amenity, index) => (
                  <View key={`${amenity}-${index}`} style={styles.amenity}>
                    <Icon name="checkmark-circle" size={17} color={colors.success} />
                    <AppText style={styles.amenityText}>
                      {prettyLabel(typeof amenity === 'string' ? amenity : amenity?.name)}
                    </AppText>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {canViewFull && latestDamageReport ? (
            <View style={styles.conditionCard}>
              <View style={styles.cardHeading}>
                <View style={styles.conditionIcon}>
                  <Icon name="document-text-outline" size={20} color="#A15C00" />
                </View>
                <View>
                  <AppText style={styles.cardEyebrow}>{ui("VERIFIED RECORD")}</AppText>
                  <AppText style={styles.cardTitle}>{ui("Property condition report")}</AppText>
                </View>
              </View>
              <AppText style={styles.conditionMeta}>
                {conditionTypeLabel(latestDamageReport.damage_type)} ·{' '}
                {prettyLabel(latestDamageReport.severity || 'Severity unavailable')}
              </AppText>
              {latestDamageReport.room_location ? (
                <AppText style={styles.conditionMeta}>{ui("Location:")}{latestDamageReport.room_location}
                </AppText>
              ) : null}
              {latestDamageReport.description ? (
                <AppText style={styles.conditionText}>{latestDamageReport.description}</AppText>
              ) : null}
              {latestDamageReport.ai_analysis?.repair_recommendation ? (
                <AppText style={styles.recommendation}>{ui("Recommendation:")}{latestDamageReport.ai_analysis.repair_recommendation}
                </AppText>
              ) : null}
            </View>
          ) : null}

          {canViewFull && property.landlord_name ? (
            <View style={styles.contactCard}>
              <View style={styles.cardHeading}>
                <View style={styles.contactAvatar}>
                  <Icon name="person" size={21} color={colors.white} />
                </View>
                <View style={styles.contactCopy}>
                  <AppText style={styles.cardEyebrow}>{ui("Property enquiries")}</AppText>
                  <AppText style={styles.cardTitle}>{property.landlord_name}</AppText>
                </View>
                <Icon name="shield-checkmark" size={22} color={colors.success} />
              </View>
              <View style={styles.contactActions}>
                <TouchableOpacity
                  accessibilityLabel={ui("Request virtual property tour")}
                  accessibilityRole="button"
                  disabled={requestingTour}
                  onPress={requestVirtualTour}
                  style={[styles.contactAction, styles.virtualTourAction]}>
                  {requestingTour ? (
                    <ActivityIndicator color={colors.blue} size="small" />
                  ) : (
                    <Icon name="videocam-outline" size={18} color={colors.blue} />
                  )}
                  <AppText style={styles.contactActionText}>{ui("Virtual tour")}</AppText>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={styles.lockedCard}>
              <View style={styles.lockIcon}>
                <Icon name="lock-closed" size={20} color={colors.gold} />
              </View>
              <AppText style={styles.lockedTitle}>{ui("Unlock complete property details")}</AppText>
              <AppText style={styles.lockedText}>{ui("Access the verified contact, precise location and complete property information.")}</AppText>
              <Button
                loading={unlocking}
                onPress={handleUnlock}
                title={isAuthenticated ? ui("Unlock full details") : 'Sign in to continue'}
                style={styles.unlockButton}
              />
            </View>
          )}

          {canManageDamage ? (
            <Button
              onPress={() => setShowDamageCapture(true)}
              style={styles.damageButton}
              title={ui("Report property condition")}
              variant="outline"
            />
          ) : null}

          <View style={styles.safetyRow}>
            <Icon name="shield-checkmark-outline" size={18} color={colors.success} />
            <AppText style={styles.safetyText}>{ui("Never make payments outside Amana RentalHub’s verified payment process.")}</AppText>
          </View>
        </View>
      </ScrollView>

      {(!isAuthenticated || user?.user_type === "tenant") ? (
        <View style={styles.bottomBar}>
          <TouchableOpacity
            disabled={saving}
            onPress={handleSave}
            style={styles.bottomSave}>
            <Icon
              name={saved ? 'heart' : 'heart-outline'}
              size={22}
              color={saved ? '#F04438' : colors.navy}
            />
          </TouchableOpacity>
          <Button
            loading={applying}
            onPress={isAuthenticated ? handleApply : () => navigation.navigate('Login')}
            style={styles.primaryAction}
            title={isAuthenticated ? 'Apply for this home' : 'Sign in to apply'}
          />
        </View>
      ) : null}

      <DamageReportCapture
        onClose={() => setShowDamageCapture(false)}
        onSaved={loadProperty}
        propertyId={propertyId}
        visible={showDamageCapture}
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
  center: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    flex: 1,
    justifyContent: 'center',
    padding: 28,
  },
  loadingText: {
    color: colors.muted,
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 12,
  },
  notFoundIcon: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBlue,
    borderRadius: 34,
    height: 68,
    justifyContent: 'center',
    width: 68,
  },
  notFoundTitle: {
    color: colors.ink,
    fontFamily: typography.semibold,
    fontSize: typeScale.lg,
    lineHeight: 28,
    marginTop: 18,
  },
  empty: {
    color: colors.muted,
    fontFamily: typography.regular,
    fontSize: typeScale.sm,
    lineHeight: 20,
    marginTop: 7,
  },
  returnButton: {
    marginTop: 22,
    minWidth: 210,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  gallery: {
    backgroundColor: '#08172C',
    position: 'relative',
  },
  galleryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    left: 16,
    position: 'absolute',
    right: 16,
    top: 15,
  },
  floatingButton: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderRadius: 22,
    height: 44,
    justifyContent: 'center',
    width: 44,
    ...shadows.soft,
  },
  photoCount: {
    alignItems: 'center',
    backgroundColor: 'rgba(7,26,61,0.72)',
    borderRadius: radius.pill,
    bottom: 15,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    position: 'absolute',
    right: 15,
  },
  photoCountText: {
    color: colors.white,
    fontFamily: typography.semibold,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  featuredBadge: {
    alignItems: 'center',
    backgroundColor: colors.gold,
    borderRadius: radius.pill,
    bottom: 15,
    flexDirection: 'row',
    gap: 5,
    left: 15,
    paddingHorizontal: 11,
    paddingVertical: 7,
    position: 'absolute',
  },
  featuredText: {
    color: colors.navy,
    fontFamily: typography.bold,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  content: {
    backgroundColor: colors.surface,
    padding: 20,
  },
  videoWrap: {
    borderRadius: radius.lg,
    marginBottom: 16,
    overflow: 'hidden',
  },
  previewLink: {
    alignSelf: 'flex-start',
    justifyContent: 'center',
    minHeight: 44,
    marginBottom: 8,
  },
  previewLinkText: {
    color: colors.blue,
    fontFamily: typography.semibold,
    textDecorationLine: 'underline',
  },
  headingRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
  },
  headingCopy: {
    flex: 1,
    paddingRight: 12,
  },
  title: {
    color: colors.ink,
    fontFamily: typography.bold,
    fontSize: typeScale.xxl,
    letterSpacing: -0.3,
    lineHeight: 35,
  },
  locationRow: {
    alignItems: 'center',
    flexDirection: 'row',
    marginTop: 8,
  },
  location: {
    color: colors.muted,
    flex: 1,
    fontFamily: typography.regular,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginLeft: 5,
  },
  saveButton: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 22,
    borderWidth: 1,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  saveButtonActive: {
    backgroundColor: '#FFF1F0',
    borderColor: '#FFD2CE',
  },
  priceRow: {
    alignItems: 'baseline',
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 18,
  },
  price: {
    color: colors.blue,
    fontFamily: typography.bold,
    fontSize: typeScale.hero,
    lineHeight: 40,
    letterSpacing: -0.5,
  },
  frequency: {
    color: colors.muted,
    fontFamily: typography.regular,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  factGrid: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    marginTop: 22,
    paddingVertical: 16,
  },
  fact: {
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 4,
  },
  factIcon: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBlue,
    borderRadius: 18,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  factValue: {
    color: colors.ink,
    fontFamily: typography.bold,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 7,
    maxWidth: '95%',
  },
  factLabel: {
    color: colors.muted,
    fontFamily: typography.regular,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 2,
  },
  factDivider: {
    backgroundColor: colors.border,
    height: 48,
    width: 1,
  },
  section: {
    marginTop: 26,
  },
  sectionTitle: {
    color: colors.ink,
    fontFamily: typography.semibold,
    fontSize: typeScale.lg,
    lineHeight: 28,
    letterSpacing: -0.5,
    marginBottom: 10,
  },
  description: {
    color: colors.text,
    fontFamily: typography.regular,
    fontSize: typeScale.reading,
    lineHeight: 22,
  },
  amenities: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
  },
  amenity: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  amenityText: {
    color: colors.text,
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  conditionCard: {
    backgroundColor: '#FFF9E9',
    borderColor: '#F7DF9A',
    borderRadius: radius.md,
    borderWidth: 1,
    marginTop: 25,
    padding: 17,
  },
  cardHeading: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  conditionIcon: {
    alignItems: 'center',
    backgroundColor: '#FFEAB3',
    borderRadius: 19,
    height: 38,
    justifyContent: 'center',
    marginRight: 11,
    width: 38,
  },
  cardEyebrow: {
    color: colors.blue,
    fontFamily: typography.bold,
    fontSize: typeScale.xs,
    lineHeight: 18,
    letterSpacing: 0.8,
  },
  cardTitle: {
    color: colors.ink,
    fontFamily: typography.bold,
    fontSize: typeScale.base,
    lineHeight: 24,
    marginTop: 2,
  },
  conditionMeta: {
    color: '#855400',
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 9,
  },
  conditionText: {
    color: '#6B4A14',
    fontFamily: typography.regular,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 9,
  },
  recommendation: {
    color: colors.navySoft,
    fontFamily: typography.semibold,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 10,
  },
  contactCard: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    marginTop: 25,
    padding: 17,
  },
  contactAvatar: {
    alignItems: 'center',
    backgroundColor: colors.blue,
    borderRadius: 21,
    height: 42,
    justifyContent: 'center',
    marginRight: 11,
    width: 42,
  },
  contactCopy: {
    flex: 1,
  },
  contactActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 15,
  },
  contactAction: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBlue,
    borderRadius: radius.sm,
    flex: 1,
    flexDirection: 'row',
    gap: 7,
    justifyContent: 'center',
    minHeight: 44,
    minWidth: '30%',
    paddingHorizontal: 8,
  },
  virtualTourAction: {
    backgroundColor: '#EAF3FF',
  },
  contactActionText: {
    color: colors.blue,
    fontFamily: typography.semibold,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  lockedCard: {
    alignItems: 'center',
    backgroundColor: colors.navy,
    borderRadius: radius.lg,
    marginTop: 25,
    overflow: 'hidden',
    padding: 21,
  },
  lockIcon: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,201,40,0.14)',
    borderRadius: 21,
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  lockedTitle: {
    color: colors.white,
    fontFamily: typography.semibold,
    fontSize: typeScale.md,
    lineHeight: 26,
    marginTop: 14,
    textAlign: 'center',
  },
  lockedText: {
    color: '#B7C8E2',
    fontFamily: typography.regular,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 7,
    textAlign: 'center',
  },
  unlockButton: {
    marginTop: 17,
    minWidth: 210,
  },
  damageButton: {
    marginTop: 18,
  },
  safetyRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 24,
    paddingHorizontal: 12,
  },
  safetyText: {
    color: colors.muted,
    flex: 1,
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginLeft: 7,
  },
  bottomBar: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderTopColor: colors.border,
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: 11,
    paddingBottom: 12,
    paddingHorizontal: 16,
    paddingTop: 11,
  },
  bottomSave: {
    alignItems: 'center',
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    height: 54,
    justifyContent: 'center',
    width: 54,
  },
  primaryAction: {
    flex: 1,
  },
  calcCta: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderColor: colors.blue,
    borderRadius: radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  calcCtaText: {
    color: colors.blue,
    fontFamily: typography.semibold,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
});

export default PropertyDetailScreen;
