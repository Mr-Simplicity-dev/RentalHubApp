import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import React, { useContext, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import {Alert, Image, Linking, NativeModules, Platform, ScrollView, StyleSheet, Switch, TouchableOpacity, View} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import Icon from 'react-native-vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import MapView, { Marker } from 'react-native-maps';
import * as Location from 'expo-location';
import Toast from 'react-native-toast-message';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import SelectField from '../../components/common/SelectField';
import OptionPickerModal from '../../components/common/OptionPickerModal';
import ListingAssistancePanel from '../../components/properties/ListingAssistancePanel';
import PropertyFeaturesForm from '../../components/properties/PropertyFeaturesForm';
import usePropertyDraft from '../../hooks/usePropertyDraft';
import PropertyVideoPlayer from '../../components/properties/PropertyVideoPlayer';
import { AuthContext } from '../../context/AuthContext';
import LivePropertyCapture, {
  MAX_PROPERTY_PHOTOS,
  MAX_PROPERTY_CLIPS,
  GUIDED_SHOT_PROMPTS,
} from '../../components/properties/LivePropertyCapture';
import { propertyService } from '../../services/propertyService';
import { getErrorMessage } from '../../utils/http';
import { normalizeRentInput, formatRentInput, rentAmountInWords } from '../../utils/rentAmountInput';
import { requestPropertyLocation } from '../../utils/propertyLocation.cjs';
import { colors, radius, shadows, typography, typeScale } from '../../theme';

import AppText from '../../components/common/AppText';
const propertyTypes = ['apartment', 'house', 'duplex', 'studio', 'bungalow', 'flat', 'room', 'short_let'];
const createSubmissionKey = () => `mobile-${Date.now()}-${Math.random().toString(36).slice(2, 18)}`;
const INITIAL_FORM={ title:'',description:'',state:'',state_id:'',lga_name:'',city:'',area:'',full_address:'',latitude:'',longitude:'',property_type:'',bedrooms:'',bathrooms:'',parking_spaces:'',rent_amount:'',payment_frequency:'yearly',amenities:'',is_available:true };
const DEFAULT_MAP_REGION = {
  latitude: 9.082,
  longitude: 8.6753,
  latitudeDelta: 7,
  longitudeDelta: 7,
};
const validMapCoordinates = (latitude, longitude) =>
  String(latitude).trim() !== '' && String(longitude).trim() !== '' &&
  Number.isFinite(Number(latitude)) && Math.abs(Number(latitude)) <= 90 &&
  Number.isFinite(Number(longitude)) && Math.abs(Number(longitude)) <= 180;

const AddPropertyScreen = ({ navigation }) => {
  const interfaceLanguage = useInterfaceLanguage();
  const { user } = useContext(AuthContext);
  const [loading, setLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [previewClip, setPreviewClip] = useState(null);
  const [validationMessage, setValidationMessage] = useState('');
  const [locationOptions, setLocationOptions] = useState([]);
  const [locationOptionsError, setLocationOptionsError] = useState('');
  const [statePickerOpen, setStatePickerOpen] = useState(false);
  const [lgaPickerOpen, setLgaPickerOpen] = useState(false);
  const [createdPropertyId, setCreatedPropertyId] = useState(null);
  const submitInProgress = React.useRef(false);
  const submissionAttempted = React.useRef(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [locationAccuracy, setLocationAccuracy] = useState(null);
  const [mapRegion, setMapRegion] = useState(DEFAULT_MAP_REGION);
  const [mapAvailable, setMapAvailable] = useState(Platform.OS === 'ios');
  const [mapOpen, setMapOpen] = useState(false);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapTimedOut, setMapTimedOut] = useState(false);
  const [mapAttempt, setMapAttempt] = useState(0);
  const mapRef = React.useRef(null);
  useEffect(() => {
    if (!mapOpen || mapLoaded) return undefined;
    const timer = setTimeout(() => setMapTimedOut(true), 12000);
    return () => clearTimeout(timer);
  }, [mapOpen, mapLoaded, mapAttempt]);
  useEffect(() => {
    if (mapOpen && mapLoaded) mapRef.current?.animateToRegion(mapRegion, 350);
  }, [mapOpen, mapLoaded, mapRegion]);
  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    let active = true;
    (async () => {
      try {
        const available = await NativeModules.RentalHubUpdate?.hasGoogleMapsKey?.();
        if (active) setMapAvailable(available === true);
      } catch {
        // Keep GPS and manual coordinates available on older or unconfigured builds.
      }
    })();
    return () => { active = false; };
  }, []);
  const locationRequestId = React.useRef(0);
  const [submissionKey,setSubmissionKey] = useState(createSubmissionKey);
  const [images, setImages] = useState([]);
  const [imageCaptureTokens, setImageCaptureTokens] = useState([]);
  const stagedTokens = React.useRef(new Set());
  const [clips, setClips] = useState([]);
  const [clipCaptureTokens, setClipCaptureTokens] = useState([]);
  const [captureClock, setCaptureClock] = useState(Date.now());
  useEffect(() => {
    if (!images.length && !clips.length) return;
    const timer = setInterval(() => setCaptureClock(Date.now()), 1000);
    setCaptureClock(Date.now());
    return () => clearInterval(timer);
  }, [images.length, clips.length]);
  const captureDeadline = Math.min(...[...images, ...clips].map(item => item.captureExpiresAt || Infinity));
  const captureMinutesLeft = Math.max(0, Math.ceil((captureDeadline - captureClock) / 60000));
  const [form,setForm]=useState(INITIAL_FORM);
  const [structuredFeatures,setStructuredFeatures]=useState({});
  const [video,setVideo]=useState(null);
  const [missingMedia,setMissingMedia]=useState([]);
  const captureDraftIds=React.useRef(new Map());
  const mediaDraftId=token=>{if(!captureDraftIds.current.has(token))captureDraftIds.current.set(token,createSubmissionKey());return captureDraftIds.current.get(token);};
  const snapshot=useMemo(()=>({submissionKey,form,structuredFeatures,submissionAttempted:submissionAttempted.current,createdPropertyId,media:[...images.map((file,i)=>({id:mediaDraftId(imageCaptureTokens[i]),kind:'photo',file,token:imageCaptureTokens[i],mimeType:file.type||'image/jpeg',name:file.fileName||'photo.jpg',expiresAt:file.captureExpiresAt||0,staged:stagedTokens.current.has(imageCaptureTokens[i])})),...clips.map((file,i)=>({id:mediaDraftId(clipCaptureTokens[i]),kind:'clip',file,token:clipCaptureTokens[i],mimeType:file.type||'video/mp4',name:file.fileName||'clip.mp4',expiresAt:file.captureExpiresAt||0})),...(video?[{id:video.draftId,kind:'video',file:video,mimeType:video.type||'video/mp4',name:video.fileName||'video.mp4'}]:[]),...missingMedia]}),[submissionKey,form,structuredFeatures,images,imageCaptureTokens,clips,clipCaptureTokens,video,missingMedia,uploadProgress,createdPropertyId,loading]);
  const restoreDraft=d=>{captureDraftIds.current=new Map(d.media.filter(x=>x.token).map(x=>[x.token,x.id]));setForm({...INITIAL_FORM,...d.form,latitude:String(d.form.latitude??''),longitude:String(d.form.longitude??'')});setSubmissionKey(d.submissionKey);setStructuredFeatures(d.structuredFeatures||{});const photos=d.media.filter(x=>x.kind==='photo'&&x.file),movies=d.media.filter(x=>x.kind==='clip'&&x.file),other=d.media.find(x=>x.kind==='video'&&x.file);setImages(photos.map(x=>({...x.file,captureExpiresAt:x.expiresAt})));setImageCaptureTokens(photos.map(x=>x.token));setClips(movies.map(x=>({...x.file,captureExpiresAt:x.expiresAt})));setClipCaptureTokens(movies.map(x=>x.token));setVideo(other?{...other.file,draftId:other.id}:null);setMissingMedia(d.media.filter(x=>!x.file));stagedTokens.current=new Set(d.media.filter(x=>x.staged).map(x=>x.token));submissionAttempted.current=!!d.submissionAttempted;setCreatedPropertyId(d.createdPropertyId||null);if(validMapCoordinates(d.form.latitude,d.form.longitude))setMapRegion({latitude:Number(d.form.latitude),longitude:Number(d.form.longitude),latitudeDelta:.02,longitudeDelta:.02});};
  const resetDraft=()=>{captureDraftIds.current.clear();setForm(INITIAL_FORM);setSubmissionKey(createSubmissionKey());setStructuredFeatures({});setImages([]);setClips([]);setImageCaptureTokens([]);setClipCaptureTokens([]);setVideo(null);setMissingMedia([]);setCreatedPropertyId(null);stagedTokens.current.clear();submissionAttempted.current=false;setMapRegion(DEFAULT_MAP_REGION);};
  const draft=usePropertyDraft({user,snapshot,restore:restoreDraft,reset:resetDraft,initialForm:INITIAL_FORM,paused:loading});
  const selectVideo=async()=>{try{const result=await DocumentPicker.getDocumentAsync({type:['video/mp4','video/webm','video/quicktime'],copyToCacheDirectory:true});if(!result.canceled&&result.assets?.[0]){const asset=result.assets[0];if(asset.size>25*1024*1024){Toast.show({type:'error',text1:ui('Choose a video smaller than 25 MB')});return;}setVideo({uri:asset.uri,type:asset.mimeType||'video/mp4',fileName:asset.name,draftId:createSubmissionKey()});}}catch(error){Toast.show({type:'error',text1:ui('Could not select video')});}};

  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation, interfaceLanguage]);

  useEffect(() => {
    let active = true;
    propertyService.getLocationOptions()
      .then((response) => {
        if (!active) return;
        if (!response?.success || !Array.isArray(response.data)) {
          setLocationOptionsError(ui('Could not load State and LGA options. Please retry.'));
          return;
        }
        setLocationOptions(response.data);
        setLocationOptionsError('');
      })
      .catch(() => {
        if (active) {
          setLocationOptionsError(ui('Could not load State and LGA options. Please retry.'));
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedState = useMemo(
    () => locationOptions.find((item) => String(item.id) === String(form.state_id)),
    [form.state_id, locationOptions]
  );
  const statePickerOptions = useMemo(
    () => locationOptions.map((item) => ({ label: item.state_name, value: String(item.id) })),
    [locationOptions]
  );
  const lgaPickerOptions = useMemo(
    () => (selectedState?.lgas || []).map((item) => ({ label: item, value: item })),
    [selectedState]
  );

  const onChange = (key, value) => {
    setValidationMessage('');
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const setPropertyCoordinates = ({ latitude, longitude }, accuracy = null) => {
    setForm((current) => ({
      ...current,
      latitude: String(latitude),
      longitude: String(longitude),
    }));
    setMapRegion({
      latitude,
      longitude,
      latitudeDelta: 0.02,
      longitudeDelta: 0.02,
    });
    setLocationAccuracy(accuracy);
    setLocationError('');
  };

  const useCurrentLocation = async () => {
    const requestId = locationRequestId.current + 1;
    locationRequestId.current = requestId;
    setLocationLoading(true);
    setLocationError('');
    try {
      const position = await requestPropertyLocation(Location);
      if (requestId !== locationRequestId.current) return;
      setPropertyCoordinates(
        position,
        position.accuracy
      );
    } catch (error) {
      if (requestId === locationRequestId.current) {
        const message = error?.code === 'LOCATION_PERMISSION_DENIED'
          ? ui('Location access was denied. Allow it to use GPS, or enter coordinates manually.')
          : error?.code === 'LOCATION_PERMISSION_BLOCKED'
            ? ui('Location access is blocked. Enable it in app settings, or enter coordinates manually.')
            : error?.code === 'LOCATION_TIMEOUT'
              ? ui('Getting your location took too long. Retry or enter coordinates manually.')
              : error?.code === 'LOCATION_SERVICES_DISABLED'
                ? ui('Turn on location services to use GPS, or enter coordinates manually.')
              : error?.message || ui('Could not get your location. Retry or enter coordinates manually.');
        setLocationError(message);
      }
    } finally {
      if (requestId === locationRequestId.current) setLocationLoading(false);
    }
  };

  const handleManualCoordinateChange = (axis, value) => {
    locationRequestId.current += 1;
    setLocationLoading(false);
    setLocationError('');
    const next = { ...form, [axis]: value };
    setForm(next);
    setLocationAccuracy(null);
    const latitude = Number(next.latitude);
    const longitude = Number(next.longitude);
    if (
      next.latitude.trim() &&
      next.longitude.trim() &&
      Number.isFinite(latitude) &&
      latitude >= -90 &&
      latitude <= 90 &&
      Number.isFinite(longitude) &&
      longitude >= -180 &&
      longitude <= 180
    ) {
      setMapRegion({ latitude, longitude, latitudeDelta: 0.02, longitudeDelta: 0.02 });
    }
  };

  useEffect(() => () => {
    locationRequestId.current += 1;
  }, []);

  const handleCapture = (photo, token) => {
    setImages((current) => [...current, photo]);
    setImageCaptureTokens((current) => [...current, token]);
  };

  const handleRemovePhoto = (index) => {
    setImages((current) => current.filter((_, itemIndex) => itemIndex !== index));
    setImageCaptureTokens((current) => current.filter((_, tokenIndex) => tokenIndex !== index));
  };

  const handleRecordClip = (clip, token) => {
    setClips((current) => [...current, clip]);
    setClipCaptureTokens((current) => [...current, token]);
  };

  const handleRemoveClip = (index) => {
    setPreviewClip(null);
    setClips((current) => current.filter((_, itemIndex) => itemIndex !== index));
    setClipCaptureTokens((current) => current.filter((_, tokenIndex) => tokenIndex !== index));
  };

  const retryOptionalClips = async () => {
    if (!createdPropertyId || submitInProgress.current) return;
    if (missingMedia.some(item=>item.kind==='clip')) {Toast.show({type:'error',text1:ui('Remove or recover missing clips before continuing.')});return;}
    if (!clips.length) {
      await draft.clear({submitted:true});
      navigation.navigate('MyProperties');
      return;
    }
    if (clipCaptureTokens.length !== clips.length) {
      Toast.show({ type: 'error', text1: ui('Retake the clips'), text2: ui('Every clip must be captured live before uploading.') });
      return;
    }
    submitInProgress.current = true;
    setLoading(true);
    try {
      const response = await propertyService.uploadClips(createdPropertyId, clips, clipCaptureTokens, []);
      if (response?.success === false) throw new Error(response.message || 'Optional clips could not be uploaded.');
      Toast.show({ type: 'success', text1: ui('Listing submitted for review'), text2: ui('It will become public after approval.') });
      await draft.clear({submitted:true});
      navigation.navigate('MyProperties');
    } catch (error) {
      Toast.show({ type: 'error', text1: ui('Optional clips could not be uploaded.'), text2: getErrorMessage(error, ui('Retake any expired clips and retry.')) });
    } finally {
      submitInProgress.current = false;
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (submitInProgress.current) return;
    if (createdPropertyId) return retryOptionalClips();
    if (missingMedia.length) { Toast.show({type:'error',text1:ui('Some draft captures are missing. Remove or retake them before submitting.')});return; }
    setValidationMessage('');
    const missing = [
      ['title', 'Property title'], ['description', 'Description'], ['state_id', 'State'],
      ['lga_name', 'LGA'], ['city', 'City'], ['area', 'Area'],
      ['property_type','Property type'], ['rent_amount', 'Rent amount'], ['latitude', 'Latitude'], ['longitude', 'Longitude'],
    ].filter(([key]) => !String(form[key] ?? '').trim()).map(([, label]) => ui(label));
    if (missing.length) {
      setValidationMessage(ui('Complete required fields') + ': ' + missing.join(', '));
      Toast.show({
        type: 'error',
        text1: ui("Complete required fields"),
        text2: missing.join(', '),
      });
      return;
    }
    if (!Number.isFinite(Number(form.rent_amount)) || Number(form.rent_amount) <= 0 ||
        !['bedrooms', 'bathrooms', 'parking_spaces'].every(key => Number.isInteger(Number(form[key])) && Number(form[key]) >= 0)) {
      setValidationMessage(ui('Enter a positive rent amount and valid whole numbers for rooms and parking.'));
      Toast.show({ type: 'error', text1: ui('Check rent and room counts'), text2: ui('Enter a positive rent amount and valid whole numbers for rooms and parking.') });
      return;
    }

    // The server refuses a listing without live photos, so catch it here with a
    // clearer message instead of letting the upload fail.
    if (images.length === 0) {
      Toast.show({
        type: 'error',
        text1: ui("Add property photos"),
        text2: ui("Capture at least one live property photo before submitting."),
      });
      return;
    }

    if (imageCaptureTokens.length !== images.length) {
      Toast.show({
        type: 'error',
        text1: ui("Retake the photos"),
        text2: ui("Every photo must be captured live before publishing."),
      });
      return;
    }

    const expiredPhotos = images.map((photo, index) => photo.captureExpiresAt && photo.captureExpiresAt <= Date.now() ? index + 1 : null).filter(Boolean);
    if (!submissionAttempted.current && expiredPhotos.length) {
      Toast.show({ type: 'error', text1: ui('Live photo session expired'), text2: ui('Retake expired photos: {value0}', { value0: expiredPhotos.join(', ') }) });
      return;
    }
    const latitude = Number(form.latitude);
    const longitude = Number(form.longitude);
    if (
      !Number.isFinite(latitude) ||
      latitude < -90 ||
      latitude > 90 ||
      !Number.isFinite(longitude) ||
      longitude < -180 ||
      longitude > 180
    ) {
      Toast.show({ type: 'error', text1: ui("Enter valid map coordinates") });
      return;
    }
    if (clips.length !== clipCaptureTokens.length) {
      Toast.show({ type: 'error', text1: ui('Retake the clips'), text2: ui('Every clip must be captured live before uploading.') });
      return;
    }
    submitInProgress.current = true;
    setLoading(true);
    let submissionPhase = 'photos';
    try {
      const payload = {
        ...form,
        full_address: form.full_address.trim() || undefined,
        submission_key: submissionKey,
        tour_expected_clip_count: clips.length,
        bedrooms: Number(form.bedrooms || 0),
        bathrooms: Number(form.bathrooms || 0),
        parking_spaces: Math.max(0, Math.floor(Number(form.parking_spaces || 0) || 0)),
        structured_features: structuredFeatures,
        amenities: form.amenities.split(',').map(item=>item.trim()).filter(Boolean),
        video,
        rent_amount: Number(form.rent_amount || 0),
        latitude,
        longitude,
        staged_photos: true,
        image_capture_source: 'live_camera',
        image_capture_tokens: JSON.stringify(imageCaptureTokens),
      };
      setUploadProgress(0);
      let response = submissionAttempted.current ? await propertyService.getSubmission(submissionKey) : null;
      if (!response?.data?.id) {
        for (let i = 0; i < images.length; i++) {
          const token = imageCaptureTokens[i];
          if (!stagedTokens.current.has(token)) {
            const staged = await propertyService.stagePhoto(images[i], token);
            if (!staged?.success) throw new Error(staged?.message || 'Photo upload failed');
            stagedTokens.current.add(token);
          }
          setUploadProgress(Math.round((i + 1) / images.length * 100));
        }
        submissionAttempted.current = true;
        submissionPhase = 'listing';
        try { response = await propertyService.createProperty(payload); }
        catch (error) {
          if (error.response && ![408, 502, 504, 524].includes(error.response.status)) throw error;
          response = await propertyService.getSubmission(submissionKey).catch(() => null);
          if (!response?.data?.id) throw error;
        }
      }
      setUploadProgress(null);
      if (response.success) {
        const createdId = response.data?.id || response.data?.property?.id;
        setCreatedPropertyId(createdId || null);
        if (createdId && clips.length && clipCaptureTokens.length === clips.length) {
          try {
            const clipResponse = await propertyService.uploadClips(createdId, clips, clipCaptureTokens, []);
            if (clipResponse?.success === false) throw new Error(clipResponse.message || 'Optional clips could not be uploaded.');
          } catch (error) {
            Toast.show({
              type: 'info',
              text1: ui("Listing submitted for review"),
              text2: ui("The property is saved and awaiting review, but the optional clips could not be uploaded. Keep this form open, retake any expired clips, and retry."),
            });
            return;
          }
        }

        Toast.show({
          type: 'success',
          text1: ui("Listing submitted for review"),
          text2: ui("It will become public after approval."),
        });
        await draft.clear({submitted:true});
        navigation.navigate('MyProperties');
      } else {
        Toast.show({
          type: 'error',
          text1: ui("Creation failed"),
          text2: response.message || ui("Could not create property"),
        });
      }
    } catch (error) {
      if (error?.response?.data?.code === 'CAPTURE_SESSION_EXPIRED') submissionAttempted.current = false;
      const uncertain = !error.response || [408, 502, 504, 524].includes(error.response?.status);
      Toast.show({
        type: 'error',
        text1: uncertain && submissionPhase === 'photos' ? ui('Photo upload interrupted') : uncertain ? ui('Could not confirm submission') : ui("Creation failed"),
        text2: uncertain && submissionPhase === 'photos' ? ui('Your draft is preserved. Retry the photo upload; completed photos will not be sent again.') : uncertain ? ui('Keep this form open and retry. The same submission will not create a duplicate listing.') : getErrorMessage(error, ui("Could not create property")),
      });
    } finally {
      setUploadProgress(null);
      submitInProgress.current = false;
      setLoading(false);
    }
  };

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={ui("Go back")} onPress={() => navigation.goBack()} style={styles.backButton}>
          <Icon name="arrow-back" size={22} color={colors.navy} />
        </TouchableOpacity>
        <View style={styles.headerCopy}>
          <AppText style={styles.eyebrow}>{ui("NEW LISTING")}</AppText>
          <AppText style={styles.headerTitle}>{ui("Add property")}</AppText>
        </View>
        <View style={styles.headerSpacer} />
      </View>
    {!draft.ready ? <View style={styles.content}><AppText>{ui('Loading saved property draft…')}</AppText></View> : <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}>
      <View style={styles.intro}>
        <View style={styles.introIcon}>
          <Icon name="business-outline" size={23} color={colors.gold} />
        </View>
        <AppText accessibilityRole="header" style={styles.title}>{ui("Create a verified listing")}</AppText>
        <AppText style={styles.subtitle}>{ui("Provide accurate property and map information for review.")}</AppText>
      </View>
      <View style={styles.card}><AppText style={styles.fieldLabel}>{draft.restored?ui('Unfinished property listing restored'):ui('Your property draft')}</AppText><AppText style={styles.photoHint}>{ui(({synced:'Draft saved on device and server.',local:'Draft saved on device. Server sync will retry.',conflict:'Another device changed this draft. Your local copy is preserved. Reopen to review before syncing.', 'local-error':'Draft storage is unavailable. Do not close the form until you have submitted it.',empty:'Your work will be saved automatically.'})[draft.status]||'Your work will be saved automatically.')}</AppText><TouchableOpacity disabled={loading} accessibilityRole="button" onPress={()=>Alert.alert(ui('Start a new listing?'),ui('This removes the unfinished draft and its captures.'),[{text:ui('Cancel'),style:'cancel'},{text:ui('Start new listing'),style:'destructive',onPress:async()=>{if(!await draft.clear())Toast.show({type:'error',text1:ui('Could not remove draft. Check your connection and try again.')});}}])}><AppText style={styles.locationError}>{ui('Start a new listing')}</AppText></TouchableOpacity>{missingMedia.length>0&&<><AppText style={styles.locationError}>{ui('Some captures are not available on this device. Reopen on the original device to sync them or remove and retake them.')}</AppText><TouchableOpacity onPress={()=>Alert.alert(ui('Remove missing captures?'),ui('You can retake these captures.'),[{text:ui('Cancel')},{text:ui('Remove'),style:'destructive',onPress:()=>setMissingMedia([])}])}><AppText>{ui('Remove missing captures')}</AppText></TouchableOpacity></>}</View>

      {draft.restored&&<Button title={ui('Continue editing')} onPress={draft.continueEditing} disabled={loading} />}
      {draft.status==='conflict'&&<Button title={ui('Use server draft instead')} onPress={()=>Alert.alert(ui('Use server copy?'),ui('This replaces the unfinished copy on this device.'),[{text:ui('Cancel')},{text:ui('Use server copy'),style:'destructive',onPress:async()=>{if(!await draft.useServerCopy())Toast.show({type:'error',text1:ui('Could not load server draft')});}}])} disabled={loading} />}
      <AppText style={styles.sectionLabel}>{ui("PROPERTY DETAILS")}</AppText>
      <View style={styles.card}>
      <AppText style={styles.coordinateHint}>{ui('Fields marked * are required.')}</AppText>
      <Input label={ui("Title") + ' *'} value={form.title} onChangeText={(value) => onChange('title', value)} />
      <Input
        label={ui("Description") + ' *'}
        value={form.description}
        onChangeText={(value) => onChange('description', value)}
        multiline
        numberOfLines={4}
      />
      <AppText style={styles.fieldLabel}>{ui("Property type")}</AppText>
      <View style={styles.chipGrid}>
        {propertyTypes.map((type) => (
          <TouchableOpacity
            key={type}
            accessibilityRole="button"
            accessibilityState={{ selected: form.property_type === type }}
            onPress={() => onChange('property_type', type)}
            style={[styles.chip, form.property_type === type && styles.chipActive]}>
            <AppText style={[styles.chipText, form.property_type === type && styles.chipTextActive]}>
              {ui(type === 'short_let' ? 'Short let' : type.charAt(0).toUpperCase() + type.slice(1))}
            </AppText>
          </TouchableOpacity>
        ))}
      </View>
      <View style={styles.numberRow}>
        <View style={styles.numberField}>
          <Input
            label={ui("Bedrooms")}
            value={form.bedrooms}
            onChangeText={(value) => onChange('bedrooms', value)}
            keyboardType="number-pad"
          />
        </View>
        <View style={styles.numberField}>
          <Input
            label={ui("Bathrooms")}
            value={form.bathrooms}
            onChangeText={(value) => onChange('bathrooms', value)}
            keyboardType="number-pad"
          />
        </View>
      </View>
      <Input
        label={ui("Parking spaces")}
        value={form.parking_spaces}
        onChangeText={(value) => onChange('parking_spaces', value)}
        keyboardType="number-pad"
      />
      </View>

      <AppText style={styles.sectionLabel}>{ui('PROPERTY FEATURES')}</AppText><View style={styles.card}><Input label={ui('Amenities (comma separated)')} value={form.amenities} multiline onChangeText={value=>onChange('amenities',value)} /><PropertyFeaturesForm value={structuredFeatures} onChange={setStructuredFeatures} /><View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><AppText style={styles.fieldLabel}>{ui('Available for rent')}</AppText><Switch accessibilityLabel={ui('Available for rent')} value={form.is_available===true} onValueChange={value=>onChange('is_available',value)} /></View></View>
      <AppText style={styles.sectionLabel}>{ui("LOCATION")}</AppText>
      <View style={styles.card}>
      {locationOptionsError ? (
        <AppText style={styles.locationError}>{locationOptionsError}</AppText>
      ) : null}
      <SelectField
        label={ui("State") + ' *'}
        value={form.state}
        placeholder={ui("Select State")}
        onPress={() => setStatePickerOpen(true)}
        disabled={!locationOptions.length}
      />
      <SelectField
        label={ui("LGA") + ' *'}
        value={form.lga_name}
        placeholder={ui("Select LGA")}
        onPress={() => setLgaPickerOpen(true)}
        disabled={!form.state_id}
      />
      {user?.user_type === 'landlord' ? (
        <ListingAssistancePanel
          initialStateId={form.state_id}
          initialLgaName={form.lga_name}
        />
      ) : null}
      <Input label={ui("City") + ' *'} value={form.city} onChangeText={(value) => onChange('city', value)} />
      <Input label={ui("Area") + ' *'} value={form.area} onChangeText={(value) => onChange('area', value)} />
      <Input
        label={ui("Full address") + ' (' + ui('Optional') + ')'}
        value={form.full_address}
        onChangeText={(value) => onChange('full_address', value)}
        placeholder={ui("Street and building details")}
      />
      <AppText style={styles.coordinateHint}>{ui("Use current location only when you are physically at the property. Confirm the pin is on the property; your home location is not used automatically.")}</AppText>
      {mapAvailable && (
        <TouchableOpacity accessibilityRole="button" onPress={() => {
          setMapLoaded(false); setMapTimedOut(false); setMapOpen((current) => !current);
        }} style={styles.locationButton}>
          <Icon name="map-outline" size={18} color={colors.white} />
          <AppText style={styles.locationButtonText}>{mapOpen ? ui('Close location map') : ui('Open location map')}</AppText>
        </TouchableOpacity>
      )}
      {mapAvailable && mapOpen ? (
        <View>
        <MapView
          key={mapAttempt}
          ref={mapRef}
          style={styles.propertyMap}
          initialRegion={mapRegion}
          onMapReady={() => { if (Platform.OS === 'ios') { setMapLoaded(true); setMapTimedOut(false); } }}
          onMapLoaded={() => { setMapLoaded(true); setMapTimedOut(false); }}
          onPress={(event) => {
            locationRequestId.current += 1; setLocationLoading(false);
            setPropertyCoordinates(event.nativeEvent.coordinate);
          }}
          accessibilityLabel={ui('Property location map')}
        >
          {validMapCoordinates(form.latitude, form.longitude) ? (
            <Marker
              coordinate={{ latitude: Number(form.latitude), longitude: Number(form.longitude) }}
              draggable
              onDragEnd={(event) => {
                locationRequestId.current += 1; setLocationLoading(false);
                setPropertyCoordinates(event.nativeEvent.coordinate);
              }}
              title={ui('Property location')}
            />
          ) : null}
        </MapView>
        {!mapLoaded && <AppText style={mapTimedOut ? styles.locationError : styles.coordinateHint}>
          {mapTimedOut ? ui('Map could not load. GPS and manual coordinates still work.') : ui('Loading map…')}
        </AppText>}
        {mapTimedOut && <TouchableOpacity accessibilityRole="button" style={styles.locationButton} onPress={() => {
          setMapTimedOut(false); setMapLoaded(false); setMapAttempt(value => value + 1);
        }}><AppText style={styles.locationButtonText}>{ui('Retry map')}</AppText></TouchableOpacity>}
        </View>
      ) : !mapAvailable ? (
        <AppText style={styles.locationError}>
          {ui('The Android map is not configured on this build. You can still use GPS and enter coordinates manually.')}
        </AppText>
      ) : null}
      <TouchableOpacity
        accessibilityRole="button"
        disabled={locationLoading}
        onPress={useCurrentLocation}
        style={[styles.locationButton, locationLoading && styles.locationButtonDisabled]}
      >
        <Icon name={locationLoading ? 'locate-outline' : 'navigate-outline'} size={18} color={colors.white} />
        <AppText style={styles.locationButtonText}>
          {locationLoading ? ui('Finding your location…') : ui('Use my current location')}
        </AppText>
      </TouchableOpacity>
      {locationError ? (
        <View style={styles.locationFeedback}>
          <AppText style={styles.locationError}>{locationError}</AppText>
          {locationError.includes('app settings') ? (
            <TouchableOpacity onPress={() => Linking.openSettings().catch((error) => {
              setLocationError(error?.message || ui('Could not open app settings.'));
            })}>
              <AppText style={styles.locationSettingsLink}>{ui('Open app settings')}</AppText>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}
      {locationAccuracy !== null ? (
        <AppText style={styles.coordinateHint}>
          {ui('GPS accuracy is about {value0} metres. Confirm the pin is on the property.', {
            value0: Math.round(locationAccuracy),
          })}
        </AppText>
      ) : null}
      <View style={styles.numberRow}>
        <View style={styles.numberField}>
          <Input label={ui("Latitude") + ' *'} value={form.latitude} onChangeText={(value) => handleManualCoordinateChange('latitude', value)} keyboardType="decimal-pad" placeholder="6.5244" />
        </View>
        <View style={styles.numberField}>
          <Input label={ui("Longitude") + ' *'} value={form.longitude} onChangeText={(value) => handleManualCoordinateChange('longitude', value)} keyboardType="decimal-pad" placeholder="3.3792" />
        </View>
      </View>
      </View>

      <AppText style={styles.sectionLabel}>{ui("PRICING")}</AppText>
      <View style={styles.card}>
      <Input
        label={ui("Rent Amount") + ' (₦) *'}
        value={formatRentInput(form.rent_amount)}
        onChangeText={(value) => onChange('rent_amount', normalizeRentInput(value, form.rent_amount))}
        keyboardType="decimal-pad"
      />
      {!!rentAmountInWords(form.rent_amount) && <View style={{backgroundColor:colors.surface,borderRadius:radius.md,padding:12,marginBottom:12}}><AppText style={styles.fieldLabel}>{ui('Amount in words (English)')}</AppText><AppText accessibilityLiveRegion="polite" style={styles.photoHint}>{rentAmountInWords(form.rent_amount)}</AppText></View>}
      <AppText style={styles.fieldLabel}>{ui("Payment frequency")}</AppText>
      <View style={styles.frequencyRow}>
        {['monthly', 'yearly'].map((frequency) => (
          <TouchableOpacity
            key={frequency}
            accessibilityRole="button"
            accessibilityState={{ selected: form.payment_frequency === frequency }}
            onPress={() => onChange('payment_frequency', frequency)}
            style={[styles.frequency, form.payment_frequency === frequency && styles.frequencyActive]}>
            <AppText style={[styles.frequencyText, form.payment_frequency === frequency && styles.frequencyTextActive]}>
              {ui(frequency.charAt(0).toUpperCase() + frequency.slice(1))}
            </AppText>
          </TouchableOpacity>
        ))}
      </View>
      </View>

      <AppText style={styles.sectionLabel}>{ui("PROPERTY PHOTOS")}</AppText>
      <View style={styles.card}>
        <AppText style={styles.fieldLabel}>{ui("Live photos") + ' *'}</AppText>
        <AppText style={styles.photoHint}>{ui("Property photos must be captured live in the app. Gallery images are not accepted. Up to 8 photos. Add optional clips in photo/clip mode.")}</AppText>
        {Number.isFinite(captureDeadline) && !createdPropertyId && <AppText style={captureMinutesLeft <= 5 ? styles.locationError : styles.photoHint}>{captureMinutesLeft === 0 ? ui('Some captures have expired. Retake expired items.') : `${ui('Oldest capture expires in')} ${captureMinutesLeft} ${ui('minutes')}${captureMinutesLeft <= 5 ? ` — ${ui('Submit soon')}` : ''}`}</AppText>}

        {images.length > 0 || clips.length > 0 ? (
          <View style={styles.photoGrid}>
            {images.map((photo, index) => (
              <View key={`${photo.uri}-${index}`} style={styles.photoItem}>
                <Image source={{ uri: photo.uri }} style={styles.photoThumb} />
                {photo.captureExpiresAt && photo.captureExpiresAt <= Date.now() ? <AppText style={styles.locationError}>{ui('Expired — retake')}</AppText> : null}
                <TouchableOpacity
                  accessibilityLabel={ui("Remove photo {value0}", {value0: (index + 1)})}
                  onPress={() => handleRemovePhoto(index)}
                  style={styles.photoRemove}>
                  <Icon name="close" size={13} color={colors.white} />
                </TouchableOpacity>
              </View>
            ))}
            {clips.map((clip, index) => (
              <View key={`${clip.uri}-${index}`} style={styles.clipItem}>
                <TouchableOpacity accessibilityLabel={ui('Preview clip {value0}', {value0: index + 1})} onPress={() => setPreviewClip(clip.uri)} style={styles.clipIcon}>
                  <Icon name="videocam" size={16} color={colors.white} />
                </TouchableOpacity>
                <AppText style={styles.clipLabel} numberOfLines={1}>{ui("Clip")}{index + 1}
                </AppText>
                <TouchableOpacity
                  accessibilityLabel={ui("Remove clip {value0}", {value0: (index + 1)})}
                  onPress={() => handleRemoveClip(index)}
                  style={styles.photoRemove}>
                  <Icon name="close" size={13} color={colors.white} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        ) : null}
        {previewClip && <View>
          <PropertyVideoPlayer key={previewClip} uri={previewClip} title={ui('Preview recorded clip')} />
          <Button title={ui('Close preview')} variant="outline" onPress={() => setPreviewClip(null)} />
        </View>}

        <TouchableOpacity
          accessibilityLabel={ui("Open live camera")}
          onPress={() => { setPreviewClip(null); setCaptureOpen(true); }}
          disabled={images.length >= MAX_PROPERTY_PHOTOS && clips.length >= MAX_PROPERTY_CLIPS}
          style={[
            styles.captureButton,
            images.length >= MAX_PROPERTY_PHOTOS && clips.length >= MAX_PROPERTY_CLIPS && styles.captureButtonDisabled,
          ]}>
          <Icon name="camera-outline" size={19} color={colors.white} />
          <AppText style={styles.captureButtonText}>
            {images.length === 0 && clips.length === 0
              ? ui('Open live camera (Photos & Clips)')
              : ui("Add more (Photos {value0}/{value1} • Clips {value2}/{value3})", {value0: (images.length), value1: (MAX_PROPERTY_PHOTOS), value2: (clips.length), value3: (MAX_PROPERTY_CLIPS)})}
          </AppText>
        </TouchableOpacity>
      </View>

      <View style={styles.card}><AppText style={styles.fieldLabel}>{ui('Optional property video')}</AppText><Button title={video?ui('Replace video'):ui('Choose video')} onPress={selectVideo} disabled={loading} /><AppText style={styles.photoHint}>{video?.fileName||ui('Optional prepared property video, up to 25 MB.')}</AppText>{video&&<TouchableOpacity onPress={()=>setVideo(null)}><AppText style={styles.locationError}>{ui('Remove video')}</AppText></TouchableOpacity>}</View>

      {!!validationMessage && <AppText accessibilityRole="alert" style={styles.locationError}>{validationMessage}</AppText>}
      {loading && uploadProgress !== null && <AppText accessibilityLiveRegion="polite" style={styles.fieldLabel}>{uploadProgress < 100 ? `${ui('Uploading photos…')} ${uploadProgress}%` : ui('Photos sent. Waiting for the server…')}</AppText>}
      <Button
        title={createdPropertyId ? (clips.length ? ui("Retry optional clip upload") : ui("Continue to My Properties")) : ui("Submit for review")}
        onPress={handleSubmit}
        variant="gold"
        loading={loading}
        size="lg"
      />
      <View style={styles.reviewNote}>
        <Icon name="shield-checkmark-outline" size={17} color={colors.success} />
        <AppText style={styles.reviewText}>{ui("Amana RentalHub reviews listings before they become publicly available.")}</AppText>
      </View>
    </ScrollView>}

    {captureOpen && <LivePropertyCapture
      visible={captureOpen}
      photos={images}
      onCapture={handleCapture}
      onRemove={handleRemovePhoto}
      clips={clips}
      onRecordClip={handleRecordClip}
      onRemoveClip={handleRemoveClip}
      onClose={() => setCaptureOpen(false)}
    />}
    <OptionPickerModal
      visible={statePickerOpen}
      title={ui("Select State")}
      options={statePickerOptions}
      selectedValue={form.state_id}
      searchable
      onClose={() => setStatePickerOpen(false)}
      onSelect={(option) => {
        const selected = locationOptions.find((item) => String(item.id) === String(option.value));
        setForm((current) => ({
          ...current,
          state_id: option.value,
          state: selected?.state_name || '',
          lga_name: '',
        }));
      }}
    />
    <OptionPickerModal
      visible={lgaPickerOpen}
      title={ui("Select LGA")}
      options={lgaPickerOptions}
      selectedValue={form.lga_name}
      searchable
      onClose={() => setLgaPickerOpen(false)}
      onSelect={(option) => onChange('lga_name', option.value)}
    />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.surface },
  screen: { flex: 1, backgroundColor: colors.surface },
  header: { alignItems: 'center', borderBottomColor: colors.border, borderBottomWidth: 1, flexDirection: 'row', paddingHorizontal: 18, paddingVertical: 10 },
  backButton: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.border, borderRadius: 21, borderWidth: 1, height: 42, justifyContent: 'center', width: 42 },
  headerCopy: { alignItems: 'center', flex: 1 },
  headerSpacer: { width: 42 },
  eyebrow: { color: colors.blue, fontFamily: typography.bold, fontSize: typeScale.xs, lineHeight: 18, letterSpacing: 0.8 },
  headerTitle: { color: colors.ink, fontFamily: typography.semibold, fontSize: typeScale.lg, lineHeight: 28, marginTop: 2 },
  content: { padding: 18, paddingBottom: 30 },
  intro: { backgroundColor: colors.accountNavy, borderRadius: radius.lg, borderTopColor: colors.accountGold, borderTopWidth: 3, marginBottom: 16, padding: 17 },
  introIcon: { alignItems: 'center', backgroundColor: 'rgba(255,201,40,0.14)', borderRadius: 20, height: 40, justifyContent: 'center', width: 40 },
  title: { color: colors.white, fontFamily: typography.bold, fontSize: typeScale.xl, lineHeight: 32, marginTop: 11 },
  subtitle: { color: '#AFC2DF', fontFamily: typography.regular, fontSize: typeScale.reading, lineHeight: 22, marginTop: 6 },
  sectionLabel: { color: colors.blue, fontFamily: typography.bold, fontSize: typeScale.xs, lineHeight: 18, letterSpacing: 0.8, marginBottom: 8, marginLeft: 2 },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: radius.lg, borderWidth: 1, marginBottom: 20, padding: 17, ...shadows.soft },
  fieldLabel: { color: colors.text, fontFamily: typography.semibold, fontSize: typeScale.sm, lineHeight: 20, marginBottom: 9 },
  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 15 },
  chip: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.pill, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 7 },
  chipActive: { backgroundColor: colors.blue, borderColor: colors.blue },
  chipText: { color: colors.text, fontFamily: typography.medium, fontSize: typeScale.xs, lineHeight: 18 },
  chipTextActive: { color: colors.white, fontFamily: typography.semibold },
  numberRow: { flexDirection: 'row', gap: 10 },
  numberField: { flex: 1, minWidth: 0 },
  coordinateHint: { color: colors.muted, fontFamily: typography.regular, fontSize: typeScale.reading, lineHeight: 22, marginBottom: 10 },
  locationError: { color: colors.danger, fontFamily: typography.medium, fontSize: typeScale.xs, lineHeight: 18, marginBottom: 10 },
  propertyMap: { borderRadius: radius.md, height: 240, marginBottom: 12, overflow: 'hidden' },
  locationButton: { alignItems: 'center', backgroundColor: colors.blue, borderRadius: radius.md, flexDirection: 'row', gap: 8, justifyContent: 'center', marginBottom: 10, paddingHorizontal: 14, paddingVertical: 12 },
  locationButtonDisabled: { opacity: 0.65 },
  locationButtonText: { color: colors.white, fontFamily: typography.semibold, fontSize: typeScale.sm },
  locationFeedback: { marginBottom: 10 },
  locationSettingsLink: { color: colors.blue, fontFamily: typography.semibold, fontSize: typeScale.sm, marginTop: 6 },
  clipItem: {
    alignItems: 'center',
    backgroundColor: 'rgba(11,18,32,0.82)',
    borderRadius: radius.md,
    height: 74,
    justifyContent: 'center',
    width: 74,
  },
  clipIcon: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: 18,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  clipLabel: { color: colors.white, fontFamily: typography.semibold, fontSize: typeScale.xs, lineHeight: 18, marginTop: 3 },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginBottom: 13 },
  photoItem: { height: 74, width: 74 },
  photoThumb: { borderRadius: radius.md, height: '100%', width: '100%' },
  photoRemove: {
    alignItems: 'center',
    backgroundColor: colors.danger,
    borderRadius: 10,
    height: 20,
    justifyContent: 'center',
    position: 'absolute',
    right: -5,
    top: -5,
    width: 20,
  },
  captureButton: {
    alignItems: 'center',
    backgroundColor: colors.blue,
    borderRadius: radius.md,
    flexDirection: 'row',
    justifyContent: 'center',
    paddingVertical: 13,
  },
  captureButtonDisabled: { opacity: 0.55 },
  captureButtonText: { color: colors.white, fontFamily: typography.semibold, fontSize: typeScale.sm, lineHeight: 20, marginLeft: 8 },
  frequencyRow: { flexDirection: 'row', gap: 10 },
  frequency: { alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.md, borderWidth: 1, flex: 1, paddingVertical: 12 },
  frequencyActive: { backgroundColor: colors.surfaceBlue, borderColor: colors.blue },
  frequencyText: { color: colors.text, fontFamily: typography.medium, fontSize: typeScale.xs, lineHeight: 18 },
  frequencyTextActive: { color: colors.blue, fontFamily: typography.semibold },
  reviewNote: { alignItems: 'flex-start', flexDirection: 'row', justifyContent: 'center', marginTop: 15, paddingHorizontal: 8 },
  reviewText: { color: colors.muted, flex: 1, fontFamily: typography.medium, fontSize: typeScale.xs, lineHeight: 18, marginLeft: 7 },
});

export default AddPropertyScreen;
