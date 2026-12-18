import React, { useEffect, useRef, useState } from 'react';
import { PanResponder, StyleSheet, TouchableOpacity, View } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import AppText from '../common/AppText';
import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import { storageService } from '../../services/storageService';
import { fitSharedScreen, boundSharedScreen, touchGeometry, updateSharedScreenGesture, MAX_ZOOM } from '../../utils/sharedScreenViewport.cjs';

const GUIDE_KEY = 'rentalhub_shared_screen_guide_seen_v1';
const resetView = () => ({ zoom: 1, x: 0, y: 0 });

export default function SharedScreenViewer({ RTCView, streamURL }) {
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [source, setSource] = useState(null);
  const [view, setView] = useState(resetView);
  const [showGuide, setShowGuide] = useState(false);
  const fitted = fitSharedScreen(viewport, source);
  const current = useRef({ view, fitted, viewport });
  current.current = { view, fitted, viewport };
  const gesture = useRef(null);
  const lastTap = useRef(0);
  const update = next => {
    current.current.view = next;
    setView(next);
  };
  const reset = () => update(resetView());

  useEffect(() => {
    let mounted = true;
    storageService.getItem(GUIDE_KEY).then(seen => { if (mounted && seen !== '1') setShowGuide(true); });
    return () => { mounted = false; };
  }, []);
  useEffect(() => { reset(); gesture.current = null; }, [viewport.width, viewport.height, source?.width, source?.height, streamURL]);

  const responder = useRef(null);
  if (!responder.current) responder.current = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (event) => {
      const touch = touchGeometry(event.nativeEvent.touches);
      gesture.current = touch ? { touch, view: current.current.view, time: Date.now(), moved: false } : null;
    },
    onPanResponderMove: (event) => {
      const touch = touchGeometry(event.nativeEvent.touches);
      if (!touch) return;
      const previous = gesture.current;
      if (!previous || previous.touch.count !== touch.count) {
        gesture.current = { touch, view: current.current.view, time: Date.now(), moved: true };
        return;
      }
      if (touch.count > 1 || Math.hypot(touch.x - previous.touch.x, touch.y - previous.touch.y) > 8) previous.moved = true;
      const { fitted: frame, viewport: area } = current.current;
      update(updateSharedScreenGesture(previous, touch, frame, area));
    },
    onPanResponderRelease: () => {
      const previous = gesture.current;
      gesture.current = null;
      if (!previous || previous.moved || previous.touch.count !== 1 || Date.now() - previous.time > 300) { lastTap.current = 0; return; }
      if (Date.now() - lastTap.current < 320) { reset(); lastTap.current = 0; } else lastTap.current = Date.now();
    },
    onPanResponderTerminate: () => { gesture.current = null; lastTap.current = 0; },
  });
  const zoomBy = delta => {
    const { view: old, fitted: frame, viewport: area } = current.current;
    update(boundSharedScreen({ ...old, zoom: old.zoom + delta }, frame, area));
  };
  const dismissGuide = () => { setShowGuide(false); void storageService.setItem(GUIDE_KEY, '1'); };

  return (
    <View style={styles.container}>
      <View style={styles.toolbar}>
        <AppText style={styles.label}>{ui('Shared screen')} · {Math.round(view.zoom * 100)}%</AppText>
        <View style={styles.buttons}>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={ui('Zoom out')} accessibilityState={{ disabled: view.zoom <= 1 }} disabled={view.zoom <= 1} onPress={() => zoomBy(-0.5)} style={[styles.button, view.zoom <= 1 && styles.buttonDisabled]}><Icon name="remove" color="#fff" size={20} /></TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={ui('Zoom in')} accessibilityState={{ disabled: view.zoom >= MAX_ZOOM }} disabled={view.zoom >= MAX_ZOOM} onPress={() => zoomBy(0.5)} style={[styles.button, view.zoom >= MAX_ZOOM && styles.buttonDisabled]}><Icon name="add" color="#fff" size={20} /></TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={ui('Fit screen')} onPress={reset} style={styles.button}><Icon name="scan-outline" color="#fff" size={18} /></TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={ui('Screen sharing help')} onPress={() => setShowGuide(true)} style={styles.button}><Icon name="help-circle-outline" color="#fff" size={20} /></TouchableOpacity>
        </View>
      </View>
      {showGuide && <View style={styles.guide}>
        <AppText style={styles.guideText}>{ui('Spread two fingers to zoom in. Bring them together to zoom out. Drag to move around. Double-tap to fit the whole screen. Turn your phone sideways for a wider view.')}</AppText>
        <TouchableOpacity accessibilityRole="button" onPress={dismissGuide} style={styles.guideButton}><AppText style={styles.label}>{ui('Got it')}</AppText></TouchableOpacity>
      </View>}
      <View style={styles.viewport} onLayout={({ nativeEvent: { layout } }) => {
        setViewport(previous => previous.width === layout.width && previous.height === layout.height ? previous : { width: layout.width, height: layout.height });
      }}>
        <View pointerEvents="none" style={[styles.frame, {
          width: fitted.width * view.zoom, height: fitted.height * view.zoom,
          left: (viewport.width - fitted.width * view.zoom) / 2 + view.x,
          top: (viewport.height - fitted.height * view.zoom) / 2 + view.y,
        }]}>
          <RTCView streamURL={streamURL} mirror={false} objectFit="contain" style={StyleSheet.absoluteFillObject}
            onDimensionsChange={({ nativeEvent }) => {
              if (nativeEvent.width > 0 && nativeEvent.height > 0) setSource(old => old?.width === nativeEvent.width && old?.height === nativeEvent.height ? old : { width: nativeEvent.width, height: nativeEvent.height });
            }} />
        </View>
        <View accessibilityLabel={ui('Shared screen')} style={StyleSheet.absoluteFillObject} {...responder.current.panHandlers} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, minHeight: 0, backgroundColor: '#020817' },
  toolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10, flexWrap: 'wrap', backgroundColor: '#020817' },
  label: { color: '#fff', fontSize: 12, fontWeight: '600' },
  buttons: { flexDirection: 'row', gap: 4 },
  button: { backgroundColor: '#203653', width: 44, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  guide: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8, backgroundColor: '#17314c' },
  guideText: { flex: 1, color: '#fff', fontSize: 12, lineHeight: 17 },
  guideButton: { paddingHorizontal: 10, paddingVertical: 12, minHeight: 44, justifyContent: 'center', backgroundColor: '#075985', borderRadius: 8 },
  buttonDisabled: { opacity: 0.4 },
  viewport: { flex: 1, minHeight: 0, position: 'relative', overflow: 'hidden', backgroundColor: '#000' },
  frame: { position: 'absolute', overflow: 'hidden' },
});
