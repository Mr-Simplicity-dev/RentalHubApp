import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform } from 'react-native';
import { subscribeAppSettings } from '../../services/appSettingsService';

export const useExploreMotionEnabled = () => {
  const [appReduceMotion, setAppReduceMotion] = useState(true);
  const [systemReduceMotion, setSystemReduceMotion] = useState(true);

  useEffect(() => {
    let active = true;
    let preferenceChanged = false;
    const unsubscribe = subscribeAppSettings(({ reduceMotion }) => {
      if (active) setAppReduceMotion(Boolean(reduceMotion));
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (value) => {
      preferenceChanged = true;
      setSystemReduceMotion(value);
    });
    AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (active && !preferenceChanged) setSystemReduceMotion(value);
    }).catch(() => {});
    return () => {
      active = false;
      unsubscribe();
      subscription.remove();
    };
  }, []);

  return !appReduceMotion && !systemReduceMotion;
};

export const useExploreEntrance = (enabled, visible, duration, delay = 0) => {
  const [progress] = useState(() => new Animated.Value(1));
  const played = useRef(false);

  useEffect(() => {
    if (!enabled || !visible || played.current) return undefined;
    played.current = true;
    progress.setValue(0);
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
      isInteraction: false,
    });
    animation.start();
    return () => {
      animation.stop();
      progress.setValue(1);
    };
  }, [delay, duration, enabled, progress, visible]);

  return progress;
};

export const exploreEntranceStyle = (progress) => ({
  opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.76, 1] }),
  transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [9, 0] }) }],
});

export const isExploreRowVisible = (row, offset, viewportHeight) => {
  if (!row || viewportHeight <= 0) return false;
  const visibleHeight = Math.min(row.y + row.height, offset + viewportHeight) - Math.max(row.y, offset);
  return visibleHeight >= Math.min(48, row.height) && row.height > 0;
};
