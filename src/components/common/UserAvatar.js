import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, TouchableOpacity, View, StyleSheet } from 'react-native';
import AppText from './AppText';
import { storageService } from '../../services/storageService';
import { API_BASE_URL } from '../../services/api';
import { colors, typography } from '../../theme';
import { createNativePassportPhotoSource } from '../../utils/privatePassportPhoto.cjs';

export default function UserAvatar({ user, size = 44 }) {
  const [source, setSource] = useState(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [retry, setRetry] = useState(0);
  const [sessionExpired, setSessionExpired] = useState(false);
  const photo = user?.passport_photo_url;
  useEffect(() => {
    let active = true;
    setSource(null);
    setFailed(false);
    setLoading(Boolean(photo));
    setSessionExpired(false);
    if (photo) storageService.getToken().then(token => {
      if (!active) return;
      if (!token) {
        setFailed(true);
        setLoading(false);
        setSessionExpired(true);
        return;
      }
      const photoSource = createNativePassportPhotoSource(photo, token, API_BASE_URL);
      if (!photoSource) {
        setFailed(true);
        setLoading(false);
        return;
      }
      setSource(photoSource);
    }).catch(() => {
      if (active) {
        setFailed(true);
        setLoading(false);
      }
    });
    return () => { active = false; };
  }, [photo, retry, user?.id]);
  return (
    <TouchableOpacity
      accessibilityRole={failed ? 'button' : undefined}
      accessibilityLabel={failed
        ? sessionExpired
          ? 'Your session may have expired. Tap to retry loading this private profile photo.'
          : 'This private profile photo may be missing or could not load. Tap to retry.'
        : undefined}
      disabled={!failed}
      onPress={() => setRetry((current) => current + 1)}
      style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}
    >
      {source && !failed ? (
        <Image
          source={source}
          style={StyleSheet.absoluteFillObject}
          resizeMode="cover"
          onLoadStart={() => setLoading(true)}
          onLoad={() => setLoading(false)}
          onError={() => {
            setLoading(false);
            setFailed(true);
            setSessionExpired(false);
          }}
          accessible={false}
        />
      ) : (
        <AppText style={[styles.initial, { fontSize: size * 0.4 }]}>
          {String(user?.full_name || 'U').trim().charAt(0).toUpperCase()}
        </AppText>
      )}
      {loading ? <ActivityIndicator size="small" color={colors.white} /> : null}
    </TouchableOpacity>
  );
}
const styles = StyleSheet.create({ avatar: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.navySoft }, initial: { color: colors.white, fontFamily: typography.bold } });
