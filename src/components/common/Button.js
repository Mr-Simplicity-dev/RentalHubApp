import React from 'react';
import {TouchableOpacity, StyleSheet, ActivityIndicator} from 'react-native';
import { colors, radius, typography, typeScale } from '../../theme';

import AppText from '../../components/common/AppText';
const Button = ({
  title,
  onPress,
  loading = false,
  variant = 'primary',
  size = 'md',
  style,
  textStyle,
  disabled = false,
  accessibilityLabel,
  accessibilityHint,
}) => {
  const buttonStyle = [
    styles.button,
    variant === 'primary' && styles.primaryButton,
    variant === 'gold' && styles.goldButton,
    variant === 'secondary' && styles.secondaryButton,
    variant === 'outline' && styles.outlineButton,
    variant === 'danger' && styles.dangerButton,
    size === 'sm' && styles.smallButton,
    size === 'lg' && styles.largeButton,
    disabled && styles.disabledButton,
    style,
  ];

  const computedTextStyle = [
    styles.text,
    variant === 'primary' && styles.primaryText,
    variant === 'gold' && styles.goldText,
    variant === 'secondary' && styles.secondaryText,
    variant === 'outline' && styles.outlineText,
    variant === 'danger' && styles.dangerText,
    size === 'sm' && styles.smallText,
    size === 'lg' && styles.largeText,
    textStyle,
  ];

  return (
    <TouchableOpacity
      accessibilityHint={accessibilityHint}
      accessibilityLabel={accessibilityLabel || title}
      accessibilityRole="button"
      accessibilityState={{ busy: loading, disabled: disabled || loading }}
      style={buttonStyle}
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.84}>
      {loading ? (
        <ActivityIndicator color={variant === 'gold' ? colors.accountNavy : variant === 'outline' ? colors.blue : colors.white} />
      ) : (
        <AppText style={computedTextStyle}>{title}</AppText>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    borderRadius: radius.md,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  primaryButton: {
    backgroundColor: colors.blue,
  },
  goldButton: {
    backgroundColor: colors.accountGold,
  },
  secondaryButton: {
    backgroundColor: colors.surfaceBlue,
  },
  outlineButton: {
    backgroundColor: colors.white,
    borderColor: colors.blue,
    borderWidth: 1,
  },
  dangerButton: {
    backgroundColor: colors.danger,
  },
  disabledButton: {
    opacity: 0.48,
  },
  text: {
    flexShrink: 1,
    textAlign: 'center',
    fontFamily: typography.semibold,
    fontSize: typeScale.sm,
    lineHeight: 20,
  },
  primaryText: {
    color: colors.white,
  },
  goldText: {
    color: colors.accountNavy,
  },
  secondaryText: {
    color: colors.ink,
  },
  outlineText: {
    color: colors.blue,
  },
  dangerText: {
    color: colors.white,
  },
  smallButton: {
    minHeight: 44,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  largeButton: {
    minHeight: 52,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  smallText: {
    fontSize: typeScale.sm,
    lineHeight: 20,
  },
  largeText: {
    fontSize: typeScale.base,
    lineHeight: 23,
  },
});

export default Button;
