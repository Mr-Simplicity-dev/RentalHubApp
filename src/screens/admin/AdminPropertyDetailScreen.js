

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {Alert, Image, StyleSheet, View} from 'react-native';
import Toast from 'react-native-toast-message';
import BrandImagePlaceholder from '../../components/common/BrandImagePlaceholder';
import {
  InfoRow,
  PremiumButton,
  PremiumCard,
  PremiumCenter,
  PremiumHero,
  PremiumScreen,
  PremiumSectionTitle,
  StatusPill,
  formatNaira,
} from '../../components/common/PremiumLayout';
import { adminService } from '../../services/adminService';
import { buildUploadUrl, getErrorMessage, pickObject } from '../../utils/http';
import { colors, radius, typography, typeScale } from '../../theme';

import AppText from '../../components/common/AppText';
import PropertyUpdateModal from '../../components/properties/PropertyUpdateModal';
import PropertyVideoPlayer from '../../components/properties/PropertyVideoPlayer';
const getStatusColor = (status) => {
  if (status === 'approved' || status === 'active') return colors.success;
  if (status === 'rejected' || status === 'inactive') return colors.danger;
  return colors.warning;
};

const AdminPropertyDetailScreen = ({ route }) => {

  const propertyId = route?.params?.id;
  const [property, setProperty] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [updateReview, setUpdateReview] = useState(false);
  const [tourRebuilding, setTourRebuilding] = useState(false);
  const tourPollInFlight = useRef(false);

  const loadProperty = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const response = await adminService.getPropertyById(propertyId);
      setProperty(pickObject(response, ['data', 'property']));
    } catch (error) {
      if (!silent) {
        Toast.show({
          type: 'error',
          text1: "Failed",
          text2: getErrorMessage(error, 'Could not load property details'),
        });
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [propertyId]);

  useEffect(() => {
    if (propertyId) loadProperty();
  }, [propertyId, loadProperty]);

  const tourStatus = property?.tour_job?.status;

  useEffect(() => {
    if (tourStatus !== 'pending' && tourStatus !== 'processing') {
      return undefined;
    }

    const timer = setInterval(async () => {
      if (tourPollInFlight.current) return;
      tourPollInFlight.current = true;
      try {
        await loadProperty({ silent: true });
      } finally {
        tourPollInFlight.current = false;
      }
    }, 5000);

    return () => clearInterval(timer);
  }, [loadProperty, tourStatus]);

  const handleApprove = async () => {
    setActionLoading(true);
    try {
      await adminService.approveProperty(propertyId);
      Toast.show({ type: 'success', text1: "Property approved" });
      loadProperty();
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: "Failed",
        text2: getErrorMessage(error, 'Could not approve property'),
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    setActionLoading(true);
    try {
      await adminService.rejectProperty(propertyId);
      Toast.show({ type: 'success', text1: "Property rejected" });
      loadProperty();
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: "Failed",
        text2: getErrorMessage(error, 'Could not reject property'),
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleRebuildTour = async () => {
    setTourRebuilding(true);
    try {
      await adminService.rebuildPropertyTour(propertyId);
      Toast.show({
        type: 'success',
        text1: 'Tour rebuild queued',
        text2: 'This page will update when the video is ready.',
      });
      await loadProperty({ silent: true });
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: 'Could not queue tour rebuild',
        text2: getErrorMessage(error, 'Please try again.'),
      });
    } finally {
      setTourRebuilding(false);
    }
  };

  if (loading) {
    return <PremiumCenter loading title={"Loading property details"} />;
  }

  if (!property) {
    return (
      <PremiumCenter
        icon="home-outline"
        title={"Property not found"}
        message={"This property could not be loaded from the admin API."}
      />
    );
  }

  const cover = property.primary_photo || property.photos?.[0]?.photo_url;
  const status = property.approval_status || (property.is_verified ? 'approved' : property.status || 'pending');
  const clips = Array.isArray(property.clips) ? property.clips : [];
  const tourMessage =
    tourStatus === 'pending' || tourStatus === 'processing'
      ? 'The automatic tour video is still being prepared. This page updates automatically.'
      : tourStatus === 'failed'
        ? 'The automatic tour video could not be generated.'
        : 'No automatic tour video has been generated yet.';
  const tourVideoSrc = property.video_url
    ? tourStatus === 'done' && property.tour_job?.updated_at
      ? `${property.video_url}${property.video_url.includes('?') ? '&' : '?'}v=${encodeURIComponent(property.tour_job.updated_at)}`
      : property.video_url
    : '';

  return (
    <PremiumScreen>
      {updateReview && <PropertyUpdateModal admin property={{id:propertyId}} onClose={() => {setUpdateReview(false);loadProperty();}} />}
      <PremiumButton title="Review property updates" onPress={() => setUpdateReview(true)} />
      <PremiumHero
        eyebrow={"Admin property review"}
        title={property.title || "Property"}
        subtitle={[property.area, property.city, property.state_name].filter(Boolean).join(', ') || 'Location not available'}
        icon="business-outline"
        right={<StatusPill label={status} color={getStatusColor(status)} />}
      />

      <PremiumCard style={styles.mediaCard}>
        {cover ? (
          <Image source={{ uri: buildUploadUrl(cover) }} style={styles.image} />
        ) : (
          <BrandImagePlaceholder style={styles.image} title={"Property media pending"} />
        )}
        <View style={styles.pricePanel}>
          <AppText style={styles.price}>{formatNaira(property.rent_amount)}</AppText>
          <AppText style={styles.frequency}>{"per"}{property.payment_frequency === "yearly" ? "year" : "month"}
          </AppText>
        </View>
      </PremiumCard>

      {(property.photos || []).length > 1 && (
        <PremiumCard>
          <AppText style={styles.actionTitle}>Property photos</AppText>
          {(property.photos || []).map((photo, index) => (
            <Image key={index} source={{ uri: buildUploadUrl(photo.photo_url) }} style={styles.image} />
          ))}
        </PremiumCard>
      )}

      <PremiumCard>
        <AppText style={styles.actionTitle}>Property tour</AppText>
        {property.video_url ? (
          <PropertyVideoPlayer key={tourVideoSrc} uri={buildUploadUrl(tourVideoSrc)} title="Automatic tour video" />
        ) : (
          <AppText style={styles.helperText}>{tourMessage}</AppText>
        )}
        {property.video_url && (tourStatus === 'pending' || tourStatus === 'processing') ? (
          <AppText style={styles.helperText}>A new tour is being prepared. This video will update automatically.</AppText>
        ) : null}
        {tourStatus === 'failed' && property.tour_job?.last_error ? (
          <AppText style={styles.helperWarning}>{property.tour_job.last_error}</AppText>
        ) : null}
        {clips.length > 0 ? (
          <>
            <AppText style={styles.helperText}>
              Captured clips used to build the automatic tour video:
            </AppText>
            {clips.map((clip, index) => (
              <PropertyVideoPlayer
                key={clip.id || index}
                uri={buildUploadUrl(clip.clip_url)}
                title={`Captured clip ${index + 1}`}
              />
            ))}
          </>
        ) : (
          <AppText style={styles.helperText}>No captured clips have been attached to this property.</AppText>
        )}
        <AppText style={styles.actionTitle}>Public marketing video</AppText>
        {property.marketing_video?.preview_url ? <>
          <PropertyVideoPlayer uri={property.marketing_video.preview_url} title="Marketing preview" />
          <AppText style={styles.helperText}>{property.marketing_video.reviewed_at?'Approved for public sharing when available.':'Review the complete video for private contacts, exact addresses, faces and identifying details.'}</AppText>
          <PremiumButton title={property.marketing_video.reviewed_at?'Withdraw public video':'Approve marketing video'} loading={actionLoading} onPress={()=>Alert.alert('Marketing video review',property.marketing_video.reviewed_at?'Withdraw public sharing?':'Confirm you watched the entire video and it contains no private contact, exact address or identifying details.',[{text:'Cancel',style:'cancel'},{text:'Confirm',onPress:async()=>{setActionLoading(true);try{await adminService.reviewPropertyMarketingVideo(propertyId,property.marketing_video.asset_public_id,!property.marketing_video.reviewed_at);const r=await adminService.getPropertyById(propertyId);setProperty(pickObject(r));Toast.show({type:'success',text1:'Marketing review saved'});}catch(error){Toast.show({type:'error',text1:getErrorMessage(error,'Could not save review')});}finally{setActionLoading(false);}}}])} />
        </> : <AppText style={styles.helperText}>No marketing copy yet. Rebuild the automatic tour to prepare one.</AppText>}
        <PremiumButton
          title={tourRebuilding ? 'Queueing…' : 'Rebuild tour video'}
          onPress={handleRebuildTour}
          loading={tourRebuilding}
          icon="refresh-outline"
          style={styles.tourButton}
        />
      </PremiumCard>

      <PremiumSectionTitle title={"Owner information"} />
      <PremiumCard>
        <InfoRow icon="person-outline" label={"Name"} value={property.landlord_name || property.owner_name || 'N/A'} />
        <InfoRow icon="mail-outline" label={"Email"} value={property.landlord_email || 'N/A'} />
        <InfoRow icon="call-outline" label={"Phone"} value={property.landlord_phone || 'N/A'} />
      </PremiumCard>

      <PremiumSectionTitle title={"Property details"} />
      <PremiumCard>
        <InfoRow
          icon="bed-outline"
          label={"Rooms"}
          value={`${Number(property.bedrooms || 0)} bed • ${Number(property.bathrooms || 0)} bath`}
        />
        <InfoRow icon="home-outline" label={"Type"} value={property.property_type || 'N/A'} />
        <InfoRow
          icon="calendar-outline"
          label={"Listed"}
          value={property.created_at ? new Date(property.created_at).toLocaleDateString() : 'N/A'}
        />
        <InfoRow icon="eye-outline" label={"Views"} value={property.view_count ?? property.views ?? 0} />
      </PremiumCard>

      <PremiumCard>
        <InfoRow icon="location-outline" label="Address" value={property.full_address || property.area || 'Not provided'} />
        <InfoRow icon="list-outline" label="Amenities" value={Array.isArray(property.amenities) ? property.amenities.join(', ') : 'Not provided'} />
        <InfoRow icon="map-outline" label="Coordinates" value={property.latitude != null && property.longitude != null ? `${property.latitude}, ${property.longitude}` : 'Not provided'} />
      </PremiumCard>
      <PremiumSectionTitle title={"Description"} />
      <PremiumCard>
        <AppText style={styles.description}>{property.description || "No description provided."}</AppText>
      </PremiumCard>

      {status === "pending" ? (
        <PremiumCard>
          <AppText style={styles.actionTitle}>{"Approval decision"}</AppText>
          <View style={styles.actions}>
            <PremiumButton
              title={"Approve"}
              onPress={() => Alert.alert('Approve property?', 'Confirm that you have reviewed the property before approving it.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Approve', onPress: handleApprove }])}
              loading={actionLoading}
              icon="checkmark-circle-outline"
              style={styles.actionButton}
            />
            <PremiumButton
              title={"Reject"}
              variant="ghost"
              onPress={() => Alert.alert('Reject property?', 'The landlord will be informed that the property was not approved.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Reject', style: 'destructive', onPress: handleReject }])}
              loading={actionLoading}
              icon="close-circle-outline"
              style={styles.actionButton}
            />
          </View>
        </PremiumCard>
      ) : null}

      <AppText style={styles.meta}>{"Property ID: "}{property.id}</AppText>
    </PremiumScreen>
  );
};

const styles = StyleSheet.create({
  mediaCard: {
    overflow: 'hidden',
    padding: 0,
  },
  image: {
    backgroundColor: colors.surfaceBlue,
    height: 220,
    width: '100%',
  },
  pricePanel: {
    padding: 16,
  },
  price: {
    color: colors.blue,
    fontFamily: typography.bold,
    fontSize: typeScale.hero,
    lineHeight: 40,
  },
  frequency: {
    color: colors.muted,
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 2,
    textTransform: 'uppercase',
  },
  description: {
    color: colors.text,
    fontFamily: typography.regular,
    fontSize: typeScale.reading,
    lineHeight: 22,
  },
  actionTitle: {
    color: colors.ink,
    fontFamily: typography.semibold,
    fontSize: typeScale.md,
    lineHeight: 26,
    marginBottom: 12,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  actionButton: {
    flex: 1,
  },
  helperText: {
    color: colors.muted,
    fontFamily: typography.regular,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginBottom: 8,
  },
  helperWarning: {
    color: colors.danger,
    fontFamily: typography.regular,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginBottom: 8,
  },
  tourButton: {
    marginTop: 8,
  },
  meta: {
    alignSelf: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: radius.pill,
    borderWidth: 1,
    color: colors.muted,
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 6,
    overflow: 'hidden',
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
});

export default AdminPropertyDetailScreen;
