import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Image, TouchableOpacity, View, StyleSheet } from 'react-native';
import AppText from './AppText';
import { storageService } from '../../services/storageService';
import { API_BASE_URL } from '../../services/api';
import { colors, typography } from '../../theme';
import {
  createNativePassportPhotoSource,
  getUserPhotoValue,
} from '../../utils/privatePassportPhoto.cjs';

// Last successfully built source per user+photo, kept in memory only (it
// carries the bearer token, so it is never persisted). Lets the avatar stay
// on screen offline and across remounts instead of blanking to initials
// while a fresh token/source is resolved.
const sourceCache = new Map();
const cacheKeyFor = (user, photo) => `${user?.id ?? 'anon'}:${photo || ''}`;

export default function UserAvatar({ user, size = 44, interactive = true }) {
  const photo = getUserPhotoValue(user);
  const cacheKey = cacheKeyFor(user, photo);
  const [source, setSource] = useState(() => (photo ? sourceCache.get(cacheKey) || null : null));
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [retry, setRetry] = useState(0);
  const [sessionExpired, setSessionExpired] = useState(false);
  const tokenRef = useRef(null);
  const autoRetriedRef = useRef(false);

  useEffect(() => {
    let active = true;
    autoRetriedRef.current = false;
    const cached = photo ? sourceCache.get(cacheKey) : null;
    // Keep showing the cached photo while refreshing; only blank when the
    // photo itself changed to something we have never loaded.
    setSource(cached || null);
    setFailed(false);
    setLoading(Boolean(photo) && !cached);
    setSessionExpired(false);
    if (photo) storageService.getToken().then(token => {
      if (!active) return;
      tokenRef.current = token || null;
      if (!token) {
        if (!cached) {
          setFailed(true);
          setSessionExpired(true);
        }
        setLoading(false);
        return;
      }
      const photoSource = createNativePassportPhotoSource(photo, token, API_BASE_URL);
      if (!photoSource) {
        if (!cached) setFailed(true);
        setLoading(false);
        return;
      }
      sourceCache.set(cacheKey, photoSource);
      setSource(photoSource);
    }).catch(() => {
      if (active) {
        if (!cached) setFailed(true);
        setLoading(false);
      }
    });
    return () => { active = false; };
  }, [photo, retry, cacheKey]);

  // If the image failed with a stale token (e.g. the session was refreshed
  // after this source was built), rebuild once with the current token
  // instead of leaving initials until the user taps.
  const handleError = useCallback(async () => {
    setLoading(false);
    if (!autoRetriedRef.current && photo) {
      autoRetriedRef.current = true;
      try {
        const token = await storageService.getToken();
        if (token && token !== tokenRef.current) {
          tokenRef.current = token;
          const photoSource = createNativePassportPhotoSource(photo, token, API_BASE_URL);
          if (photoSource) {
            sourceCache.set(cacheKey, photoSource);
            setSource(photoSource);
            setFailed(false);
            setSessionExpired(false);
            return;
          }
        }
      } catch {
        // Fall through to the failed/tap-to-retry state.
      }
    }
    setFailed(true);
    setSessionExpired(false);
  }, [photo, cacheKey]);

  // Coming back to the foreground is when a refreshed session / restored
  // network is most likely; retry a failed avatar then.
  useEffect(() => {
    if (!failed || !photo) return undefined;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setRetry((current) => current + 1);
    });
    return () => subscription.remove();
  }, [failed, photo]);

  const content = (
    <>
      {source && !failed ? (
        <Image
          source={source}
          style={StyleSheet.absoluteFillObject}
          resizeMode="cover"
          onLoadStart={() => setLoading(true)}
          onLoad={() => setLoading(false)}
          onError={handleError}
          accessible={false}
        />
      ) : (
        <AppText style={[styles.initial, { fontSize: size * 0.4 }]}>
          {String(user?.full_name || user?.name || 'U').trim().charAt(0).toUpperCase()}
        </AppText>
      )}
      {loading ? <ActivityIndicator size="small" color={colors.white} /> : null}
    </>
  );

  const avatarStyle = [styles.avatar, { width: size, height: size, borderRadius: size / 2 }];

  // Headers wrap the avatar in their own profile button; nested touchables
  // would fight over the press, so callers can ask for a plain view.
  if (!interactive) {
    return <View style={avatarStyle}>{content}</View>;
  }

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
      style={avatarStyle}
    >
      {content}
    </TouchableOpacity>
  );
}
const styles = StyleSheet.create({ avatar: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.navySoft }, initial: { color: colors.white, fontFamily: typography.bold } });
