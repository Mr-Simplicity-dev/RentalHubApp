import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { colors, radius, typography } from '../../theme';
import AppText from '../common/AppText';
import { AuthContext } from '../../context/AuthContext';

// Dashboard search, scoped to the CURRENT dashboard screen only (audit item 7).
//
// Cards on the screen register themselves with useDashboardSearchItem() while
// they are mounted; the search bar filters that local registry in memory.
// There is deliberately no API call and no global/outside fallback: a result
// can only be a card that is on this dashboard, and tapping it runs that
// card's own onPress, which opens its details.

const DashboardSearchContext = createContext(null);

let nextSearchId = 1;

const normalize = (value) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

export const DashboardSearchProvider = ({ children, extraItems = [] }) => {
  const [items, setItems] = useState([]);

  const register = useCallback((item) => {
    if (!item?.label || typeof item.onPress !== 'function') return () => {};
    const id = item.id || `dashboard-search-${nextSearchId++}`;
    const entry = { ...item, id };
    setItems((prev) => [...prev.filter((existing) => existing.id !== id), entry]);
    return () => setItems((prev) => prev.filter((existing) => existing.id !== id));
  }, []);

  const value = useMemo(
    () => ({ items, extraItems, register }),
    [items, extraItems, register]
  );

  return (
    <DashboardSearchContext.Provider value={value}>
      {children}
    </DashboardSearchContext.Provider>
  );
};

export const useHasDashboardSearchProvider = () =>
  useContext(DashboardSearchContext) != null;

// Register one card/action from the current screen. Safe to call when there
// is no provider (the card simply is not searchable). The handler is kept in
// a ref so inline onPress arrows changing every render do not churn the
// registry (which would loop through the provider's state).
export const useDashboardSearchItem = (item) => {
  const context = useContext(DashboardSearchContext);
  const register = context?.register;
  const handlerRef = useRef(item?.onPress);
  handlerRef.current = item?.onPress;

  const label = item?.label;
  const id = item?.id;
  const destination = item?.destination;
  const icon = item?.icon;
  const hasHandler = typeof item?.onPress === 'function';
  const subLabelsKey = (item?.subLabels || []).filter(Boolean).join('|');
  const aliasesKey = (item?.aliases || []).filter(Boolean).join('|');

  useEffect(() => {
    if (!register || !label || !hasHandler) return undefined;
    return register({
      id,
      destination,
      label,
      icon,
      subLabels: subLabelsKey ? subLabelsKey.split('|') : [],
      aliases: aliasesKey ? aliasesKey.split('|') : [],
      onPress: () => handlerRef.current?.(),
    });
  }, [register, id, destination, label, icon, hasHandler, subLabelsKey, aliasesKey]);
};

// Registers an item that is not currently rendered (e.g. behind a "More"
// button) so search still captures every card label on this dashboard.
export const DashboardSearchRegistrar = ({ item }) => {
  useDashboardSearchItem(item);
  return null;
};

// First 8 matches, then "More" reveals 8 more in sequence; no match is
// silently dropped behind a result cap.
const INITIAL_RESULTS = 8;

export const DashboardSearchBar = ({ items: itemsProp, inset = false, safeTop = false }) => {
  useInterfaceLanguage();
  const { user } = useContext(AuthContext) || {};
  // Tenant/landlord hub is named My Hub; staff dashboards keep their name.
  const isMyHub = user?.user_type === 'tenant' || user?.user_type === 'landlord';
  const insets = useSafeAreaInsets();
  const context = useContext(DashboardSearchContext);
  const [query, setQuery] = useState('');
  const [visibleResults, setVisibleResults] = useState(INITIAL_RESULTS);

  const allItems = useMemo(() => {
    const source = itemsProp || [...(context?.extraItems || []), ...(context?.items || [])];
    // Dedupe by DESTINATION + label, never by label alone: two cards with
    // the same label opening different details both stay findable, while
    // the same card registered twice (visible + behind "More") collapses
    // to one result. Items with no destination/id are never hidden.
    const seen = new Set();
    return source.filter((item, index) => {
      if (!item?.label || typeof item.onPress !== 'function') return false;
      const destination = item.destination ?? item.id;
      const key = destination != null && destination !== ''
        ? `${String(destination)}|${normalize(item.label)}`
        : `unique-${index}|${normalize(item.label)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [itemsProp, context]);

  const results = useMemo(() => {
    const needle = normalize(query);
    if (!needle) return [];
    const tokens = needle.split(' ');
    return allItems.filter((item) => {
      const haystack = normalize(
        [
          item.label,
          ui(item.label),
          ...(item.subLabels || []),
          ...(item.subLabels || []).map((sub) => ui(sub)),
          ...(item.aliases || []),
        ]
          .filter(Boolean)
          .join(' ')
      );
      return tokens.every((token) => haystack.includes(token));
    });
  }, [allItems, query]);

  // Nothing (or only one thing) on this dashboard to search yet.
  if (allItems.length < 2) return null;

  const shownResults = results.slice(0, visibleResults);
  const hiddenCount = results.length - shownResults.length;

  return (
    <View style={[styles.wrap, inset && styles.wrapInset, safeTop && { paddingTop: insets.top + 10 }]}>
      <View style={styles.inputRow}>
        <Icon name="search-outline" size={19} color={colors.muted} />
        <TextInput
          accessibilityLabel={isMyHub ? ui('Search My Hub…') : ui('Search this dashboard…')}
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={(value) => { setQuery(value); setVisibleResults(INITIAL_RESULTS); }}
          placeholder={isMyHub ? ui('Search My Hub…') : ui('Search this dashboard…')}
          placeholderTextColor={colors.muted}
          returnKeyType="search"
          style={styles.input}
          value={query}
        />
        {query ? (
          <TouchableOpacity
            accessibilityLabel={ui('Clear search')}
            accessibilityRole="button"
            onPress={() => setQuery('')}
            style={styles.clearButton}
          >
            <Icon name="close-circle" size={20} color={colors.muted} />
          </TouchableOpacity>
        ) : null}
      </View>

      {query.trim() ? (
        <View style={styles.results}>
          {shownResults.length ? (
            shownResults.map((item) => (
              <TouchableOpacity
                accessibilityLabel={ui(item.label)}
                accessibilityRole="button"
                key={String(item.id ?? item.destination ?? item.label)}
                onPress={() => {
                  setQuery('');
                  item.onPress();
                }}
                style={styles.resultRow}
              >
                {item.icon ? (
                  <Icon name={item.icon} size={18} color={colors.blue} />
                ) : null}
                <View style={styles.resultCopy}>
                  <AppText numberOfLines={1} style={styles.resultLabel}>
                    {ui(item.label)}
                  </AppText>
                  {item.subLabels?.filter(Boolean).length ? (
                    <AppText numberOfLines={1} style={styles.resultSub}>
                      {item.subLabels.filter(Boolean).map((sub) => ui(sub)).join(' · ')}
                    </AppText>
                  ) : null}
                </View>
                <Icon name="chevron-forward" size={17} color={colors.muted} />
              </TouchableOpacity>
            ))
          ) : (
            <AppText style={styles.noResults}>
              {isMyHub ? ui('No matches in My Hub') : ui('No matches on this dashboard')}
            </AppText>
          )}
          {hiddenCount > 0 ? (
            <TouchableOpacity
              accessibilityLabel={ui('More')}
              accessibilityRole="button"
              onPress={() => setVisibleResults((count) => count + 8)}
              style={styles.moreButton}
            >
              <AppText style={styles.moreButtonText}>{ui('More')}</AppText>
              <Icon name="chevron-down" size={17} color={colors.blue} />
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}
    </View>
  );
};

// Standalone search for a screen that does not use DashboardScreen: pass the
// current screen's own items ({ id, label, subLabels, aliases, icon, onPress }).
export const DashboardSearch = ({ items = [] }) => (
  <DashboardSearchBar items={items} />
);

const styles = StyleSheet.create({
  wrap: {
    marginBottom: 14,
  },
  // DashboardScreen renders the bar above its padded scroll content.
  wrapInset: {
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  inputRow: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 12,
  },
  input: {
    color: colors.ink,
    flex: 1,
    fontFamily: typography.regular,
    fontSize: 15,
    minHeight: 48,
    paddingVertical: 0,
  },
  clearButton: {
    alignItems: 'center',
    height: 48,
    justifyContent: 'center',
    width: 40,
  },
  results: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    marginTop: 8,
    overflow: 'hidden',
  },
  resultRow: {
    alignItems: 'center',
    borderBottomColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: 10,
    minHeight: 52,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  resultCopy: {
    flex: 1,
    minWidth: 0,
  },
  resultLabel: {
    color: colors.ink,
    fontFamily: typography.semibold,
    fontSize: 14,
  },
  resultSub: {
    color: colors.muted,
    fontFamily: typography.regular,
    fontSize: 12,
    marginTop: 2,
  },
  noResults: {
    color: colors.muted,
    fontFamily: typography.regular,
    fontSize: 13,
    padding: 14,
  },
  moreButton: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 4,
    justifyContent: 'center',
    minHeight: 48,
  },
  moreButtonText: {
    color: colors.blue,
    fontFamily: typography.semibold,
    fontSize: 14,
  },
});

export default DashboardSearch;
