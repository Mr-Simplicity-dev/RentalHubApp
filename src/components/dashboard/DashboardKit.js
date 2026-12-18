import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import React, { useState } from 'react';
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
import BrandLogoMark from '../brand/BrandLogoMark';
import AnimatedCount from './AnimatedCount';
import {
  DashboardSearchBar,
  DashboardSearchProvider,
  DashboardSearchRegistrar,
  useDashboardSearchItem,
} from './DashboardSearch';

// Labels arriving from screens may be raw English or already translated;
// ui() passes unknown/already-translated text through unchanged, so wrapping
// every displayed label here enforces translation without double-translating
// (audit item 13). Names are the exception and are rendered as given.
const t = (value) => (typeof value === 'string' ? ui(value) : value);

// Stable list keys: prefer an explicit id/key/tourTarget over the label,
// which can repeat or change with language (audit item 9).
const stableKey = (item, index) =>
  String(item?.id ?? item?.key ?? item?.tourTarget ?? `${item?.label ?? 'item'}-${index}`);

// A badge of 0 is a real count and stays visible (audit item 12).
const hasBadge = (badge) => badge != null && badge !== '';

// Fit-all-phones: on shorter phones the dashboard zones compact so the
// main view (top/status/main actions/alert/grid) fits without scrolling.
// Touch targets stay >=48dp via hitSlop/min sizes where it matters.
const useCompactHeight = () => useWindowDimensions().height < 760;

// "More" reveals the next few in sequence, never everything at once
// (audit items 8-9). Shared by MainActions and ServiceGrid here and
// mirrored in WorkspaceBoard.
export const MoreButton = ({ expanded, onPress }) => {
  useInterfaceLanguage();
  const { hitSlop } = useAccessibilityPreferences();
  return (
    <TouchableOpacity
      accessibilityLabel={expanded ? ui('Show less') : ui('More')}
      accessibilityRole="button"
      hitSlop={hitSlop}
      onPress={onPress}
      style={styles.moreButton}
    >
      <AppText style={styles.moreButtonText}>
        {expanded ? ui('Show less') : ui('More')}
      </AppText>
      <Icon
        name={expanded ? 'chevron-up' : 'chevron-down'}
        size={17}
        color={colors.blue}
      />
    </TouchableOpacity>
  );
};
export const DashboardScreen = ({
  children,
  refreshing = false,
  onRefresh,
  contentContainerStyle,
  keyboardShouldPersistTaps = 'handled',
  // Extra current-screen search entries ({ id, label, subLabels, aliases,
  // icon, onPress }) for cards that do not register themselves. Cards from
  // this kit and WorkspaceBoard register automatically; the search only ever
  // covers this dashboard, with no API or global fallback (audit item 7).
  searchItems = [],
  showSearch = true,
  // Offline/stale labelling: when the screen is showing a cached snapshot,
  // pass its savedAt so the data is never presented as live.
  lastUpdatedAt = null,
  isStale = false,
}) => {
  useInterfaceLanguage();
  const { reduceMotion } = useAccessibilityPreferences();
  const tourScroll = useTourScrollController({ animated: !reduceMotion });

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <DashboardSearchProvider extraItems={searchItems}>
      {showSearch ? <DashboardSearchBar inset /> : null}
      {isStale || lastUpdatedAt ? (
        <View style={styles.staleBanner} accessibilityRole="alert">
          <Icon name="cloud-offline-outline" size={16} color="#92400E" />
          <AppText style={styles.staleText}>
            {lastUpdatedAt
              ? ui('Last updated {value0}. Showing saved information until connection returns.', {
                  value0: new Date(lastUpdatedAt).toLocaleString(),
                })
              : ui('Showing saved information until connection returns.')}
          </AppText>
        </View>
      ) : null}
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
      </DashboardSearchProvider>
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
        <BrandLogoMark size={44} />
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
      <AppText minFontSize={11} style={[styles.eyebrow, { fontSize: 11 }]}>{t(eyebrow)}</AppText>
      <AppText accessibilityRole="header" style={[styles.heroTitle, { fontSize: 24, lineHeight: 30 }]}>{title}</AppText>
      <AppText style={[styles.heroSubtitle, { fontSize: 13, lineHeight: 20 }]}>{t(subtitle)}</AppText>
    </View>
  );
};

export const MetricGrid = ({ children, tourTarget, tourLabel = 'Dashboard metrics' }) => {
  useInterfaceLanguage();
  const tourTargetProps = useTourTarget(tourTarget, {
    label: ui(tourLabel),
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
  // Findable in this dashboard's search (opening the same details as the
  // canonical entrance) without becoming a second tappable entrance.
  searchOnPress,
  tourTarget,
  id,
  destination,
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
  useDashboardSearchItem({ label, icon, onPress: onPress || searchOnPress, id, destination: destination ?? id ?? tourTarget });

  return (
    <Container
      {...tourTargetProps}
      accessibilityLabel={onPress ? t(label) : undefined}
      accessibilityRole={onPress ? 'button' : undefined}
      hitSlop={onPress ? hitSlop : undefined}
      style={[styles.metricCard, singleColumn && styles.metricCardWide]}
      onPress={onPress}
    >
      <View style={[styles.metricIcon, { backgroundColor: `${color}16` }]}>
        <Icon name={icon} size={17} color={color} />
      </View>
      <AppText minFontSize={12} style={[styles.metricLabel, { fontSize: 12 }]}>{t(label)}</AppText>
      <AnimatedCount value={value} style={[styles.metricValue, { fontSize: 19 }]} />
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
        <AppText accessibilityRole="header" style={[styles.sectionTitle, { fontSize: 17 }]}>{t(title)}</AppText>
        {subtitle ? <AppText minFontSize={12} style={[styles.sectionSubtitle, { fontSize: 12, lineHeight: 18 }]}>{t(subtitle)}</AppText> : null}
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
  id,
  destination,
  disabled = false,
}) => { useInterfaceLanguage(); return (<ActionRowInner
    title={title}
    subtitle={subtitle}
    icon={icon}
    onPress={onPress}
    badge={badge}
    tourTarget={tourTarget}
    id={id}
    destination={destination}
    disabled={disabled}
  />); };

const ActionRowInner = ({ title, subtitle, icon, onPress, badge, tourTarget, id, destination, disabled = false }) => {
  useInterfaceLanguage();
  const { hitSlop } = useAccessibilityPreferences();
  const tourTargetProps = useTourTarget(tourTarget, {
    label: title,
    onAction: onPress,
    padding: 6,
    radius: radius.md,
  });

  useDashboardSearchItem({
    label: title,
    subLabels: subtitle ? [subtitle] : [],
    icon,
    onPress: disabled ? undefined : onPress,
    id,
    destination: destination ?? id ?? tourTarget,
  });
  const Container = onPress ? TouchableOpacity : View;

  return (
    <Container
      {...tourTargetProps}
      accessibilityLabel={onPress ? ui("{value0}{value1}", {value0: (t(title)), value1: (subtitle ? `. ${t(subtitle)}` : '')}) : undefined}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={onPress ? { disabled } : undefined}
      disabled={disabled}
      hitSlop={onPress ? hitSlop : undefined}
      style={[styles.actionRow, disabled && styles.actionRowDisabled]}
      onPress={onPress}
    >
      <View style={styles.actionIcon}>
        <Icon name={icon} size={19} color={colors.blue} />
      </View>
      <View style={styles.actionCopy}>
        <View style={styles.actionTitleRow}>
          <AppText style={[styles.actionTitle, { fontSize: 14 }]}>{t(title)}</AppText>
          {hasBadge(badge) ? <AppText minFontSize={11} style={[styles.actionBadge, { fontSize: 11 }]}>{t(badge)}</AppText> : null}
        </View>
        {subtitle ? <AppText minFontSize={12} style={[styles.actionSubtitle, { fontSize: 12, lineHeight: 18 }]}>{t(subtitle)}</AppText> : null}
      </View>
      {onPress ? <Icon name="chevron-forward" size={18} color={colors.muted} /> : null}
    </Container>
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
        <AppText style={[styles.noticeTitle, warning && styles.noticeTitleWarning, { fontSize: 13 }]}>{t(title)}</AppText>
        <AppText minFontSize={12} style={[styles.noticeMessage, warning && styles.noticeMessageWarning, { fontSize: 12, lineHeight: 18 }]}>{t(message)}</AppText>
      </View>
    </View>
  );
};


// --- Reference-style design system (Amana RentalHub colours) ---

// Only money is masked (audit item 10). A side counts as sensitive when the
// caller says so (sensitive / leftSensitive / rightSensitive), otherwise it
// is inferred from a currency value or a money label — so a count such as
// Marketing's "Captured" is always visible, while "Commission balance" /
// "Available Balance" stay hidden until the eye is tapped. Note "Commissions"
// (a count of commission records) deliberately does not match.
const MONEY_LABEL = /\b(balance|withdraw\w*|savings|earnings|revenue|payout\w*|wallet|income|amount due|total paid)\b/i;
const MONEY_VALUE = /[₦$£€]|\b(NGN|USD|GBP|EUR)\b/;
const isMoneyLike = (label, value) =>
  MONEY_VALUE.test(String(value ?? '')) || MONEY_LABEL.test(String(label ?? ''));

export const StatusCard = ({
  name,
  meta,
  leftLabel,
  leftValue,
  rightLabel,
  rightValue,
  footer,
  onPress,
  onRightPress,
  // Hero labels stay findable in this dashboard's search and open the same
  // details as the canonical entrance, while the hero itself is not a
  // second tappable entrance (one destination, one entrance).
  searchOnPress,
  onRightSearchPress,
  tourTarget,
  sensitive,
  leftSensitive,
  rightSensitive,
}) => {
  useInterfaceLanguage();
  const compact = useCompactHeight();
  const [hidden, setHidden] = useState(true);
  const leftIsSensitive = leftSensitive ?? sensitive ?? isMoneyLike(leftLabel, leftValue);
  const rightIsSensitive = rightSensitive ?? sensitive ?? isMoneyLike(rightLabel, rightValue);
  const anySensitive = leftIsSensitive || (Boolean(rightLabel) && rightIsSensitive);
  const tourTargetProps = useTourTarget(tourTarget, { label: name, padding: 8, radius: radius.lg });

  // Both labels are findable from this dashboard's search (e.g. "Captured");
  // tapping a result opens the same details as tapping the card.
  useDashboardSearchItem({
    label: leftLabel,
    subLabels: [meta].filter(Boolean),
    onPress: onPress || searchOnPress,
    id: tourTarget ? `${tourTarget}-left` : undefined,
    destination: tourTarget ? `${tourTarget}-left` : undefined,
  });
  useDashboardSearchItem({
    label: rightLabel,
    subLabels: [meta].filter(Boolean),
    onPress: onRightPress || onRightSearchPress || onPress || searchOnPress,
    id: tourTarget ? `${tourTarget}-right` : undefined,
    destination: tourTarget ? `${tourTarget}-right` : undefined,
  });

  const renderValue = (value, isSensitive) => (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      {isSensitive && hidden ? (
        <AppText style={styles.statusValue}>{'***'}</AppText>
      ) : (
        // A missing count is a real 0; a missing money figure stays "—"
        // rather than inventing a zero balance.
        <AnimatedCount
          value={value}
          fallback={isSensitive ? '—' : '0'}
          style={styles.statusValue}
        />
      )}
    </View>
  );

  const cardHandler = onPress || onRightPress;
  const Container = cardHandler ? TouchableOpacity : View;

  return (
    <Container
      {...tourTargetProps}
      accessibilityLabel={cardHandler ? `${name ? `${name}: ` : ''}${t(leftLabel)}` : undefined}
      accessibilityRole={cardHandler ? 'button' : undefined}
      activeOpacity={0.9}
      onPress={cardHandler}
      style={[styles.statusCard, compact && styles.statusCardCompact]}
    >
      <View style={styles.statusTop}>
        <BrandLogoMark size={26} />
        <AppText numberOfLines={1} style={styles.statusName}>{name}</AppText>
        {meta ? <AppText style={styles.statusMeta}>{t(meta)}</AppText> : null}
      </View>
      <View style={styles.statusRow}>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <AppText style={styles.statusLabel}>{t(leftLabel)}</AppText>
            {anySensitive ? (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={hidden ? ui('Show balance') : ui('Hide balance')}
                accessibilityState={{ selected: !hidden }}
                onPress={() => setHidden((v) => !v)}
                style={styles.eyeBtn}
              >
                <Icon name={hidden ? 'eye-off-outline' : 'eye-outline'} size={18} color="#E6F4EA" />
              </TouchableOpacity>
            ) : null}
          </View>
          <View style={{ minHeight: compact ? 34 : 48, justifyContent: 'center' }}>
            {renderValue(leftValue, leftIsSensitive)}
          </View>
        </View>
        {rightLabel ? (
          <View style={{ flex: 1 }}>
            <AppText style={styles.statusLabel}>{t(rightLabel)}</AppText>
            {onRightPress ? (
              <TouchableOpacity
                accessibilityLabel={t(rightLabel)}
                accessibilityRole="button"
                onPress={onRightPress}
                style={{ minHeight: compact ? 34 : 48, justifyContent: 'center' }}
              >
                {renderValue(rightValue, rightIsSensitive)}
              </TouchableOpacity>
            ) : (
              <View style={{ minHeight: compact ? 34 : 48, justifyContent: 'center' }}>
                {renderValue(rightValue, rightIsSensitive)}
              </View>
            )}
          </View>
        ) : null}
      </View>
      {footer ? <View style={styles.statusFooter}><AppText style={styles.statusFooterText}>{t(footer)}</AppText></View> : null}
    </Container>
  );
};

const MainActionItem = ({ action: a }) => {
  useInterfaceLanguage();
  const compact = useCompactHeight();
  const tourTargetProps = useTourTarget(a.tourTarget, { label: a.label, onAction: a.onPress, padding: 6, radius: radius.md });
  useDashboardSearchItem({
    label: a.label,
    subLabels: a.subLabels,
    aliases: a.aliases,
    icon: a.icon,
    onPress: a.onPress,
    id: a.id ?? a.tourTarget,
    destination: a.destination ?? a.id ?? a.tourTarget,
  });
  const Container = a.onPress ? TouchableOpacity : View;
  return (
    <Container {...tourTargetProps} accessibilityRole={a.onPress ? 'button' : undefined} accessibilityLabel={a.onPress ? (hasBadge(a.badge) ? `${t(a.label)}, ${a.badge}` : t(a.label)) : undefined} accessibilityState={{ selected: !!a.selected }} onPress={a.onPress} style={[styles.mainAction, compact && styles.mainActionCompact]}>
      <View style={[styles.mainCircle, compact && styles.mainCircleCompact, { backgroundColor: a.color || colors.blue }, a.selected && styles.mainCircleSelected]}>
        <Icon name={a.icon} size={compact ? 22 : 26} color={colors.white} />
        {hasBadge(a.badge) ? <View style={styles.hotBadge}><AppText style={styles.hotBadgeText}>{a.badge}</AppText></View> : null}
      </View>
      <AppText numberOfLines={2} style={styles.mainLabel}>{t(a.label)}</AppText>
    </Container>
  );
};

// First row of 4, then "More" reveals 8 more at a time in sequence; nothing
// past the 4th action is silently dropped any more (audit item 9).
export const MainActions = ({ actions = [] }) => {
  useInterfaceLanguage();
  const [visibleCount, setVisibleCount] = useState(4);
  if (!actions.length) return null;
  const shown = actions.slice(0, visibleCount);
  const hasMore = visibleCount < actions.length;
  return (
    <View style={styles.mainActionsWrap}>
      <View style={styles.mainActions}>
        {shown.map((a, index) => <MainActionItem key={stableKey(a, index)} action={a} />)}
      </View>
      {actions.slice(visibleCount).map((a, index) => (
        <DashboardSearchRegistrar
          key={`search-${stableKey(a, visibleCount + index)}`}
          item={{ label: a.label, subLabels: a.subLabels, aliases: a.aliases, icon: a.icon, onPress: a.onPress, id: a.id ?? a.tourTarget, destination: a.destination ?? a.id ?? a.tourTarget }}
        />
      ))}
      {hasMore ? (
        <MoreButton onPress={() => setVisibleCount((count) => count + 8)} />
      ) : visibleCount > 4 ? (
        <MoreButton expanded onPress={() => setVisibleCount(4)} />
      ) : null}
    </View>
  );
};

export const AlertBanner = ({ title, icon = 'alert-circle-outline', onPress, id, destination }) => {
  useInterfaceLanguage();
  const compact = useCompactHeight();
  useDashboardSearchItem({ label: title, icon, onPress, id, destination: destination ?? id });
  if (!title) return null;
  const Container = onPress ? TouchableOpacity : View;
  return (
    <Container
      accessibilityLabel={onPress ? t(title) : undefined}
      accessibilityRole={onPress ? 'button' : undefined}
      activeOpacity={0.9}
      onPress={onPress}
      style={[styles.alertBanner, compact && styles.alertBannerCompact]}
    >
      <Icon name={icon} size={22} color="#B45309" />
      <AppText style={styles.alertTitle}>{t(title)}</AppText>
      {onPress ? (
        <View style={styles.goBtn}><AppText style={styles.goText}>{ui('GO')}</AppText></View>
      ) : null}
    </Container>
  );
};

const ServiceGridItem = ({ service: s }) => {
  useInterfaceLanguage();
  const compact = useCompactHeight();
  const tourTargetProps = useTourTarget(s.tourTarget, { label: s.label, onAction: s.onPress, padding: 6, radius: radius.md });
  useDashboardSearchItem({
    label: s.label,
    subLabels: s.subLabels,
    aliases: s.aliases,
    icon: s.icon,
    onPress: s.onPress,
    id: s.id ?? s.tourTarget,
    destination: s.destination ?? s.id ?? s.tourTarget,
  });
  const Container = s.onPress ? TouchableOpacity : View;
  return (
    <Container {...tourTargetProps} accessibilityRole={s.onPress ? 'button' : undefined} accessibilityLabel={s.onPress ? (hasBadge(s.badge) ? `${t(s.label)}, ${s.badge}` : t(s.label)) : undefined} accessibilityState={{ selected: !!s.selected }} onPress={s.onPress} style={[styles.serviceItem, compact && styles.serviceItemCompact]}>
      <View style={[styles.serviceIcon, compact && styles.serviceIconCompact, s.selected && styles.serviceIconSelected]}>
        <Icon name={s.icon} size={compact ? 20 : 24} color={colors.navy} />
        {hasBadge(s.badge) ? <View style={styles.serviceBadge}><AppText style={styles.serviceBadgeText}>{s.badge}</AppText></View> : null}
      </View>
      <AppText numberOfLines={2} style={styles.serviceLabel}>{t(s.label)}</AppText>
    </Container>
  );
};

// First 8 services, then "More" reveals 8 more at a time in sequence
// (audit item 9).
export const ServiceGrid = ({ services = [] }) => {
  useInterfaceLanguage();
  const [visibleCount, setVisibleCount] = useState(8);
  if (!services.length) return null;
  const shown = services.slice(0, visibleCount);
  const hasMore = visibleCount < services.length;
  return (
    <View style={styles.serviceCard}>
      <View style={styles.serviceGrid}>
        {shown.map((s, index) => <ServiceGridItem key={stableKey(s, index)} service={s} />)}
      </View>
      {services.slice(visibleCount).map((s, index) => (
        <DashboardSearchRegistrar
          key={`search-${stableKey(s, visibleCount + index)}`}
          item={{ label: s.label, subLabels: s.subLabels, aliases: s.aliases, icon: s.icon, onPress: s.onPress, id: s.id ?? s.tourTarget, destination: s.destination ?? s.id ?? s.tourTarget }}
        />
      ))}
      {hasMore ? (
        <MoreButton onPress={() => setVisibleCount((count) => count + 8)} />
      ) : visibleCount > 8 ? (
        <MoreButton expanded onPress={() => setVisibleCount(8)} />
      ) : null}
    </View>
  );
};

export const PromoCard = ({ title, subtitle, actionLabel, onPress, id, destination }) => {
  useInterfaceLanguage();
  const compact = useCompactHeight();
  useDashboardSearchItem({
    label: title,
    subLabels: subtitle ? [subtitle] : [],
    aliases: actionLabel ? [actionLabel] : [],
    onPress,
    id,
    destination: destination ?? id,
  });
  const Container = onPress ? TouchableOpacity : View;
  return (
    <Container
      accessibilityLabel={onPress ? t(title) : undefined}
      accessibilityRole={onPress ? 'button' : undefined}
      activeOpacity={0.9}
      onPress={onPress}
      style={[styles.promoCard, compact && styles.promoCardCompact]}
    >
      <View style={{ flex: 1 }}>
        <AppText accessibilityRole="header" style={styles.promoTitle}>{t(title)}</AppText>
        {subtitle ? <AppText style={styles.promoSub}>{t(subtitle)}</AppText> : null}
      </View>
      {actionLabel ? (
        <View style={styles.promoBtn}><AppText style={styles.promoBtnText}>{t(actionLabel)}</AppText></View>
      ) : null}
    </Container>
  );
};

const styles = StyleSheet.create({
  staleBanner: {
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    flexDirection: 'row',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 10,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  staleText: {
    color: '#78350F',
    flex: 1,
    fontFamily: typography.semibold,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  actionRowDisabled: { opacity: 0.55 },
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
  metricChevron: { position: 'absolute', right: 10, top: 12 },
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

  statusCard:{backgroundColor:colors.navy,borderTopColor:colors.gold,borderTopWidth:3,borderRadius:20,padding:16,marginBottom:14,...shadows.soft},
  statusTop:{flexDirection:'row',alignItems:'center',gap:8,marginBottom:12},
  statusName:{flex:1,color:colors.white,fontFamily:typography.bold,fontSize:15},
  statusMeta:{color:colors.gold,fontFamily:typography.semibold,fontSize:13},
  statusRow:{flexDirection:'row',gap:12},
  statusLabel:{color:'#E6F4EA',fontFamily:typography.regular,fontSize:13},
  statusValue:{color:colors.white,fontFamily:typography.bold,fontSize:19},
  eyeBtn:{minHeight:48,minWidth:48,alignItems:'center',justifyContent:'center'},
  statusFooter:{backgroundColor:'#E6F4EA',borderRadius:12,padding:12,marginTop:8},
  statusFooterText:{color:colors.navy,fontFamily:typography.semibold,fontSize:13},
  mainActionsWrap:{marginBottom:14},
  mainActions:{flexDirection:'row',flexWrap:'wrap'},
  mainAction:{width:'25%',alignItems:'center',minHeight:96,marginBottom:8},
  mainCircle:{width:64,height:64,borderRadius:32,alignItems:'center',justifyContent:'center'},
  mainCircleSelected:{borderWidth:3,borderColor:colors.gold},
  mainLabel:{color:colors.ink,fontFamily:typography.medium,fontSize:13,marginTop:8,textAlign:'center'},
  hotBadge:{position:'absolute',top:-6,right:-10,backgroundColor:colors.danger,borderRadius:999,paddingHorizontal:7,paddingVertical:2},
  hotBadgeText:{color:colors.white,fontFamily:typography.bold,fontSize:11},
  alertBanner:{flexDirection:'row',alignItems:'center',gap:10,backgroundColor:'#FFF7D6',borderRadius:16,padding:12,marginBottom:14,minHeight:64},
  alertTitle:{flex:1,color:colors.ink,fontFamily:typography.bold,fontSize:14},
  goBtn:{backgroundColor:colors.success,borderRadius:999,minHeight:48,minWidth:64,alignItems:'center',justifyContent:'center',paddingHorizontal:16},
  goText:{color:colors.white,fontFamily:typography.bold,fontSize:14},
  serviceCard:{backgroundColor:colors.white,borderRadius:20,padding:14,marginBottom:14,...shadows.soft},
  serviceGrid:{flexDirection:'row',flexWrap:'wrap'},
  serviceItem:{width:'25%',alignItems:'center',minHeight:92,paddingVertical:8},
  serviceIcon:{width:52,height:52,borderRadius:26,backgroundColor:colors.surfaceBlue,alignItems:'center',justifyContent:'center'},
  serviceIconSelected:{borderWidth:3,borderColor:colors.success,backgroundColor:'#E6F4EA'},
  serviceLabel:{color:colors.ink,fontFamily:typography.medium,fontSize:12,textAlign:'center',marginTop:6},
  serviceBadge:{position:'absolute',top:-8,right:-14,backgroundColor:colors.danger,borderRadius:999,paddingHorizontal:6,paddingVertical:2},
  serviceBadgeText:{color:colors.white,fontFamily:typography.bold,fontSize:10},
  promoCard:{flexDirection:'row',alignItems:'center',gap:12,backgroundColor:'#EAF6EE',borderRadius:20,padding:16,marginBottom:14},
  promoTitle:{color:colors.ink,fontFamily:typography.bold,fontSize:16},
  promoSub:{color:colors.muted,fontFamily:typography.regular,fontSize:13,marginTop:4},
  promoBtn:{backgroundColor:colors.success,borderRadius:999,minHeight:48,minWidth:72,alignItems:'center',justifyContent:'center',paddingHorizontal:18},
  promoBtnText:{color:colors.white,fontFamily:typography.bold,fontSize:14},
  promoActionText:{color:colors.navy,fontFamily:typography.semibold,fontSize:13},
  statusCardCompact:{padding:12,marginBottom:10},
  mainActionCompact:{minHeight:78,marginBottom:4},
  mainCircleCompact:{width:52,height:52,borderRadius:26},
  alertBannerCompact:{minHeight:54,padding:10,marginBottom:10},
  serviceItemCompact:{minHeight:76,paddingVertical:5},
  serviceIconCompact:{width:44,height:44,borderRadius:22},
  promoCardCompact:{padding:12,marginBottom:10},
  moreButton:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:4,minHeight:48,borderRadius:radius.md,backgroundColor:colors.surfaceBlue,marginTop:4},
  moreButtonText:{color:colors.blue,fontFamily:typography.semibold,fontSize:14},
  noticeMessageWarning: {
    color: '#B45309',
  },
});
