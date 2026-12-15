import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import {ActivityIndicator,
  SectionList,
  RefreshControl,
  StyleSheet,
  TouchableOpacity,
  View,} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import { notificationService } from '../../services/notificationService';
import { syncAppIconBadge } from '../../services/appBadgeService';
import useUnreadActivity from '../../hooks/useUnreadActivity';
import { isPropertyRequestQueueNotification, openNotificationDestination, openNotificationLink } from '../../navigation/navigationRef';
import HeadphoneSupportButton from '../../components/calls/HeadphoneSupportButton';
import { colors, radius, typography, typeScale } from '../../theme';
import { getErrorMessage, pickList } from '../../utils/http';

import AppText from '../../components/common/AppText';
import AppTextInput from '../../components/common/AppTextInput';
import { getNotificationSections } from '../../utils/notificationSections.cjs';
const notificationVisual = (type = '') => {
  const value = String(type).toLowerCase();
  if (value === 'missed_call') return { icon: 'call-outline', color: colors.danger, bg: '#FFF0EF' };
  if (value.includes('payment')) return { icon: 'card-outline', color: '#8B5CF6', bg: '#F3EEFF' };
  if (value.includes('message')) return { icon: 'chatbubble-outline', color: colors.blue, bg: colors.surfaceBlue };
  if (value.includes('application')) return { icon: 'document-text-outline', color: '#D97706', bg: '#FFF7E6' };
  if (value.includes('verification')) return { icon: 'shield-checkmark-outline', color: colors.success, bg: '#EAF9F2' };
  return { icon: 'notifications-outline', color: colors.blue, bg: colors.surfaceBlue };
};

const NotificationsScreen = ({ navigation, route }) => {
  const { unreadMessages } = useUnreadActivity();
  const interfaceLanguage = useInterfaceLanguage();
  const [items, setItems] = useState([]);
  const [query, setQuery] = useState('');
  const searchLabel = ui('Search notifications');
  const isSearching = Boolean(query.trim());
  const sections = useMemo(
    () => getNotificationSections(items, query, interfaceLanguage, ui('Date unavailable')),
    [items, query, interfaceLanguage],
  );
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [historyRequest, setHistoryRequest] = useState(null);
  useEffect(() => { if (route?.params?.openMissedCalls) setHistoryRequest(route.params.openMissedCalls); }, [route?.params?.openMissedCalls]);
  const onHistoryViewed = useCallback(() => setItems(current => current.map(item =>
    (item.type || item.notification_type) === 'missed_call' ? { ...item, is_read: true } : item)), []);

  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation, interfaceLanguage]);

  const unreadCount = useMemo(
    () => items.filter((item) => !item.is_read).length,
    [items, interfaceLanguage]
  );

  const loadNotifications = async ({ refresh = false } = {}) => {
    refresh ? setRefreshing(true) : setLoading(true);
    try {
      const response = await notificationService.getNotifications();
      setItems(pickList(response, ['data', 'notifications']));
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: ui("Could not load notifications"),
        text2: getErrorMessage(error, ui("Please try again.")),
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const markOne = async (item) => {
    if (item.is_read || busyId) return;
    setBusyId(item.id);
    setItems((current) =>
      current.map((entry) => entry.id === item.id ? { ...entry, is_read: true } : entry)
    );
    try {
      await notificationService.markAsRead(item.id);
      void syncAppIconBadge('notification_marked_read').catch(() => {});
    } catch (error) {
      setItems((current) =>
        current.map((entry) => entry.id === item.id ? { ...entry, is_read: false } : entry)
      );
      Toast.show({
        type: 'error',
        text1: ui("Could not mark notification"),
        text2: getErrorMessage(error, ui("Please try again.")),
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleOpen = async (item) => {
    void markOne(item);
    const link = item.link || item.action_url || item.url;
    if ((item.type || item.notification_type) === 'missed_call') { setHistoryRequest(Date.now()); return; }
    const opensRequestQueue = isPropertyRequestQueueNotification(item);
    if (!link || opensRequestQueue) {
      if (openNotificationDestination(item)) return;
      if (opensRequestQueue) {
        Toast.show({ type: 'info', text1: ui("Property Requests is unavailable for this account.") });
        return;
      }
    }
    if (!link) return;
    try {
      const opened = await openNotificationLink(link);
      if (!opened) {
        Toast.show({
          type: 'error',
          text1: ui("Could not open this update"),
          text2: ui("Open it from the RentalHub website."),
        });
      }
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: ui("Could not open this update"),
        text2: getErrorMessage(error, ui("Please try again.")),
      });
    }
  };

  const markAll = async () => {
    if (!unreadCount) return;
    const previous = items;
    setItems((current) => current.map((item) => ({ ...item, is_read: true })));
    try {
      await notificationService.markAllAsRead();
      void syncAppIconBadge('notifications_marked_all_read').catch(() => {});
      Toast.show({ type: 'success', text1: ui("You’re all caught up") });
    } catch (error) {
      setItems(previous);
      Toast.show({
        type: 'error',
        text1: ui("Could not update notifications"),
        text2: getErrorMessage(error, ui("Please try again.")),
      });
    }
  };

  const removeOne = async (id) => {
    const previous = items;
    setItems((current) => current.filter((item) => item.id !== id));
    try {
      await notificationService.deleteNotification(id);
      void syncAppIconBadge('notification_deleted').catch(() => {});
    } catch (error) {
      setItems(previous);
      Toast.show({
        type: 'error',
        text1: ui("Could not delete notification"),
        text2: getErrorMessage(error, ui("Please try again.")),
      });
    }
  };

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity
          accessibilityLabel={ui("Go back")}
          onPress={() => navigation.goBack()}
          style={styles.backButton}>
          <Icon name="arrow-back" size={22} color={colors.navy} />
        </TouchableOpacity>
        <View style={styles.headerCopy}>
          <AppText style={styles.eyebrow}>{ui("UPDATES")}</AppText>
          <AppText accessibilityRole="header" style={styles.title}>{ui("Notifications")}</AppText>
        </View>
        <TouchableOpacity
          disabled={!unreadCount}
          accessibilityRole="button" onPress={markAll}
          style={styles.markAllButton}>
          <Icon name="checkmark-done" size={20} color={unreadCount ? colors.blue : colors.muted} />
        </TouchableOpacity>
      </View>

      <View style={styles.searchBar}>
        <Icon name="search-outline" size={19} color={colors.muted} />
        <AppTextInput
          accessibilityLabel={searchLabel}
          placeholder={searchLabel}
          value={query}
          onChangeText={setQuery}
          returnKeyType="search"
          autoCorrect={false}
          style={styles.searchInput}
        />
        {query.length > 0 && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={ui('Clear search')}
            onPress={() => setQuery('')}
            style={styles.clearSearch}>
            <Icon name="close-circle" size={20} color={colors.muted} />
          </TouchableOpacity>
        )}
      </View>

      <SectionList
        contentContainerStyle={[styles.list, !sections.length && styles.emptyList]}
        sections={sections}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        renderSectionHeader={({ section }) => (
          <AppText accessibilityRole="header" style={styles.dateHeading}>{section.title}</AppText>
        )}
        keyExtractor={(item) => String(item.id)}
        ListHeaderComponent={
          <>
          {unreadMessages > 0 && <TouchableOpacity accessibilityRole="button" onPress={() => openNotificationDestination({screen:'Messages'})} style={[styles.card, styles.cardUnread]}>
            <View style={[styles.itemIcon, { backgroundColor: colors.surfaceBlue }]}><Icon name="mail-unread-outline" size={20} color={colors.blue} /></View>
            <View style={styles.cardBody}><AppText style={styles.cardTitle}>{ui('Unread messages')}: {unreadMessages}</AppText><AppText style={styles.cardMessage}>{ui('Open your inbox to read your messages.')}</AppText></View>
            <Icon name="chevron-forward" size={20} color={colors.blue} />
          </TouchableOpacity>}
          {!loading && items.length ? (
            <AppText style={styles.summary}>
              {unreadCount ? ui("{value0} unread update{value1}", {value0: (unreadCount), value1: (unreadCount === 1 ? '' : ui("s"))}) : ui("You’re all caught up")}
            </AppText>
          ) : null}
          </>
        }
        ListEmptyComponent={
          loading ? (
            <View style={styles.center}>
              <ActivityIndicator color={colors.blue} size="large" />
              <AppText style={styles.loadingText}>{ui("Loading updates…")}</AppText>
            </View>
          ) : isSearching ? (
            <AppText accessibilityLiveRegion="polite" style={styles.noMatches}>{ui('No matching notifications')}</AppText>
          ) : (
            <View style={styles.center}>
              <View style={styles.emptyIcon}>
                <Icon name="notifications-off-outline" size={31} color={colors.blue} />
              </View>
              <AppText style={styles.emptyTitle}>{unreadMessages > 0 ? ui('No other updates') : ui("Quiet for now")}</AppText>
              <AppText style={styles.emptyText}>{ui("Important property, payment and account updates will appear here.")}</AppText>
            </View>
          )
        }
        refreshControl={
          <RefreshControl
            colors={[colors.blue]}
            onRefresh={() => loadNotifications({ refresh: true })}
            refreshing={refreshing}
            tintColor={colors.blue}
          />
        }
        renderItem={({ item, section }) => {
          const visual = notificationVisual(item.notification_type || item.type);
          return (
            <TouchableOpacity
              activeOpacity={0.82}
              onPress={() => handleOpen(item)}
              style={[styles.card, !item.is_read && styles.cardUnread]}>
              <View style={[styles.itemIcon, { backgroundColor: visual.bg }]}>
                <Icon name={visual.icon} size={20} color={visual.color} />
              </View>
              <View style={styles.cardBody}>
                <View style={styles.cardHeading}>
                  <AppText style={styles.cardTitle} numberOfLines={1}>
                    {item.title || item.notification_type || ui("Update")}
                  </AppText>
                  {!item.is_read ? <View style={styles.unreadDot} /> : null}
                </View>
                <AppText style={styles.cardMessage}>{item.message || item.body || ui('No message available')}</AppText>
                <AppText style={styles.cardDate}>
                  {section.key !== 'undated' ? new Date(item.created_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : ''}
                </AppText>
              </View>
              <TouchableOpacity
                accessibilityLabel={ui("Delete notification")}
                onPress={(event) => {
                  event.stopPropagation();
                  removeOne(item.id);
                }}
                style={styles.deleteButton}>
                <Icon name="trash-outline" size={18} color={colors.muted} />
              </TouchableOpacity>
            </TouchableOpacity>
          );
        }}
        showsVerticalScrollIndicator={false}
      />
      {historyRequest != null && <HeadphoneSupportButton hideTrigger openHistoryRequest={historyRequest} onHistoryViewed={onHistoryViewed} />}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { backgroundColor: colors.surface, flex: 1 },
  header: {
    alignItems: 'center',
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  backButton: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 21,
    borderWidth: 1,
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  headerCopy: { alignItems: 'center', flex: 1 },
  eyebrow: {
    color: colors.blue,
    fontFamily: typography.bold,
    fontSize: typeScale.xs,
    lineHeight: 18,
    letterSpacing: 0.8,
  },
  title: {
    color: colors.ink,
    fontFamily: typography.semibold,
    fontSize: typeScale.lg,
    lineHeight: 28,
    marginTop: 2,
  },
  markAllButton: {
    alignItems: 'center',
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  list: { padding: 16, paddingBottom: 28 },
  emptyList: { flexGrow: 1 },
  searchBar: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 12,
    paddingStart: 12,
  },
  searchInput: { flex: 1, minHeight: 46, paddingHorizontal: 10, paddingVertical: 8 },
  clearSearch: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  dateHeading: {
    color: colors.ink,
    fontFamily: typography.semibold,
    fontSize: typeScale.sm,
    marginBottom: 8,
    marginTop: 4,
  },
  noMatches: { color: colors.muted, textAlign: 'center', paddingVertical: 24 },
  summary: {
    color: colors.muted,
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginBottom: 12,
  },
  card: {
    alignItems: 'flex-start',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    marginBottom: 10,
    padding: 13,
  },
  cardUnread: {
    backgroundColor: '#F8FBFF',
    borderColor: '#BFD8FA',
  },
  itemIcon: {
    alignItems: 'center',
    borderRadius: 20,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  cardBody: { flex: 1, marginLeft: 11 },
  cardHeading: { alignItems: 'center', flexDirection: 'row' },
  cardTitle: {
    color: colors.ink,
    flex: 1,
    fontFamily: typography.semibold,
    fontSize: typeScale.sm,
    lineHeight: 20,
  },
  unreadDot: {
    backgroundColor: colors.blue,
    borderRadius: 4,
    height: 8,
    marginLeft: 7,
    width: 8,
  },
  cardMessage: {
    color: colors.text,
    fontFamily: typography.regular,
    fontSize: typeScale.reading,
    lineHeight: 22,
    marginTop: 5,
  },
  cardDate: {
    color: colors.muted,
    fontFamily: typography.regular,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 7,
  },
  deleteButton: { marginLeft: 5, padding: 4 },
  center: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    minHeight: 430,
    paddingHorizontal: 28,
  },
  loadingText: {
    color: colors.muted,
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 12,
  },
  emptyIcon: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBlue,
    borderRadius: 34,
    height: 68,
    justifyContent: 'center',
    width: 68,
  },
  emptyTitle: {
    color: colors.ink,
    fontFamily: typography.semibold,
    fontSize: typeScale.lg,
    lineHeight: 28,
    marginTop: 17,
  },
  emptyText: {
    color: colors.muted,
    fontFamily: typography.regular,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 7,
    textAlign: 'center',
  },
});

export default NotificationsScreen;
