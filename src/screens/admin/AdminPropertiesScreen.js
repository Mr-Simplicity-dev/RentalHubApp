

import React, { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {StyleSheet, TouchableOpacity, View} from 'react-native';
import Toast from 'react-native-toast-message';
import Icon from 'react-native-vector-icons/Ionicons';
import { adminService } from '../../services/adminService';
import { getErrorMessage, pickList } from '../../utils/http';
import {
  InfoRow,
  PremiumCard,
  PremiumHero,
  PremiumListScreen,
  StatusPill,
} from '../../components/common/PremiumLayout';
import { colors, typography, typeScale } from '../../theme';

import AppText from '../../components/common/AppText';
const AdminPropertiesScreen = ({ navigation, route }) => {

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const pending = route?.params?.pending === true;
  const loadProperties = useCallback(async () => {
    setLoading(true);
    try {
      const response = await (pending ? adminService.getPendingProperties() : adminService.getProperties());
      setItems(pickList(response, ['data', 'properties']));
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: "Failed",
        text2: getErrorMessage(error, "Could not load properties"),
      });
    } finally {
      setLoading(false);
    }
  }, [pending]);
  useFocusEffect(useCallback(() => { loadProperties(); }, [loadProperties]));

  return (
    <PremiumListScreen
      data={items}
      refreshing={loading}
      onRefresh={loadProperties}
      keyExtractor={(item) => String(item.id)}
      emptyTitle={"No properties found"}
      emptyMessage={"Properties submitted to Amana RentalHub will appear here."}
      emptyIcon="home-outline"
      header={
        <PremiumHero
          eyebrow={"Administration"}
          title={pending ? "Property Approvals" : "Properties"}
          subtitle={"Review property records, landlords and locations in a cleaner mobile view."}
          icon="business-outline"
          right={<StatusPill label={`${items.length ?? "{value0}"} records`} color={colors.blue} />}
        />
      }
      renderItem={({ item }) => {
        const location =
          [item.city, item.state].filter(Boolean).join(', ') ||
          [item.city, item.state_name].filter(Boolean).join(', ') ||
          'Location unavailable';

        return (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`Open ${(item.title || "property") ?? "{value0}"}`}
            activeOpacity={0.85}
            onPress={() => navigation.navigate('AdminPropertyDetail', { id: item.id })}
          >
            <PremiumCard>
              {item.has_pending_update && <AppText style={{color:colors.blue,fontWeight:"600"}}>Update awaiting approval</AppText>}
              <View style={styles.cardHeader}>
                <View style={styles.propertyIcon}>
                  <AppText style={styles.propertyIconText}>{"RH"}</AppText>
                </View>
                <View style={styles.cardCopy}>
                  <AppText style={styles.cardTitle}>{item.title || 'Untitled property'}</AppText>
                  <AppText style={styles.cardMeta}>{location}</AppText>
                </View>
                <Icon name="chevron-forward" size={20} color={colors.muted} />
              </View>
              <InfoRow icon="person-outline" label={"Landlord"} value={item.landlord_name || 'No landlord name'} />
              <InfoRow icon="pricetag-outline" label={"Status"} value={item.status || item.approval_status || '—'} />
            </PremiumCard>
          </TouchableOpacity>
        );
      }}
    />
  );
};

const styles = StyleSheet.create({
  cardHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    marginBottom: 6,
  },
  propertyIcon: {
    alignItems: 'center',
    backgroundColor: colors.navy,
    borderRadius: 18,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  propertyIconText: {
    color: colors.gold,
    fontFamily: typography.bold,
    fontSize: 13,
  },
  cardCopy: {
    flex: 1,
  },
  cardTitle: {
    color: colors.ink,
    fontFamily: typography.bold,
    fontSize: typeScale.base,
    lineHeight: 24,
  },
  cardMeta: {
    color: colors.muted,
    fontFamily: typography.regular,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 3,
  },
});

export default AdminPropertiesScreen;
