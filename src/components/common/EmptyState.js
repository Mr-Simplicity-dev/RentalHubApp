import { colors, radius, typeScale } from '../../theme';
import React from 'react';
import {View, StyleSheet} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';

import AppText from '../../components/common/AppText';
const EmptyState = ({
  icon = 'file-tray-outline',
  title = 'Nothing here yet',
  message = '',
  action,
}) => (
  <View style={styles.container}>
    <View style={styles.iconWrap}>
      <Icon name={icon} size={24} color={colors.blue} />
    </View>
    <AppText style={styles.title}>{title}</AppText>
    {message ? <AppText style={styles.message}>{message}</AppText> : null}
    {action}
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 8,
  },
  iconWrap: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBlue,
    borderRadius: radius.pill,
    height: 48,
    justifyContent: 'center',
    marginBottom: 4,
    width: 48,
  },
  title: { fontSize: typeScale.md, lineHeight: 24, fontWeight: '700', color: colors.ink, textAlign: 'center' },
  message: { fontSize: typeScale.reading, color: colors.muted, textAlign: 'center', lineHeight: 22 },
});

export default EmptyState;
