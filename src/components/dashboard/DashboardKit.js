import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import React from 'react';
import {RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions, View,} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { colors, radius, shadows, typography, typeScale } from '../../theme';
import { useAccessibilityPreferences } from '../../hooks/useAccessibilityPreferences';
import { useTourTarget } from '../tour/TourTarget';
import {
  TourScrollProvider,
  useTourScrollController,
} from '../tour/TourScrollContext';

import AppText from '../../components/common/AppText';
export const DashboardScreen = ({
  children,
  refreshing = false,
  onRefresh,
  contentContainerStyle,
  keyboardShouldPersistTaps,
}) => {
  useInterfaceLanguage();
  const { reduceMotion } = useAccessibilityPreferences();
  const tourScroll = useTourScrollController({ animated: !reduceMotion });

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <TourScrollProvider controller={tourScroll}>
        <ScrollView
          ref={tourScroll.scrollRef}
          style={styles.screen}
          contentContainerStyle={[styles.content, contentContainerStyle]}
          onScroll={tourScroll.onScroll}
          scrollEventThrottle={16}
          keyboardShouldPersistTaps={keyboardShouldPersistTaps}
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={colors.blue}
                colors={[colors.blue]}
              />
            ) : undefined
          }
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      </TourScrollProvider>
    </SafeAreaView>
  );
};

export const DashboardHero = ({
  eyebrow,
  title,
  subtitle,
  icon = 'grid-outline',
  onRefresh,
  headerRight,
  tourTarget,
}) => {
  useInterfaceLanguage();
  const { hitSlop } = useAccessibilityPreferences();
  const tourTargetProps = useTourTarget(tourTarget, {
    label: title,
    padding: 8,
    radius: radius.lg,
  });

  return (
    <View {...tourTargetProps} style={styles.hero}>
      <View style={styles.heroTop}>
        <View style={styles.heroIcon}>
          <Icon name={icon} size={23} color={colors.gold} />
        </View>
        <View style={styles.heroActions}>
          {headerRight}
          {onRefresh ? (
            <TouchableOpacity
              accessibilityLabel={ui("Refresh dashboard")}
              accessibilityRole="button"
              hitSlop={hitSlop}
              style={styles.refreshButton}
              onPress={onRefresh}
            >
              <Icon name="refresh" size={19} color={colors.white} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
      <AppText minFontSize={11} style={[styles.eyebrow, { fontSize: 11 }]}>{eyebrow}</AppText>
      <AppText accessibilityRole="header" style={[styles.heroTitle, { fontSize: 24, lineHeight: 30 }]}>{title}</AppText>
      <AppText style={[styles.heroSubtitle, { fontSize: 13, lineHeight: 20 }]}>{subtitle}</AppText>
    </View>
  );
};

export const MetricGrid = ({ children, tourTarget, tourLabel = 'Dashboard metrics' }) => {
  useInterfaceLanguage();
  const tourTargetProps = useTourTarget(tourTarget, {
    label: tourLabel,
    padding: 8,
    radius: radius.md,
  });

  return <View {...tourTargetProps} style={styles.metricGrid}>{children}</View>;
};

export const MetricCard = ({
  label,
  value,
  icon = 'analytics-outline',
  color = colors.blue,
  onPress,
  tourTarget,
}) => {
  useInterfaceLanguage();
  const Container = onPress ? TouchableOpacity : View;
  const { width, fontScale } = useWindowDimensions();
  const singleColumn = width / Math.max(1, fontScale || 1) < 300;
  const { hitSlop } = useAccessibilityPreferences();
  const tourTargetProps = useTourTarget(tourTarget, {
    label,
    onAction: onPress,
    padding: 6,
    radius: radius.md,
  });

  return (
    <Container
      {...tourTargetProps}
      accessibilityRole={onPress ? 'button' : undefined}
      hitSlop={onPress ? hitSlop : undefined}
      style={[styles.metricCard, singleColumn && styles.metricCardWide]}
      onPress={onPress}
    >
      <View style={[styles.metricIcon, { backgroundColor: `${color}16` }]}>
        <Icon name={icon} size={17} color={color} />
      </View>
      <AppText minFontSize={12} style={[styles.metricLabel, { fontSize: 12 }]}>{label}</AppText>
      <AppText style={[styles.metricValue, { fontSize: 19 }]}>{value}</AppText>
    </Container>
  );
};

export const DashboardSection = ({ title, subtitle, children, tourTarget }) => {
  useInterfaceLanguage();
  const tourTargetProps = useTourTarget(tourTarget, {
    label: title,
    padding: 8,
    radius: radius.md,
  });

  return (
    <View style={styles.section}>
      <View {...tourTargetProps}>
        <AppText accessibilityRole="header" style={[styles.sectionTitle, { fontSize: 17 }]}>{title}</AppText>
        {subtitle ? <AppText minFontSize={12} style={[styles.sectionSubtitle, { fontSize: 12, lineHeight: 18 }]}>{subtitle}</AppText> : null}
      </View>
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
};

export const ActionRow = ({
  title,
  subtitle,
  icon = 'arrow-forward-circle-outline',
  onPress,
  badge,
  tourTarget,
}) => { useInterfaceLanguage(); return (<ActionRowInner
    title={title}
    subtitle={subtitle}
    icon={icon}
    onPress={onPress}
    badge={badge}
    tourTarget={tourTarget}
  />); };

const ActionRowInner = ({ title, subtitle, icon, onPress, badge, tourTarget }) => {
  useInterfaceLanguage();
  const { hitSlop } = useAccessibilityPreferences();
  const tourTargetProps = useTourTarget(tourTarget, {
    label: title,
    onAction: onPress,
    padding: 6,
    radius: radius.md,
  });

  return (
    <TouchableOpacity
      {...tourTargetProps}
      accessibilityLabel={ui("{value0}{value1}", {value0: (title), value1: (subtitle ? `. ${subtitle}` : '')})}
      accessibilityRole="button"
      hitSlop={hitSlop}
      style={styles.actionRow}
      onPress={onPress}
    >
      <View style={styles.actionIcon}>
        <Icon name={icon} size={19} color={colors.blue} />
      </View>
      <View style={styles.actionCopy}>
        <View style={styles.actionTitleRow}>
          <AppText style={[styles.actionTitle, { fontSize: 14 }]}>{title}</AppText>
          {badge ? <AppText minFontSize={11} style={[styles.actionBadge, { fontSize: 11 }]}>{badge}</AppText> : null}
        </View>
        {subtitle ? <AppText minFontSize={12} style={[styles.actionSubtitle, { fontSize: 12, lineHeight: 18 }]}>{subtitle}</AppText> : null}
      </View>
      <Icon name="chevron-forward" size={18} color={colors.muted} />
    </TouchableOpacity>
  );
};

export const DashboardNotice = ({ title, message, variant = 'info', tourTarget }) => {
  useInterfaceLanguage();
  const warning = variant === 'warning';
  const tourTargetProps = useTourTarget(tourTarget, {
    label: title,
    padding: 6,
    radius: radius.md,
  });

  return (
    <View {...tourTargetProps} style={[styles.notice, warning && styles.noticeWarning]}>
      <Icon
        name={warning ? 'alert-circle-outline' : 'information-circle-outline'}
        size={21}
        color={warning ? '#92400E' : colors.blue}
      />
      <View style={styles.noticeCopy}>
        <AppText style={[styles.noticeTitle, warning && styles.noticeTitleWarning, { fontSize: 13 }]}>{title}</AppText>
        <AppText minFontSize={12} style={[styles.noticeMessage, warning && styles.noticeMessageWarning, { fontSize: 12, lineHeight: 18 }]}>{message}</AppText>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  screen: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 28,
  },
  hero: {
    backgroundColor: colors.navy,
    borderTopColor: colors.gold,
    borderTopWidth: 3,
    borderRadius: radius.lg,
    padding: 18,
    marginBottom: 14,
    ...shadows.soft,
  },
  heroTop: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  heroActions: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  heroIcon: {
    alignItems: 'center',
    backgroundColor: colors.navySoft,
    borderRadius: 14,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  refreshButton: {
    alignItems: 'center',
    backgroundColor: colors.navySoft,
    borderRadius: 22,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  eyebrow: {
    color: colors.gold,
    fontFamily: typography.semibold,
    fontSize: typeScale.xs,
    lineHeight: 18,
    letterSpacing: 0.8,
  },
  heroTitle: {
    color: colors.white,
    fontFamily: typography.semibold,
    fontSize: typeScale.xl,
    lineHeight: 32,
    marginTop: 7,
  },
  heroSubtitle: {
    color: '#B9C9E5',
    fontFamily: typography.regular,
    fontSize: typeScale.reading,
    lineHeight: 22,
    marginTop: 7,
  },
  metricGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 6,
  },
  metricCard: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    minHeight: 98,
    padding: 12,
    width: '48%',
  },
  metricIcon: {
    alignItems: 'center',
    borderRadius: 10,
    height: 30,
    justifyContent: 'center',
    marginBottom: 8,
    width: 30,
  },
  metricCardWide: { width: '100%' },
  metricLabel: {
    color: colors.muted,
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  metricValue: {
    color: colors.ink,
    fontFamily: typography.bold,
    fontSize: typeScale.xl,
    lineHeight: 26,
    marginTop: 3,
  },
  section: {
    marginTop: 16,
  },
  sectionTitle: {
    color: colors.ink,
    fontFamily: typography.semibold,
    fontSize: typeScale.md,
    lineHeight: 26,
  },
  sectionSubtitle: {
    color: colors.muted,
    fontFamily: typography.regular,
    fontSize: typeScale.reading,
    lineHeight: 22,
    marginTop: 4,
  },
  sectionBody: {
    gap: 9,
    marginTop: 9,
  },
  actionRow: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    minHeight: 62,
    padding: 11,
  },
  actionIcon: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBlue,
    borderRadius: 12,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  actionCopy: {
    flex: 1,
    minWidth: 0,
    marginStart: 10,
    marginEnd: 7,
  },
  actionTitleRow: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  actionTitle: {
    color: colors.ink,
    flexShrink: 1,
    fontFamily: typography.semibold,
    fontSize: typeScale.sm,
    lineHeight: 20,
  },
  actionSubtitle: {
    color: colors.muted,
    fontFamily: typography.regular,
    fontSize: typeScale.reading,
    lineHeight: 22,
    marginTop: 3,
  },
  actionBadge: {
    backgroundColor: colors.surfaceBlue,
    borderRadius: radius.pill,
    color: colors.blue,
    fontFamily: typography.semibold,
    fontSize: 13,
    marginLeft: 8,
    overflow: 'hidden',
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  notice: {
    alignItems: 'flex-start',
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    padding: 13,
  },
  noticeWarning: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  noticeCopy: {
    flex: 1,
    marginLeft: 10,
  },
  noticeTitle: {
    color: colors.blue,
    fontFamily: typography.bold,
    fontSize: typeScale.reading,
    lineHeight: 22,
  },
  noticeTitleWarning: {
    color: '#92400E',
  },
  noticeMessage: {
    color: colors.text,
    fontFamily: typography.regular,
    fontSize: typeScale.reading,
    lineHeight: 22,
    marginTop: 4,
  },
  noticeMessageWarning: {
    color: '#B45309',
  },
});
