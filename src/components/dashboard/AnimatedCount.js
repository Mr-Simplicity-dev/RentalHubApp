import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing } from 'react-native';
import AppText from '../common/AppText';
import { useAccessibilityPreferences } from '../../hooks/useAccessibilityPreferences';

// Counts rise 0 -> value on first show (audit item 12), then animate from the
// previous value to the new one on refresh instead of resetting to 0.
// Reduce-motion users get the final value immediately. Non-numeric values
// (e.g. "Active", "—") render as-is; null/undefined render the fallback,
// which defaults to a real 0 rather than a dash.

const parseValue = (value) => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return { amount: value, prefix: '', suffix: '', decimals: 0 };
  }
  if (typeof value !== 'string') return null;
  const match = value.match(/^(\D*?)(-?[\d,]+(?:\.\d+)?)(.*)$/s);
  if (!match) return null;
  if (/^[-–—]\d/.test(match[3])) return null; // a date or range, not a count
  const amount = Number(match[2].replace(/,/g, ''));
  if (!Number.isFinite(amount)) return null;
  const decimals = match[2].includes('.') ? match[2].split('.')[1].length : 0;
  return { amount, prefix: match[1], suffix: match[3], decimals };
};

const formatAmount = (amount, decimals) =>
  amount.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

const AnimatedCount = ({ value, fallback = '0', style, ...textProps }) => {
  const { reduceMotion } = useAccessibilityPreferences();
  const parsed = parseValue(value);
  const amount = parsed?.amount;
  const [displayed, setDisplayed] = useState(0);
  const displayedRef = useRef(0);
  const animatedRef = useRef(new Animated.Value(0));

  useEffect(() => {
    if (amount == null) return undefined;
    const animated = animatedRef.current;
    animated.stopAnimation();
    if (reduceMotion) {
      displayedRef.current = amount;
      setDisplayed(amount);
      animated.setValue(amount);
      return undefined;
    }
    animated.setValue(displayedRef.current);
    const listenerId = animated.addListener(({ value: current }) => {
      displayedRef.current = current;
      setDisplayed(current);
    });
    const animation = Animated.timing(animated, {
      toValue: amount,
      duration: 650,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start(({ finished }) => {
      if (finished) {
        displayedRef.current = amount;
        setDisplayed(amount);
      }
    });
    return () => {
      animation.stop();
      animated.removeListener(listenerId);
    };
  }, [amount, reduceMotion]);

  if (!parsed) {
    return (
      <AppText style={style} {...textProps}>
        {value == null || value === '' ? fallback : String(value)}
      </AppText>
    );
  }

  // Snap to the exact final figure once the animation lands, so rounding
  // during the count never leaves a value one short.
  const shown = displayed === amount ? amount : Math.round(displayed * 10 ** parsed.decimals) / 10 ** parsed.decimals;

  return (
    <AppText style={style} {...textProps}>
      {`${parsed.prefix}${formatAmount(shown, parsed.decimals)}${parsed.suffix}`}
    </AppText>
  );
};

export default AnimatedCount;
