const recruitmentCopy = require('../../i18n/recruitmentCopy.cjs');
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Image,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import BrandLogoMark from '../../components/brand/BrandLogoMark';
import AppUpdateIndicator from '../../components/common/AppUpdateIndicator';
import LanguageDropdown from '../../components/common/LanguageDropdown';
import { useLanguage } from '../../context/LanguageContext';
import { colors, radius, shadows, typography } from '../../theme';
import AppText from '../../components/common/AppText';

const heroImage = require('../../../assets/brand/explore-hero.jpg');

// Option B (approved 2026-12-18): white welcome, navy curved header with
// logo + language pill, left-aligned headline, hero photo, blue Explore,
// outlined Create Account, Sign In with gold underline, Careers /
// Verify Staff cards. All existing routes preserved exactly:
// Explore->Home, Create Account->Register, Sign In->Login,
// Careers->Careers, Verify Staff->VerifyStaff. No duplicate entrances,
// no bouncing hint, no glowing border, no watermark. APK + iOS shared.
const WelcomeScreen = ({ navigation }) => {
  const { height } = useWindowDimensions();
  const { isRTL, t, language } = useLanguage();
  const careersCopy = recruitmentCopy[language] || recruitmentCopy.en;
  const compact = height < 760;
  // Fit-by-screen: fixed layout, no scrolling. The hero picture and the
  // breathing gaps absorb height differences; actions/cards/trust stay visible.
  const heroHeight = Math.max(84, Math.min(176, height - 580));
  const extraGap = Math.max(0, Math.min(14, (height - 736) / 6));
  const textDirection = isRTL ? 'rtl' : 'ltr';
  const contentOpacity = useRef(new Animated.Value(0)).current;
  const contentY = useRef(new Animated.Value(14)).current;
  const [reduceMotion, setReduceMotion] = useState(true);
  const navigatingRef = useRef(false);
  const navigateTimerRef = useRef(null);

  const navigateOnce = useCallback((routeName) => {
    if (navigatingRef.current) return;
    navigatingRef.current = true;
    navigation.navigate(routeName);
    if (navigateTimerRef.current) clearTimeout(navigateTimerRef.current);
    navigateTimerRef.current = setTimeout(() => {
      navigatingRef.current = false;
      navigateTimerRef.current = null;
    }, 700);
  }, [navigation]);

  useEffect(() => () => {
    if (navigateTimerRef.current) clearTimeout(navigateTimerRef.current);
  }, []);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => { if (active) setReduceMotion(value); })
      .catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => { active = false; subscription.remove(); };
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      contentOpacity.setValue(1);
      contentY.setValue(0);
      return;
    }
    Animated.parallel([
      Animated.timing(contentOpacity, { toValue: 1, duration: 450, useNativeDriver: true }),
      Animated.timing(contentY, { toValue: 0, duration: 450, useNativeDriver: true }),
    ]).start();
  }, [contentOpacity, contentY, reduceMotion]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="light-content" backgroundColor={colors.navy} />
      <View style={styles.screen}>
        <View style={styles.header}>
          <View style={styles.headerRow}>
            <View style={styles.brandRow}>
              <BrandLogoMark size={44} surface="dark" />
              <View style={styles.brandWordmark}>
                <AppText style={styles.brandAmana} numberOfLines={1}>Amana</AppText>
                <AppText style={styles.brandName} numberOfLines={1}>
                  Rental<AppText style={styles.brandHub}>Hub</AppText>
                </AppText>
              </View>
            </View>
            <View style={styles.languageWrap}>
              <LanguageDropdown tone="dark" compact />
            </View>
          </View>
          <View style={styles.headerSkyline} pointerEvents="none">
            {[22, 38, 28, 48, 34, 42, 26].map((h, i) => (
              <View key={i} style={[styles.headerSkylineBlock, { height: h }]} />
            ))}
          </View>
        </View>

        <Animated.View
          style={[
            styles.body,
            compact && styles.bodyCompact,
            { paddingBottom: 12 + extraGap },
            { opacity: contentOpacity, transform: [{ translateY: contentY }] },
          ]}
        >
          <AppText
            accessibilityRole="header"
            style={[styles.title, compact && styles.titleCompact, { writingDirection: textDirection }]}
          >
            {t('welcome.title')}
          </AppText>
          <AppText style={[styles.subtitle, { writingDirection: textDirection }]}>
            {t('welcome.subtitle')}
          </AppText>

          <View style={[styles.heroWrap, { height: heroHeight, marginTop: 12 + extraGap }]}>
            <Image source={heroImage} style={styles.heroImage} resizeMode="cover" />
            <View style={styles.heroDots} pointerEvents="none">
              <View style={[styles.heroDot, styles.heroDotActive]} />
              <View style={styles.heroDot} />
              <View style={styles.heroDot} />
            </View>
          </View>

          <AppUpdateIndicator variant="inline" />

          <TouchableOpacity
            accessibilityLabel={t('welcome.explore')}
            accessibilityRole="button"
            activeOpacity={0.88}
            onPress={() => navigateOnce('Home')}
            style={[styles.exploreButton, { marginTop: 12 + extraGap }]}
          >
            <AppText style={[styles.exploreText, { writingDirection: textDirection }]}>
              {t('welcome.explore')}
            </AppText>
            <View style={styles.exploreIcon}>
              <Icon name={isRTL ? 'arrow-back' : 'arrow-forward'} size={17} color={colors.white} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityLabel={t('welcome.createAccount')}
            accessibilityRole="button"
            activeOpacity={0.85}
            onPress={() => navigateOnce('Register')}
            style={[styles.createButton, { marginTop: 10 + extraGap }]}
          >
            <AppText style={[styles.createText, { writingDirection: textDirection }]}>
              {t('welcome.createAccount')}
            </AppText>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityLabel={t('welcome.signIn')}
            accessibilityRole="button"
            activeOpacity={0.8}
            onPress={() => navigateOnce('Login')}
            style={[styles.signInButton, { marginTop: 6 + extraGap }]}
          >
            <AppText style={[styles.signInText, { writingDirection: textDirection }]}>
              {t('welcome.signIn')}
            </AppText>
            <View style={styles.signInUnderline} />
          </TouchableOpacity>

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <AppText style={styles.dividerText}>or</AppText>
            <View style={styles.dividerLine} />
          </View>

          <View style={[styles.cardsRow, { marginTop: 10 + extraGap }]}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={language === 'en' ? 'Careers' : careersCopy.opportunities_title}
              activeOpacity={0.88}
              onPress={() => navigateOnce('Careers')}
              style={styles.card}
            >
              <Icon name="briefcase-outline" size={24} color={colors.navy} />
              <AppText
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                style={[styles.cardText, { writingDirection: textDirection }]}
              >
                {language === 'en' ? 'Careers' : careersCopy.opportunities_title}
              </AppText>
              <Icon
                name={isRTL ? 'chevron-back' : 'chevron-forward'}
                size={18}
                color={colors.muted}
                style={styles.cardChevron}
              />
            </TouchableOpacity>

            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Verify Staff"
              activeOpacity={0.88}
              onPress={() => navigateOnce('VerifyStaff')}
              style={styles.card}
            >
              <Icon name="shield-checkmark-outline" size={24} color={colors.navy} />
              <AppText
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                style={[styles.cardText, { writingDirection: textDirection }]}
              >
                Verify Staff
              </AppText>
              <Icon
                name={isRTL ? 'chevron-back' : 'chevron-forward'}
                size={18}
                color={colors.muted}
                style={styles.cardChevron}
              />
            </TouchableOpacity>
          </View>

          <View style={styles.trustRow}>
            <Icon name="shield-checkmark" size={15} color={colors.success} />
            <AppText style={[styles.trustText, { writingDirection: textDirection }]}>
              {t('welcome.trust')}
            </AppText>
          </View>
        </Animated.View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { backgroundColor: colors.white, flex: 1 },
  screen: { flex: 1 },
  header: {
    backgroundColor: colors.navy,
    borderBottomLeftRadius: 56,
    borderBottomRightRadius: 56,
    overflow: 'hidden',
    paddingBottom: 18,
    paddingHorizontal: 22,
    paddingTop: 8,
  },
  headerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  brandRow: { alignItems: 'center', flexDirection: 'row', gap: 10, flexShrink: 1 },
  brandWordmark: { flexShrink: 1 },
  brandAmana: { color: colors.gold, fontFamily: typography.bold, fontSize: 15, letterSpacing: 0.4, lineHeight: 19 },
  brandName: { color: colors.white, fontFamily: typography.bold, fontSize: 20, letterSpacing: -0.5, lineHeight: 25 },
  brandHub: { color: colors.blueBright, fontFamily: typography.bold, fontSize: 20, letterSpacing: -0.5, lineHeight: 25 },
  languageWrap: { flexShrink: 1, maxWidth: 168, minWidth: 132 },
  headerSkyline: {
    alignItems: 'flex-end',
    bottom: 0,
    flexDirection: 'row',
    gap: 5,
    justifyContent: 'flex-end',
    opacity: 0.55,
    position: 'absolute',
    right: 26,
  },
  headerSkylineBlock: {
    borderColor: 'rgba(155, 203, 255, 0.4)',
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
    borderWidth: 1,
    width: 18,
  },
  body: { flex: 1, paddingHorizontal: 24, paddingTop: 14 },
  bodyCompact: { paddingTop: 12 },
  title: {
    color: colors.navy,
    fontFamily: typography.bold,
    fontSize: 30,
    letterSpacing: -0.7,
    lineHeight: 36,
  },
  titleCompact: { fontSize: 27, lineHeight: 32 },
  subtitle: {
    color: colors.muted,
    fontFamily: typography.regular,
    fontSize: 14.5,
    lineHeight: 20,
    marginTop: 6,
  },
  heroWrap: {
    borderRadius: radius.lg,
    marginTop: 12,
    overflow: 'hidden',
    ...shadows.soft,
  },
  heroImage: { height: '100%', width: '100%' },
  heroDots: {
    alignSelf: 'center',
    bottom: 10,
    flexDirection: 'row',
    gap: 6,
    position: 'absolute',
  },
  heroDot: { backgroundColor: 'rgba(255,255,255,0.55)', borderRadius: 3, height: 6, width: 6 },
  heroDotActive: { backgroundColor: colors.blueBright, width: 18 },
  exploreButton: {
    alignItems: 'center',
    backgroundColor: colors.blue,
    borderRadius: radius.md,
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 12,
    minHeight: 54,
    paddingHorizontal: 52,
    position: 'relative',
    ...shadows.soft,
  },
  exploreText: { color: colors.white, fontFamily: typography.bold, fontSize: 16, lineHeight: 21, textAlign: 'center' },
  exploreIcon: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderRadius: 16,
    height: 32,
    justifyContent: 'center',
    position: 'absolute',
    right: 10,
    width: 32,
  },
  createButton: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.navy,
    borderRadius: radius.md,
    borderWidth: 1.2,
    justifyContent: 'center',
    marginTop: 10,
    minHeight: 52,
    paddingHorizontal: 20,
  },
  createText: { color: colors.navy, fontFamily: typography.bold, fontSize: 15.5, lineHeight: 21, textAlign: 'center' },
  signInButton: { alignItems: 'center', alignSelf: 'center', marginTop: 6, minHeight: 40, paddingHorizontal: 16, paddingTop: 6 },
  signInText: { color: colors.navy, fontFamily: typography.bold, fontSize: 15.5, lineHeight: 21 },
  signInUnderline: { backgroundColor: colors.gold, borderRadius: 2, height: 3, marginTop: 3, width: 44 },
  dividerRow: { alignItems: 'center', flexDirection: 'row', gap: 14, marginTop: 4 },
  dividerLine: { backgroundColor: colors.border, flex: 1, height: 1 },
  dividerText: { color: colors.muted, fontFamily: typography.medium, fontSize: 13, lineHeight: 18 },
  cardsRow: { flexDirection: 'row', gap: 12, marginTop: 10 },
  card: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBlue,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    flex: 1,
    flexDirection: 'row',
    gap: 10,
    minHeight: 62,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  cardText: {
    color: colors.navy,
    flex: 1,
    fontFamily: typography.semibold,
    fontSize: 14.5,
    lineHeight: 20,
  },
  cardChevron: {},
  trustRow: { alignItems: 'center', flexDirection: 'row', gap: 6, justifyContent: 'center', marginTop: 10 },
  trustText: { color: colors.muted, flexShrink: 1, fontFamily: typography.medium, fontSize: 13, lineHeight: 18 },
});

export default WelcomeScreen;
