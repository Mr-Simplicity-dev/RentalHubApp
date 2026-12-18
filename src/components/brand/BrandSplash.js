import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StatusBar, StyleSheet, View } from 'react-native';
import { colors, typography } from '../../theme';
import { useAccessibilityPreferences } from '../../hooks/useAccessibilityPreferences';
import BrandLogoMark from './BrandLogoMark';
import AppText from '../../components/common/AppText';

// Option B (approved 2026-12-18): deep-navy splash, real blue pin-house logo,
// Rental(white)Hub(blue) wordmark, gold swoosh, RENT • LIST • CONNECT,
// blue-green-gold loading track, faint skyline, © Amana RentalHub.
// Same props/behaviour: duration, showProgressPercent, fontsReady,
// reduce-motion respected. Shared React Native code: APK + iOS identical.
const LOADING_TRACK_WIDTH = 250;
const DEFAULT_DURATION_MS = 3200;
const SKYLINE = [46, 78, 58, 104, 70, 88, 52, 96, 64, 82, 48];

const BrandSplash = ({ duration = DEFAULT_DURATION_MS, showProgressPercent = false, fontsReady = true }) => {
  useInterfaceLanguage();
  const { reduceMotion } = useAccessibilityPreferences();
  const scale = useRef(new Animated.Value(1)).current;
  const loadingOpacity = useRef(new Animated.Value(0)).current;
  const progress = useRef(new Animated.Value(0)).current;
  const [progressPercent, setProgressPercent] = useState(0);

  useEffect(() => {
    const progressListener = showProgressPercent
      ? progress.addListener(({ value }) => {
          setProgressPercent(Math.max(0, Math.min(100, Math.round(value * 100))));
        })
      : null;
    if (reduceMotion) {
      scale.setValue(1);
      loadingOpacity.setValue(1);
      progress.setValue(1);
      if (showProgressPercent) setProgressPercent(100);
      return () => {
        if (progressListener) progress.removeListener(progressListener);
      };
    }
    if (showProgressPercent) setProgressPercent(0);
    progress.setValue(0);
    scale.setValue(0.97);
    loadingOpacity.setValue(0);
    const introAnimation = Animated.parallel([
      Animated.spring(scale, { toValue: 1, friction: 7, tension: 55, useNativeDriver: true }),
      Animated.sequence([
        Animated.delay(250),
        Animated.timing(loadingOpacity, {
          toValue: 1,
          duration: 450,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.timing(progress, {
        toValue: 1,
        duration,
        easing: Easing.out(Easing.quad),
        useNativeDriver: false,
      }),
    ]);
    introAnimation.start(({ finished }) => {
      if (finished && showProgressPercent) setProgressPercent(100);
    });
    return () => {
      introAnimation.stop();
      if (progressListener) progress.removeListener(progressListener);
      progress.stopAnimation();
    };
  }, [duration, loadingOpacity, progress, reduceMotion, scale, showProgressPercent]);

  const fillWidth = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, LOADING_TRACK_WIDTH],
  });

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={colors.navy} />
      <View style={styles.orbTop} pointerEvents="none" />
      <View style={styles.goldArc} pointerEvents="none" />
      <View style={styles.skyline} pointerEvents="none">
        {SKYLINE.map((height, index) => (
          <View key={index} style={[styles.skylineBlock, { height }]} />
        ))}
      </View>
      <Animated.View style={[styles.brand, { transform: [{ scale }] }]}>
        <BrandLogoMark size="lg" surface="dark" />
        {fontsReady ? (
          <>
            <AppText style={styles.wordmark} accessibilityLabel={ui('Amana RentalHub')} numberOfLines={1} adjustsFontSizeToFit>
              <AppText style={styles.wordmarkAmana}>Amana </AppText>Rental<AppText style={styles.wordmarkHub}>Hub</AppText>
            </AppText>
            <View style={styles.swoosh} />
            <AppText style={styles.tagline}>{ui('RENT • LIST • CONNECT')}</AppText>
          </>
        ) : null}
      </Animated.View>
      <Animated.View style={[styles.loadingPanel, { opacity: loadingOpacity }]}>
        <View style={styles.loadingTrack}>
          <Animated.View style={[styles.loadingFill, { width: fillWidth }]}>
            <View style={styles.fillBlue} />
            <View style={styles.fillGreen} />
            <View style={styles.fillGold} />
          </Animated.View>
        </View>
        {fontsReady ? (
          <AppText style={styles.loadingText}>
            {ui('Loading...')}
            {showProgressPercent ? ` ${progressPercent}%` : ''}
          </AppText>
        ) : null}
      </Animated.View>
      {fontsReady ? <AppText style={styles.copyright}>© Amana RentalHub</AppText> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { alignItems: 'center', backgroundColor: colors.navy, flex: 1, justifyContent: 'center', overflow: 'hidden' },
  orbTop: { backgroundColor: 'rgba(47, 128, 237, 0.20)', borderRadius: 190, height: 380, left: -170, position: 'absolute', top: -150, width: 380 },
  goldArc: { borderColor: 'rgba(255, 201, 40, 0.35)', borderRadius: 340, borderWidth: 1, height: 680, position: 'absolute', right: -430, top: -190, width: 680 },
  skyline: { alignItems: 'flex-end', bottom: 64, flexDirection: 'row', gap: 6, justifyContent: 'center', left: 0, opacity: 0.5, position: 'absolute', right: 0 },
  skylineBlock: { borderColor: 'rgba(155, 203, 255, 0.35)', borderTopLeftRadius: 3, borderTopRightRadius: 3, borderWidth: 1, width: 26 },
  brand: { alignItems: 'center', marginBottom: 72 },
  wordmark: { color: colors.white, fontFamily: typography.bold, fontSize: 36, letterSpacing: -1, lineHeight: 44, marginTop: 26 },
  wordmarkAmana: { color: colors.gold, fontFamily: typography.bold, fontSize: 36, letterSpacing: -1, lineHeight: 44 },
  wordmarkHub: { color: colors.blueBright, fontFamily: typography.bold, fontSize: 36, letterSpacing: -1, lineHeight: 44 },
  swoosh: { backgroundColor: colors.gold, borderRadius: 2, height: 3, marginTop: 2, transform: [{ rotate: '-2deg' }], width: 150 },
  tagline: { color: 'rgba(255, 255, 255, 0.78)', fontFamily: typography.medium, fontSize: 13, letterSpacing: 3.4, lineHeight: 19, marginTop: 14 },
  loadingPanel: { alignItems: 'center', bottom: 118, position: 'absolute', width: LOADING_TRACK_WIDTH },
  loadingTrack: { backgroundColor: 'rgba(255, 255, 255, 0.16)', borderRadius: 3, height: 5, overflow: 'hidden', width: '100%' },
  loadingFill: { borderRadius: 3, flexDirection: 'row', height: 5, overflow: 'hidden' },
  fillBlue: { backgroundColor: colors.blueBright, flex: 5 },
  fillGreen: { backgroundColor: colors.success, flex: 3 },
  fillGold: { backgroundColor: colors.gold, flex: 2 },
  loadingText: { color: 'rgba(255, 255, 255, 0.72)', fontFamily: typography.medium, fontSize: 13, lineHeight: 19, marginTop: 12, textAlign: 'center' },
  copyright: { bottom: 30, color: 'rgba(255, 255, 255, 0.55)', fontFamily: typography.regular, fontSize: 13, lineHeight: 18, position: 'absolute' },
});

export default BrandSplash;
