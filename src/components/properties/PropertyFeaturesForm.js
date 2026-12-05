import React, { useState } from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import AppText from '../common/AppText';
import Input from '../common/Input';
import { colors, radius, typography, typeScale } from '../../theme';
import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import { FEATURE_CATEGORIES, getFeaturesByCategory, getVisibleDetailFields } from '../../data/propertyFeatureSchema';

export default function PropertyFeaturesForm({ value = {}, onChange }) {
  const [open, setOpen] = useState({});
  const groups = getFeaturesByCategory();
  const update = (key, patch) => onChange({ ...value, [key]: { available: null, details: {}, description: '', ...value[key], ...patch } });
  return <View style={styles.container}>
    <AppText style={styles.title}>{ui('Property Features')}</AppText>
    <AppText style={styles.hint}>{ui('Answer Yes, No or Unspecified. Only add details you can verify.')}</AppText>
    {FEATURE_CATEGORIES.map(group => <View key={group.key} style={styles.group}>
      <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded: !!open[group.key] }} onPress={() => setOpen(prev => ({ ...prev, [group.key]: !prev[group.key] }))} style={styles.header}>
        <AppText style={styles.title}>{ui(group.label)} {open[group.key] ? '−' : '+'}</AppText>
      </TouchableOpacity>
      {open[group.key] && (groups[group.key] || []).map(feature => {
        const current = value[feature.key] || { available: null, details: {}, description: '' };
        const select = (available) => update(feature.key, available === true ? { available } : { available, details: {}, description: '' });
        return <View key={feature.key} style={styles.feature}>
          <AppText style={styles.title}>{ui(feature.label)}</AppText>
          <View style={styles.choices}>{[[true,'Yes'],[false,'No'],[null,'Unspecified']].map(([option,label]) => <TouchableOpacity accessibilityRole="button" accessibilityState={{ selected: (current.available ?? null) === option }} key={label} style={[styles.choice,(current.available ?? null) === option && styles.selected]} onPress={() => select(option)}><AppText style={[(current.available ?? null) === option && styles.selectedText]}>{ui(label)}</AppText></TouchableOpacity>)}</View>
          {current.available === true && <>
            {getVisibleDetailFields(feature,current.details || {}).map(field => field.type === 'select' ? <View key={field.key}><AppText style={styles.hint}>{ui(field.label)}</AppText><View style={styles.choices}>{(field.options || []).map(option => <TouchableOpacity key={option.value} accessibilityRole="button" accessibilityState={{ selected: current.details?.[field.key] === option.value }} style={[styles.choice,current.details?.[field.key] === option.value && styles.selected]} onPress={() => update(feature.key,{details:{...current.details,[field.key]:option.value}})}><AppText style={[current.details?.[field.key] === option.value && styles.selectedText]}>{ui(option.label)}</AppText></TouchableOpacity>)}</View></View> : <Input key={field.key} compact label={ui(field.label)} value={String(current.details?.[field.key] ?? '')} keyboardType={field.type === 'number' ? 'numeric' : 'default'} placeholder={field.type === 'time' ? 'HH:MM' : undefined} onChangeText={text => update(feature.key,{details:{...current.details,[field.key]:text}})} />)}
            <Input compact label={ui('Notes (optional)')} maxLength={200} value={current.description || ''} onChangeText={description => update(feature.key,{description})} />
          </>}
        </View>;
      })}
    </View>)}
  </View>;
}
const styles=StyleSheet.create({container:{gap:10},title:{fontFamily:typography.medium,fontSize:typeScale.sm,color:colors.ink},hint:{color:colors.muted,fontSize:typeScale.xs},group:{borderWidth:1,borderColor:colors.border,borderRadius:radius.md,overflow:'hidden'},header:{padding:12,backgroundColor:colors.surface},feature:{padding:12,gap:8,borderTopWidth:1,borderColor:colors.border},choices:{flexDirection:'row',flexWrap:'wrap',gap:6},choice:{paddingHorizontal:10,paddingVertical:10,borderRadius:radius.sm,backgroundColor:colors.surface},selected:{backgroundColor:colors.navy},selectedText:{color:colors.white}});
