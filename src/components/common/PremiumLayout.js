import React from 'react';
import {ActivityIndicator,
  FlatList,
  ScrollView,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  View,} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { colors, radius, shadows, typography, typeScale } from '../../theme';

import AppText from '../../components/common/AppText';
import { formatDisplayValue } from '../../utils/display';
export const formatNaira = (value, fallback = '—') => {
  if (value === null || value === undefined || value === '') return fallback;
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return `₦${numeric.toLocaleString()}`;
};

export const PremiumScreen = ({ children, contentStyle, scroll = true, statusBarStyle = 'dark-content', scrollRef, keyboardShouldPersistTaps }) => {
  const Content = scroll ? ScrollView : View;

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <StatusBar barStyle={statusBarStyle} backgroundColor={colors.surface} />
      <Content
        ref={scroll ? scrollRef : undefined}
        style={styles.screen}
        contentContainerStyle={scroll ? [styles.content, contentStyle] : undefined}
        keyboardShouldPersistTaps={scroll ? keyboardShouldPersistTaps : undefined}
        showsVerticalScrollIndicator={false}
      >
        {scroll ? children : <View style={[styles.content, contentStyle]}>{children}</View>}
      </Content>
    </SafeAreaView>
  );
};

export const PremiumCenter = ({ icon, title, message, loading = false, tone = 'info', actionLabel, onAction }) => {
  const iconColor = tone === 'success' ? colors.success : tone === 'danger' ? colors.danger : colors.blue;

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.surface} />
      <View style={styles.center}>
        {loading ? (
          <ActivityIndicator size="large" color={colors.blue} />
        ) : icon ? (
          <View style={[styles.centerIcon, { backgroundColor: `${iconColor}14` }]}>
            <Icon name={icon} size={42} color={iconColor} />
          </View>
        ) : null}
        {title ? <AppText style={styles.centerTitle}>{title}</AppText> : null}
        {message ? <AppText style={styles.centerMessage}>{message}</AppText> : null}
        {actionLabel && onAction ? (
          <TouchableOpacity
            accessibilityRole="button"
            activeOpacity={0.86}
            style={styles.primaryButton}
            onPress={onAction}
          >
            <AppText style={styles.primaryButtonText}>{actionLabel}</AppText>
          </TouchableOpacity>
        ) : null}
      </View>
    </SafeAreaView>
  );
};

export const PremiumPageHeader = ({eyebrow,title,subtitle,actions}) => (
  <View style={{gap:7,marginBottom:8}}>
    {eyebrow?<AppText style={{color:colors.blue,fontFamily:typography.semibold,fontSize:typeScale.compact,letterSpacing:0.8,textTransform:'uppercase'}}>{eyebrow}</AppText>:null}
    <AppText accessibilityRole="header" style={{color:colors.ink,fontFamily:typography.bold,fontSize:typeScale.xl,lineHeight:29}}>{title}</AppText>
    {subtitle?<AppText style={{color:colors.muted,fontFamily:typography.regular,fontSize:typeScale.reading,lineHeight:22}}>{subtitle}</AppText>:null}
    {actions?<View style={{flexDirection:'row',flexWrap:'wrap',gap:8,marginTop:4}}>{actions}</View>:null}
  </View>
);

export const PremiumHero = ({ eyebrow, title, subtitle, icon = 'sparkles-outline', right, variant }) => (
  <View style={[styles.hero, variant === 'account' && styles.accountHero]}>
    <View style={styles.heroTop}>
      <View style={styles.heroIcon}>
        <Icon name={icon} size={24} color={colors.gold} />
      </View>
      {right}
    </View>
    {eyebrow ? <AppText style={styles.eyebrow}>{eyebrow}</AppText> : null}
    <AppText accessibilityRole="header" style={styles.heroTitle}>{title}</AppText>
    {subtitle ? <AppText style={styles.heroSubtitle}>{subtitle}</AppText> : null}
  </View>
);

export const PremiumCard = ({ children, style }) => (
  <View style={[styles.card, style]}>{children}</View>
);

export const PremiumSectionTitle = ({ title, subtitle }) => (
  <View style={styles.sectionHeading}>
    <AppText style={styles.sectionTitle}>{title}</AppText>
    {subtitle ? <AppText style={styles.sectionSubtitle}>{subtitle}</AppText> : null}
  </View>
);

export const InfoRow = ({ icon, label, value, valueStyle }) => (
  <View style={styles.infoRow}>
    {icon ? (
      <View style={styles.infoIcon}>
        <Icon name={icon} size={16} color={colors.blue} />
      </View>
    ) : null}
    <View style={styles.infoCopy}>
      <AppText style={styles.infoLabel}>{label}</AppText>
      <AppText style={[styles.infoValue, valueStyle]}>{formatDisplayValue(value) || '—'}</AppText>
    </View>
  </View>
);

export const PremiumButton = ({
  title,
  onPress,
  disabled = false,
  loading = false,
  variant = 'primary',
  icon,
  style,
}) => {
  const isDanger = variant === 'danger';
  const isGhost = variant === 'ghost';
  const isSecondary = variant === 'secondary';
  const isGold = variant === 'gold';
  const contentColor = isGold ? colors.accountNavy : isGhost ? colors.danger : isSecondary ? colors.blue : colors.white;

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityState={{ busy: loading, disabled: disabled || loading }}
      activeOpacity={0.86}
      disabled={disabled || loading}
      onPress={onPress}
      style={[
        styles.button,
        isDanger && styles.buttonDanger,
        isGhost && styles.buttonGhost,
        isSecondary && styles.buttonSecondary,
        isGold && styles.accountButton,
        (disabled || loading) && styles.buttonDisabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={contentColor} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={18} color={contentColor} /> : null}
          <AppText style={[
            styles.buttonText,
            isGhost && styles.buttonTextDanger,
            isSecondary && styles.buttonTextSecondary,
            isGold && styles.accountButtonText,
          ]}>{title}</AppText>
        </>
      )}
    </TouchableOpacity>
  );
};

export const StatusPill = ({ label, color = colors.muted }) => (
  <View style={[styles.statusPill, { backgroundColor: `${color}18`, borderColor: `${color}45` }]}>
    <AppText style={[styles.statusText, { color }]}>{formatDisplayValue(label || 'Pending').replace(/_/g, ' ')}</AppText>
  </View>
);

export const EmptyPanel = ({ title = 'Nothing here yet', message, icon = 'file-tray-outline' }) => (
  <PremiumCard style={styles.emptyPanel}>
    <View style={styles.emptyIcon}>
      <Icon name={icon} size={24} color={colors.blue} />
    </View>
    <AppText style={styles.emptyTitle}>{title}</AppText>
    {message ? <AppText style={styles.emptyMessage}>{message}</AppText> : null}
  </PremiumCard>
);

export const PremiumListScreen = ({
  data,
  renderItem,
  keyExtractor,
  header,
  emptyTitle,
  emptyMessage,
  emptyIcon,
  refreshing = false,
  onRefresh,
  onEndReached,
  onEndReachedThreshold,
  ListFooterComponent,
}) => (
  <SafeAreaView edges={['top']} style={styles.safeArea}>
    <StatusBar barStyle="dark-content" backgroundColor={colors.surface} />
    <FlatList
      data={data}
      keyExtractor={keyExtractor}
      renderItem={renderItem}
      style={styles.screen}
      contentContainerStyle={styles.listContent}
      showsVerticalScrollIndicator={false}
      refreshing={refreshing}
      onRefresh={onRefresh}
      onEndReached={onEndReached}
      onEndReachedThreshold={onEndReachedThreshold}
      ListHeaderComponent={header}
      ListFooterComponent={ListFooterComponent}
      ListEmptyComponent={
        <EmptyPanel title={emptyTitle} message={emptyMessage} icon={emptyIcon} />
      }
    />
  </SafeAreaView>
);

const styles = StyleSheet.create({
  accountHero: {
    backgroundColor: colors.accountNavy,
    borderTopColor: colors.accountGold,
    borderTopWidth: 3,
  },
  accountButton: { backgroundColor: colors.accountGold },
  accountButtonText: { color: colors.accountNavy },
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
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 28,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
  },
  centerIcon: {
    alignItems: 'center',
    borderRadius: 30,
    height: 60,
    justifyContent: 'center',
    marginBottom: 16,
    width: 60,
  },
  centerTitle: {
    color: colors.ink,
    fontFamily: typography.semibold,
    fontSize: typeScale.xl,
    lineHeight: 29,
    textAlign: 'center',
  },
  centerMessage: {
    color: colors.text,
    fontFamily: typography.regular,
    fontSize: typeScale.reading,
    lineHeight: 21,
    marginTop: 8,
    textAlign: 'center',
  },
  hero: {
    backgroundColor: colors.navy,
    borderRadius: radius.lg,
    marginBottom: 14,
    overflow: 'hidden',
    padding: 18,
    ...shadows.soft,
  },
  heroTop: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  heroIcon: {
    alignItems: 'center',
    backgroundColor: colors.navySoft,
    borderRadius: 15,
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  eyebrow: {
    color: colors.gold,
    fontFamily: typography.semibold,
    fontSize: typeScale.xs,
    lineHeight: 18,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  heroTitle: {
    color: colors.white,
    fontFamily: typography.semibold,
    fontSize: typeScale.xl,
    lineHeight: 29,
    marginTop: 7,
  },
  heroSubtitle: {
    color: '#B9C9E5',
    fontFamily: typography.regular,
    fontSize: typeScale.reading,
    lineHeight: 21,
    marginTop: 7,
  },
  card: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: 10,
    padding: 14,
    ...shadows.soft,
  },
  sectionHeading: {
    marginBottom: 10,
    marginTop: 4,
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
    marginTop: 3,
  },
  infoRow: {
    alignItems: 'flex-start',
    borderBottomColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: 11,
    paddingVertical: 11,
  },
  infoIcon: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBlue,
    borderRadius: 10,
    height: 32,
    justifyContent: 'center',
    width: 32,
  },
  infoCopy: {
    flex: 1,
  },
  infoLabel: {
    color: colors.muted,
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
    textTransform: 'uppercase',
  },
  infoValue: {
    color: colors.ink,
    fontFamily: typography.semibold,
    fontSize: typeScale.sm,
    lineHeight: 20,
    marginTop: 3,
  },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: colors.blue,
    borderRadius: radius.md,
    marginTop: 20,
    minHeight: 48,
    paddingHorizontal: 22,
    paddingVertical: 10,
  },
  primaryButtonText: {
    textAlign: 'center',
    color: colors.white,
    fontFamily: typography.semibold,
    fontSize: typeScale.sm,
    lineHeight: 20,
  },
  button: {
    alignItems: 'center',
    backgroundColor: colors.blue,
    borderRadius: radius.md,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  buttonDanger: {
    backgroundColor: colors.danger,
  },
  buttonGhost: {
    backgroundColor: colors.white,
    borderColor: colors.danger,
    borderWidth: 1,
  },
  buttonSecondary: {
    backgroundColor: colors.surfaceBlue,
    borderColor: `${colors.blue}22`,
    borderWidth: 1,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    flexShrink: 1,
    textAlign: 'center',
    color: colors.white,
    fontFamily: typography.semibold,
    fontSize: typeScale.sm,
    lineHeight: 20,
  },
  buttonTextDanger: {
    color: colors.danger,
  },
  buttonTextSecondary: {
    color: colors.blue,
  },
  statusPill: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  statusText: {
    fontFamily: typography.bold,
    fontSize: typeScale.xs,
    lineHeight: 18,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  emptyPanel: {
    alignItems: 'center',
    paddingVertical: 28,
  },
  emptyIcon: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBlue,
    borderRadius: 22,
    height: 44,
    justifyContent: 'center',
    marginBottom: 10,
    width: 44,
  },
  emptyTitle: {
    color: colors.ink,
    fontFamily: typography.bold,
    fontSize: typeScale.base,
    lineHeight: 24,
    textAlign: 'center',
  },
  emptyMessage: {
    color: colors.muted,
    fontFamily: typography.regular,
    fontSize: typeScale.reading,
    lineHeight: 22,
    marginTop: 4,
    textAlign: 'center',
  },
});
