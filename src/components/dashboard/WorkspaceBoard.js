import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import React, { useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { colors, radius, typography, typeScale } from '../../theme';
import { useTourTarget } from '../tour/TourTarget';
import AppText from '../common/AppText';
import { useTour } from '../../context/TourContext';
import useUnreadActivity from '../../hooks/useUnreadActivity';
import {
  DashboardSearch,
  DashboardSearchRegistrar,
  useDashboardSearchItem,
  useHasDashboardSearchProvider,
} from './DashboardSearch';

const t = (value) => (typeof value === 'string' ? ui(value) : value);

const stableKey = (item, groupTitle, index) =>
  String(item?.id ?? item?.key ?? item?.tourTarget ?? `${groupTitle}-${item?.label ?? 'item'}-${index}`);

const WorkspaceCard = ({ item, groupTitle }) => {
  useInterfaceLanguage();
  const { unreadMessages } = useUnreadActivity();
  const messageBadge = item.unreadBadge === 'messages' ? unreadMessages : 0;
  const tourTargetProps = useTourTarget(item.tourTarget, {
    label: item.label,
    onAction: item.onPress,
    padding: 6,
    radius: 12,
  });
  // Findable from this dashboard's search; tapping the result opens the
  // same details as tapping the card (audit item 7).
  useDashboardSearchItem({
    label: item.label,
    subLabels: [groupTitle, ...(item.subLabels || [])],
    aliases: item.aliases,
    icon: item.icon,
    onPress: item.onPress,
    id: item.id ?? item.tourTarget,
    destination: item.destination ?? item.id ?? item.tourTarget,
  });
  const Container = item.onPress ? TouchableOpacity : View;

  return (
    <Container
      {...tourTargetProps}
      accessibilityRole={item.onPress ? 'button' : undefined}
      accessibilityLabel={item.onPress ? ui("{value0}: {value1}", {value0: (t(groupTitle)), value1: (t(item.label))}) : undefined}
      activeOpacity={0.85}
      onPress={item.onPress}
      style={styles.card}
    >
      <Icon name={item.icon} size={18} color={item.tint || colors.blue} />
      {messageBadge > 0 && <View style={styles.badge}><AppText minFontSize={11} style={styles.badgeText}>{messageBadge > 99 ? '99+' : messageBadge}</AppText></View>}
      <AppText minFontSize={12} style={styles.cardLabel} numberOfLines={2}>
        {t(item.label)}
      </AppText>
    </Container>
  );
};

// Shared shortcut board used by every dashboard: workspaces grouped by the job
// they belong to, one tappable card each. When the board is long it shows the
// first maxVisibleCards cards in sequence (across groups, in order) and
// "More" reveals 8 more at a time — never everything at once (audit item 8).
// A board with only a handful of cards is never collapsed.
const WorkspaceBoard = ({
  groups = [],
  collapsible = true,
  // Kept for caller compatibility; the sequence count below supersedes the
  // old whole-groups reveal.
  visibleGroups = 1,
  maxVisibleCards = 6,
}) => {
  useInterfaceLanguage();
  const [visibleCount, setVisibleCount] = useState(maxVisibleCards);
  const hasSearchProvider = useHasDashboardSearchProvider();

  const { walkthroughVisible, steps, currentStep } = useTour();
  const tourTarget = walkthroughVisible ? steps[currentStep]?.targetId : null;
  const flatItems = groups.flatMap((group) => group.items || []);
  const totalCards = flatItems.length;
  const shouldCollapse = collapsible && totalCards > maxVisibleCards;
  // A tour step pointing at a card beyond the cut reveals up to that card.
  const tourIndex = tourTarget
    ? flatItems.findIndex((item) => item.tourTarget === tourTarget)
    : -1;
  const effectiveVisible = tourIndex >= 0
    ? Math.max(visibleCount, tourIndex + 1)
    : visibleCount;
  const shownCount = shouldCollapse
    ? Math.min(effectiveVisible, totalCards)
    : totalCards;
  const hasMore = shouldCollapse && shownCount < totalCards;
  void visibleGroups;

  // Walk the groups in order, spending the visible budget card by card.
  let remaining = shownCount;
  const shownGroups = groups
    .map((group) => {
      const items = (group.items || []).slice(0, Math.max(0, remaining));
      remaining -= items.length;
      return { ...group, items };
    })
    .filter((group) => group.items.length > 0);

  return (
    <View>
      {/* Outside DashboardScreen there is no registry, so the board offers
          its own current-screen search over its own cards only. */}
      {!hasSearchProvider ? (
        <DashboardSearch
          items={flatItems.map((item, index) => ({
            id: item.id ?? item.tourTarget ?? stableKey(item, 'workspace', index),
            destination: item.destination ?? item.id ?? item.tourTarget,
            label: item.label,
            subLabels: item.subLabels,
            aliases: item.aliases,
            icon: item.icon,
            onPress: item.onPress,
          }))}
        />
      ) : null}
      {hasSearchProvider
        ? groups.flatMap((group) => (group.items || []).map((item) => ({ group, item })))
            .slice(shownCount)
            .map(({ group, item }, index) => (
            <DashboardSearchRegistrar
              key={`search-${stableKey(item, group.title, shownCount + index)}`}
              item={{
                label: item.label,
                subLabels: [group.title, ...(item.subLabels || [])],
                aliases: item.aliases,
                icon: item.icon,
                onPress: item.onPress,
                id: item.id ?? item.tourTarget,
                destination: item.destination ?? item.id ?? item.tourTarget,
              }}
            />
          ))
        : null}
      {shownGroups.map((group) => (
        <View key={group.id ?? group.title} style={styles.group}>
          <View style={styles.groupHeader}>
            {group.icon ? <Icon name={group.icon} size={16} color={colors.blue} /> : null}
            <AppText style={styles.groupTitle}>{t(group.title)}</AppText>
          </View>
          <View style={styles.grid}>
            {group.items.map((item, index) => (
              <WorkspaceCard
                key={stableKey(item, group.title, index)}
                item={item}
                groupTitle={group.title}
              />
            ))}
          </View>
        </View>
      ))}
      {hasMore ? (
        <TouchableOpacity
          accessibilityLabel={ui('More')}
          accessibilityRole="button"
          onPress={() => setVisibleCount((count) => count + 8)}
          style={styles.moreButton}
        >
          <AppText style={styles.moreButtonText}>{ui('More')}</AppText>
          <Icon name="chevron-down" size={17} color={colors.blue} />
        </TouchableOpacity>
      ) : shouldCollapse && visibleCount > maxVisibleCards ? (
        <TouchableOpacity
          accessibilityLabel={ui('Show less')}
          accessibilityRole="button"
          onPress={() => setVisibleCount(maxVisibleCards)}
          style={styles.moreButton}
        >
          <AppText style={styles.moreButtonText}>{ui('Show less')}</AppText>
          <Icon name="chevron-up" size={17} color={colors.blue} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  group: {
    marginBottom: 14,
  },
  groupHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 7,
    marginBottom: 8,
  },
  groupTitle: {
    color: '#0f172a',
    fontFamily: typography.bold,
    fontSize: typeScale.sm,
    lineHeight: 20,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  card: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#e2e8f0',
    borderRadius: 12,
    borderWidth: 1,
    gap: 6,
    justifyContent: 'center',
    minHeight: 70,
    paddingHorizontal: 8,
    paddingVertical: 9,
    width: '31.5%',
  },
  cardLabel: {
    color: '#334155',
    fontFamily: typography.medium,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  badge: { position: 'absolute', right: 6, top: 5, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: '#dc2626', paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  moreButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 48, borderRadius: radius.md, backgroundColor: colors.surfaceBlue, marginBottom: 14 },
  moreButtonText: { color: colors.blue, fontFamily: typography.semibold, fontSize: 14 },
});

export default WorkspaceBoard;
