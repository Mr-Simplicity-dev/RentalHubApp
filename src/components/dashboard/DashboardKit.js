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


// --- Reference-style design system (RentalHub colours) ---
export const StatusCard = ({ name, meta, leftLabel, leftValue, rightLabel, rightValue, footer, onPress, tourTarget }) => {
  useInterfaceLanguage();
  const [hidden, setHidden] = useState(true);
  const show = (v) => (hidden ? '***' : String(v ?? '—'));
  const tourTargetProps = useTourTarget(tourTarget, { label: name, padding: 8, radius: radius.lg });
  return (
    <View {...tourTargetProps} style={styles.statusCard}>
      <View style={styles.statusTop}>
        <Icon name="home-outline" size={18} color={colors.gold} />
        <AppText numberOfLines={1} style={styles.statusName}>{name}</AppText>
        {meta ? <AppText style={styles.statusMeta}>{meta}</AppText> : null}
      </View>
      <View style={styles.statusRow}>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <AppText style={styles.statusLabel}>{leftLabel}</AppText>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel={hidden ? ui('Show balance') : ui('Hide balance')} accessibilityState={{ selected: !hidden }} onPress={() => setHidden((v) => !v)} style={styles.eyeBtn}>
              <Icon name={hidden ? 'eye-off-outline' : 'eye-outline'} size={18} color="#E6F4EA" />
            </TouchableOpacity>
          </View>
          <TouchableOpacity accessibilityRole="button" onPress={onPress} style={{ minHeight: 48, justifyContent: 'center' }}>
            <AppText style={styles.statusValue}>{show(leftValue)} ›</AppText>
          </TouchableOpacity>
        </View>
        {rightLabel ? (
          <View style={{ flex: 1 }}>
            <AppText style={styles.statusLabel}>{rightLabel}</AppText>
            <View style={{ minHeight: 48, justifyContent: 'center' }}><AppText style={styles.statusValue}>{show(rightValue)} ›</AppText></View>
          </View>
        ) : null}
      </View>
      {footer ? <View style={styles.statusFooter}><AppText style={styles.statusFooterText}>{footer}</AppText></View> : null}
    </View>
  );
};
const MainActionItem = ({ action: a }) => {
  useInterfaceLanguage();
  const tourTargetProps = useTourTarget(a.tourTarget, { label: a.label, onAction: a.onPress, padding: 6, radius: radius.md });
  return (
    <TouchableOpacity {...tourTargetProps} accessibilityRole="button" accessibilityLabel={a.badge ? `${a.label}, ${a.badge}` : a.label} accessibilityState={{ selected: !!a.selected }} onPress={a.onPress} style={styles.mainAction}>
      <View style={[styles.mainCircle, { backgroundColor: a.color || colors.blue }, a.selected && styles.mainCircleSelected]}>
        <Icon name={a.icon} size={26} color={colors.white} />
        {a.badge ? <View style={styles.hotBadge}><AppText style={styles.hotBadgeText}>{a.badge}</AppText></View> : null}
      </View>
      <AppText numberOfLines={1} style={styles.mainLabel}>{a.label}</AppText>
    </TouchableOpacity>
  );
};
export const MainActions = ({ actions = [] }) => {
  useInterfaceLanguage();
  return (
    <View style={styles.mainActions}>
      {actions.slice(0, 4).map((a) => <MainActionItem key={a.label} action={a} />)}
    </View>
  );
};
export const AlertBanner = ({ title, icon = 'alert-circle-outline', onPress }) => {
  useInterfaceLanguage();
  if (!title) return null;
  return (
    <View style={styles.alertBanner}>
      <Icon name={icon} size={22} color="#B45309" />
      <AppText style={styles.alertTitle}>{title}</AppText>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={ui('Go')} onPress={onPress} style={styles.goBtn}>
        <AppText style={styles.goText}>{ui('GO')}</AppText>
      </TouchableOpacity>
    </View>
  );
};
const ServiceGridItem = ({ service: s }) => {
  useInterfaceLanguage();
  const tourTargetProps = useTourTarget(s.tourTarget, { label: s.label, onAction: s.onPress, padding: 6, radius: radius.md });
  return (
    <TouchableOpacity {...tourTargetProps} accessibilityRole="button" accessibilityLabel={s.badge ? `${s.label}, ${s.badge}` : s.label} accessibilityState={{ selected: !!s.selected }} onPress={s.onPress} style={styles.serviceItem}>
      <View style={[styles.serviceIcon, s.selected && styles.serviceIconSelected]}>
        <Icon name={s.icon} size={24} color={colors.navy} />
        {s.badge ? <View style={styles.serviceBadge}><AppText style={styles.serviceBadgeText}>{s.badge}</AppText></View> : null}
      </View>
      <AppText numberOfLines={2} style={styles.serviceLabel}>{s.label}</AppText>
    </TouchableOpacity>
  );
};
export const ServiceGrid = ({ services = [] }) => {
  useInterfaceLanguage();
  if (!services.length) return null;
  return (
    <View style={styles.serviceCard}>
      <View style={styles.serviceGrid}>
        {services.map((s) => <ServiceGridItem key={s.label} service={s} />)}
      </View>
    </View>
  );
};
export const PromoCard = ({ title, subtitle, actionLabel, onPress }) => {
  useInterfaceLanguage();
  return (
    <View style={styles.promoCard}>
      <View style={{ flex: 1 }}>
        <AppText accessibilityRole="header" style={styles.promoTitle}>{title}</AppText>
        {subtitle ? <AppText style={styles.promoSub}>{subtitle}</AppText> : null}
      </View>
      {actionLabel ? (
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={actionLabel} onPress={onPress} style={styles.promoBtn}>
          <AppText style={styles.promoBtnText}>{actionLabel}</AppText>
        </TouchableOpacity>
      ) : null}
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
  mainActions:{flexDirection:'row',justifyContent:'space-between',marginBottom:14},
  mainAction:{flex:1,alignItems:'center',minHeight:96},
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
  noticeMessageWarning: {
    color: '#B45309',
  },
});
