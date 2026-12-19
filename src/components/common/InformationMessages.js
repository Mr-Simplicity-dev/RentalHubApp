import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AppText from './AppText';
import {
  SUCCESS_AUTO_DISMISS_MS,
  informationQueue,
} from '../../services/informationMessages.cjs';

/**
 * Amana RentalHub information messages (approved 2026-12-19).
 * Important = centred modal with Close. Success = centred card that
 * disappears by itself. Ordinary = persistent closable card.
 * Classification/queue/dedupe live in services/informationMessages.cjs.
 */

const NAVY = '#071a3d';
const BLUE = '#1769e0';
const GREEN = '#169b62';
const GOLD = '#c9a227';
const INK = '#10233f';
const MUTED = '#5b6b82';

export function installInformationMessages(Toast) {
  if (!Toast || Toast.__amanaInformationInstalled) return Toast;
  const originalShow = Toast.show ? Toast.show.bind(Toast) : null;
  Toast.show = (options = {}) => {
    const props = options.props || {};
    const item = informationQueue.push({
      type: options.type || 'info',
      title: options.text1,
      message: options.text2,
      importance: props.importance || options.importance,
      actionLabel: props.actionLabel,
      onAction: props.onAction,
      onClose: options.onHide,
    });
    // Fallback only if our queue rejected an empty message and the caller
    // supplied something we could not read: never show both systems.
    if (!item && originalShow && !options.text1 && !options.text2) originalShow(options);
    return item;
  };
  Toast.hide = () => {
    informationQueue.clearSuccess();
  };
  Toast.__amanaInformationInstalled = true;
  return Toast;
}

const TITLES = {
  important: 'Important information',
  ordinary: 'Information',
  success: 'Success',
};

export default function InformationMessages({ suppressed = false, callActive = false }) {
  const insets = useSafeAreaInsets();
  const [state, setState] = useState(() => informationQueue.getState());
  const successTimer = useRef(null);

  useEffect(() => informationQueue.subscribe(setState), []);

  const { important, ordinary, success } = state;
  // Never cover locked/active call controls: hold the blocking modal
  // until the call surface is gone. Ordinary/success stay non-blocking.
  const showImportant = Boolean(important) && !suppressed && !callActive;
  const showSuccess = Boolean(success) && !suppressed && !showImportant;

  useEffect(() => {
    if (!showSuccess || !success) return undefined;
    AccessibilityInfo.announceForAccessibility?.(
      [success.title, success.message].filter(Boolean).join('. ')
    );
    successTimer.current = setTimeout(
      () => informationQueue.clearSuccess(success.id),
      SUCCESS_AUTO_DISMISS_MS
    );
    return () => clearTimeout(successTimer.current);
  }, [showSuccess, success]);

  useEffect(() => {
    if (showImportant && important) {
      AccessibilityInfo.announceForAccessibility?.(
        [TITLES.important, important.title, important.message].filter(Boolean).join('. ')
      );
    }
  }, [showImportant, important]);

  if (suppressed) return null;

  return (
    <>
      {ordinary.length > 0 ? (
        <View
          pointerEvents="box-none"
          style={[styles.ordinaryStack, callActive ? styles.ordinaryBottom : { top: insets.top + 12 }]}>
          {ordinary.map((item) => (
            <View key={item.id} style={styles.ordinaryCard} accessibilityRole="alert">
              <View style={[styles.ordinaryBar, item.type === 'error' ? styles.barGold : styles.barBlue]} />
              <View style={styles.ordinaryBody}>
                {item.title ? <AppText style={styles.ordinaryTitle}>{item.title}</AppText> : null}
                {item.message && item.message !== item.title ? (
                  <AppText style={styles.ordinaryText}>{item.message}</AppText>
                ) : null}
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close information"
                hitSlop={8}
                onPress={() => informationQueue.closeOrdinary(item.id)}
                style={styles.ordinaryClose}>
                <AppText style={styles.ordinaryCloseText}>Close</AppText>
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      {showSuccess && success ? (
        <View pointerEvents="none" style={styles.successWrap}>
          <View style={styles.successCard} accessibilityRole="alert">
            <View style={styles.successIcon}>
              <AppText style={styles.successIconText}>✓</AppText>
            </View>
            {success.title ? <AppText style={styles.successTitle}>{success.title}</AppText> : null}
            {success.message && success.message !== success.title ? (
              <AppText style={styles.successText}>{success.message}</AppText>
            ) : null}
          </View>
        </View>
      ) : null}

      <Modal
        visible={showImportant}
        transparent
        animationType="fade"
        onRequestClose={() => informationQueue.closeImportant()}>
        {important ? (
          <View style={styles.backdrop}>
            <View
              accessibilityViewIsModal
              accessibilityRole="alert"
              style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <AppText style={styles.modalBrand}>Amana RentalHub</AppText>
                <AppText style={styles.modalTitle}>{important.title || TITLES.important}</AppText>
              </View>
              <ScrollView style={styles.modalScroll} contentContainerStyle={styles.modalScrollBody}>
                {important.message && important.message !== important.title ? (
                  <AppText style={styles.modalText}>{important.message}</AppText>
                ) : null}
              </ScrollView>
              <View style={styles.modalActions}>
                {important.actionLabel && important.onAction ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={important.actionLabel}
                    onPress={() => {
                      const action = important.onAction;
                      informationQueue.closeImportant();
                      action();
                    }}
                    style={[styles.modalButton, styles.modalActionButton]}>
                    <AppText style={styles.modalActionText}>{important.actionLabel}</AppText>
                  </Pressable>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close important information"
                  onPress={() => informationQueue.closeImportant()}
                  style={[styles.modalButton, styles.modalCloseButton]}>
                  <AppText style={styles.modalCloseText}>Close</AppText>
                </Pressable>
              </View>
            </View>
          </View>
        ) : null}
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  ordinaryStack: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 900,
    elevation: 900,
    gap: 10,
  },
  ordinaryBottom: { bottom: 110 },
  ordinaryCard: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#d9e2ef',
    overflow: 'hidden',
    shadowColor: NAVY,
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  ordinaryBar: { width: 6 },
  barGold: { backgroundColor: GOLD },
  barBlue: { backgroundColor: BLUE },
  ordinaryBody: { flex: 1, paddingVertical: 12, paddingHorizontal: 14 },
  ordinaryTitle: { color: INK, fontSize: 15, fontWeight: '700', lineHeight: 20 },
  ordinaryText: { color: MUTED, fontSize: 14, lineHeight: 19, marginTop: 2 },
  ordinaryClose: {
    minWidth: 64,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  ordinaryCloseText: { color: BLUE, fontSize: 14, fontWeight: '700' },
  successWrap: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 950,
    elevation: 950,
    paddingHorizontal: 32,
  },
  successCard: {
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#d9e2ef',
    paddingVertical: 20,
    paddingHorizontal: 20,
    shadowColor: NAVY,
    shadowOpacity: 0.2,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  successIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: GREEN,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  successIconText: { color: '#ffffff', fontSize: 26, fontWeight: '800', lineHeight: 30 },
  successTitle: { color: INK, fontSize: 16, fontWeight: '700', lineHeight: 21, textAlign: 'center' },
  successText: { color: MUTED, fontSize: 14, lineHeight: 19, textAlign: 'center', marginTop: 4 },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(7,26,61,0.62)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '86%',
    backgroundColor: '#ffffff',
    borderRadius: 22,
    overflow: 'hidden',
  },
  modalHeader: { backgroundColor: NAVY, paddingHorizontal: 22, paddingTop: 18, paddingBottom: 16 },
  modalBrand: { color: GOLD, fontSize: 12, fontWeight: '800', letterSpacing: 1.2, textTransform: 'uppercase' },
  modalTitle: { color: '#ffffff', fontSize: 20, fontWeight: '800', lineHeight: 26, marginTop: 6 },
  modalScroll: { flexGrow: 0 },
  modalScrollBody: { paddingHorizontal: 22, paddingVertical: 18 },
  modalText: { color: INK, fontSize: 16, lineHeight: 23 },
  modalActions: { flexDirection: 'row', gap: 12, paddingHorizontal: 22, paddingBottom: 20 },
  modalButton: {
    flex: 1,
    minHeight: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  modalCloseButton: { backgroundColor: BLUE },
  modalCloseText: { color: '#ffffff', fontSize: 16, fontWeight: '800' },
  modalActionButton: { backgroundColor: '#e8f1fd' },
  modalActionText: { color: NAVY, fontSize: 16, fontWeight: '800' },
});
