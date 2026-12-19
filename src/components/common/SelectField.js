import React from 'react';
import {StyleSheet, TouchableOpacity, View} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { colors, radius, typography, typeScale } from '../../theme';

import AppText from '../../components/common/AppText';
const SelectField = ({
  label,
  value,
  placeholder = 'Select an option',
  onPress,
  disabled = false,
  helperText,
  compact = false,
  fit = false,
}) => (
  <View style={[styles.container, compact && styles.compactContainer, fit && styles.fitContainer]}>
    {label ? <AppText style={[styles.label, compact && styles.compactLabel, fit && styles.fitLabel]}>{label}</AppText> : null}
    <TouchableOpacity
      style={[styles.field, compact && styles.compactField, fit && styles.fitField, disabled && styles.fieldDisabled]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.8}
    >
      <AppText style={[styles.value, fit && styles.fitValue, !value && styles.placeholder]}>
        {value || placeholder}
      </AppText>
      <Icon
        name="chevron-down-outline"
        size={20}
        color={disabled ? '#AAB3C3' : colors.muted}
      />
    </TouchableOpacity>
    {helperText ? <AppText style={[styles.helperText, fit && styles.fitHelperText]}>{helperText}</AppText> : null}
  </View>
);

const styles = StyleSheet.create({
  compactContainer: { marginBottom: 9 },
  compactLabel: { marginBottom: 5 },
  compactField: { minHeight: 48, paddingVertical: 9 },
  fitContainer: { marginBottom: 6 },
  fitLabel: { fontSize: 12, lineHeight: 15, marginBottom: 2 },
  fitField: { minHeight: 44, paddingVertical: 7 },
  fitValue: { fontSize: 15, lineHeight: 20 },
  fitHelperText: { fontSize: 11, lineHeight: 14, marginTop: 2 },
  container: {
    marginBottom: 16,
  },
  label: {
    color: colors.text,
    fontFamily: typography.medium,
    fontSize: typeScale.sm,
    lineHeight: 20,
    marginBottom: 8,
  },
  field: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: radius.md,
    minHeight: 52,
    paddingVertical: 10,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
  },
  fieldDisabled: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
  },
  value: {
    color: colors.ink,
    flex: 1,
    fontFamily: typography.regular,
    fontSize: typeScale.base,
    lineHeight: 24,
    marginRight: 10,
  },
  placeholder: {
    color: '#6B7890',
  },
  helperText: {
    color: colors.muted,
    fontFamily: typography.regular,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 5,
  },
});

export default SelectField;
