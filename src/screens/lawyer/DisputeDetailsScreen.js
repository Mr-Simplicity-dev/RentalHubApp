import * as DocumentPicker from 'expo-document-picker';
import {openPrivatePropertyFile} from '../../services/privatePropertyFileService';
import PropertyCaseTools from '../../components/common/PropertyCaseTools';
import handoverCopy from '../../i18n/handoverCopy.cjs';
import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import TextInput from '../../components/common/AppTextInput';
import Icon from 'react-native-vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import Button from '../../components/common/Button';
import { legalService } from '../../services/legalService';
import { colors, radius, shadows, typography, typeScale } from '../../theme';
import { getErrorMessage, pickObject } from '../../utils/http';

import AppText from '../../components/common/AppText';
const DisputeDetailsScreen = ({ navigation, route }) => {
  const interfaceLanguage = useInterfaceLanguage();
  const disputeId = route?.params?.disputeId;
  const [loading, setLoading] = useState(true);
  const [payload, setPayload] = useState(null);

  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation, interfaceLanguage]);

  const loadDispute = async () => {
    if (!disputeId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const response = await legalService.getDisputeDetails(disputeId);
      setPayload(pickObject(response, ['data']));
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: ui("Failed"),
        text2: getErrorMessage(error, 'Could not load dispute details'),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDispute();
  }, [disputeId]);

  const [newMessage, setNewMessage] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);
  const [uploadingEvidence, setUploadingEvidence] = useState(false);

  const sendMessage = async () => {
    const body = newMessage.trim();
    if (!body || sendingMessage) return;
    setSendingMessage(true);
    try {
      await legalService.sendDisputeMessage(disputeId, body);
      setNewMessage('');
      await loadDispute();
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: ui("Could not send"),
        text2: getErrorMessage(error, 'Your message was not sent'),
      });
    } finally {
      setSendingMessage(false);
    }
  };

  const pickAndUploadEvidence = async () => {
    if (uploadingEvidence) return;
    try {
      const result=await DocumentPicker.getDocumentAsync({type:['application/pdf','image/jpeg','image/png'],copyToCacheDirectory:true,multiple:false});
      if(result.canceled)return;const asset=result.assets[0];if(asset.size>10*1024*1024)throw Error('Case evidence must be 10 MB or smaller.');
      setUploadingEvidence(true);
      await legalService.uploadDisputeEvidence(disputeId,{uri:asset.uri,fileName:asset.name,type:asset.mimeType});
      Toast.show({ type: 'success', text1: ui("Evidence uploaded") });
      await loadDispute();
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: ui("Upload failed"),
        text2: getErrorMessage(error, 'Could not upload this file'),
      });
    } finally {
      setUploadingEvidence(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.center, styles.screen]}>
        <ActivityIndicator size="large" color="#0284c7" />
      </View>
    );
  }

  if (!payload?.dispute) {
    return (
      <View style={styles.center}>
        <AppText style={styles.emptyText}>{ui("Dispute details are unavailable.")}</AppText>
      </View>
    );
  }

  const { dispute, messages = [], evidence = [], audit_logs = [], authorized_lawyers = [], timeline = [] } =
    payload;

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {dispute.protection_property_id&&<PropertyCaseTools dispute={dispute} professional={payload.professional_review_allowed} notes={payload.case_notes||[]} onSaved={loadDispute}/>}
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Icon name="arrow-back" size={21} color={colors.ink} />
        </TouchableOpacity>
        <AppText style={styles.topTitle}>{ui("Case file")}</AppText>
        <TouchableOpacity style={styles.refreshButton} onPress={loadDispute}>
          <Icon name="refresh" size={20} color={colors.blue} />
        </TouchableOpacity>
      </View>
      <View style={styles.headerCard}>
        <View style={styles.caseTop}>
          <View style={styles.caseIcon}><Icon name="shield-checkmark-outline" size={23} color={colors.gold} /></View>
          <View style={styles.statusPill}><AppText style={styles.statusText}>{dispute.status || ui("open")}</AppText></View>
        </View>
        <AppText style={styles.eyebrow}>{ui("DISPUTE #")}{dispute.id}</AppText>
        <AppText accessibilityRole="header" style={styles.title}>{dispute.property_title || ui('Property dispute')}</AppText>
        <View style={styles.partyBlock}>
          <View style={styles.partyRow}><AppText style={styles.partyLabel}>{ui("Opened by")}</AppText><AppText style={styles.partyValue}>{dispute.opened_by_name || ui("Unknown")}</AppText></View>
          <View style={styles.partyRow}><AppText style={styles.partyLabel}>{ui("Against")}</AppText><AppText style={styles.partyValue}>{dispute.against_name || dispute.against_email || ui("Unknown")}</AppText></View>
        </View>
        {dispute.responsible_support_name?<AppText style={styles.description}>{(handoverCopy[interfaceLanguage]||handoverCopy.en).lead}: {dispute.responsible_support_name}</AppText>:null}
        {dispute.description ? <AppText style={styles.description}>{dispute.description}</AppText> : null}
        <Button
          title={ui("Verify Evidence Integrity")}
          variant="outline"
          onPress={() => navigation.navigate('VerifyCase', { disputeId: dispute.id })}
          style={styles.marginTop}
        />
      </View>

      <View style={styles.card}>
        <View style={styles.cardHeading}><Icon name="people-outline" size={20} color={colors.blue} /><AppText style={styles.cardTitle}>{ui("Assigned lawyers")}</AppText><AppText style={styles.count}>{authorized_lawyers.length}</AppText></View>
        {authorized_lawyers.length === 0 ? (
          <AppText style={styles.emptyText}>{ui("No authorized lawyers linked to this dispute.")}</AppText>
        ) : (
          authorized_lawyers.map((lawyer) => (
            <View key={lawyer.id} style={styles.listRow}>
              <AppText style={styles.listTitle}>{lawyer.full_name}</AppText>
              <AppText style={styles.listMeta}>{ui("Assigned by")}{lawyer.assigned_by_name || lawyer.client_name || ui("Unknown")}
                {lawyer.client_name ? ui(" for {value0}", {value0: (lawyer.client_name)}) : ''}
              </AppText>
            </View>
          ))
        )}
      </View>

      <View style={styles.card}>
        <View style={styles.cardHeading}><Icon name="git-branch-outline" size={20} color={colors.blue} /><AppText style={styles.cardTitle}>{ui("Dispute timeline")}</AppText><AppText style={styles.count}>{timeline.length}</AppText></View>
        {timeline.length === 0 ? (
          <AppText style={styles.emptyText}>{ui("No timeline entries available.")}</AppText>
        ) : (
          timeline.map((item, index) => (
            <View key={`${item.type}-${index}`} style={styles.timelineRow}>
              <View style={styles.timelineDot} />
              <AppText style={styles.timelineTitle}>{item.summary || item.type}</AppText>
              <AppText style={styles.timelineMeta}>
                {item.actor_name || ui("System")} {item.actor_role ? ui("({value0})", {value0: (item.actor_role)}) : ''}
              </AppText>
              <AppText style={styles.timelineMeta}>
                {item.happened_at ? new Date(item.happened_at).toLocaleString() : ''}
              </AppText>
              {item.details ? (
                <AppText style={styles.timelineDetails}>
                  {typeof item.details === 'string' ? item.details : JSON.stringify(item.details)}
                </AppText>
              ) : null}
            </View>
          ))
        )}
      </View>

      <View style={styles.card}>
        <View style={styles.cardHeading}><Icon name="folder-open-outline" size={20} color={colors.blue} /><AppText style={styles.cardTitle}>{ui("Evidence")}</AppText><AppText style={styles.count}>{evidence.length}</AppText></View>
        {!dispute.is_legally_sealed ? (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={ui("Upload evidence")}
            disabled={uploadingEvidence}
            onPress={pickAndUploadEvidence}
            style={[styles.uploadButton, uploadingEvidence && styles.composerSendDisabled]}
          >
            {uploadingEvidence ? (
              <ActivityIndicator color={colors.white} size="small" />
            ) : (
              <Icon name="cloud-upload-outline" size={16} color={colors.white} />
            )}
            <AppText style={styles.uploadButtonText}>
              {uploadingEvidence ? ui('Uploading…') : ui("Upload evidence")}
            </AppText>
          </TouchableOpacity>
        ) : null}
        {evidence.length === 0 ? (
          <AppText style={styles.emptyText}>{ui("No evidence uploaded.")}</AppText>
        ) : (
          evidence.map((item) => {

            return (
              <View key={item.id} style={styles.listRow}>
                <AppText style={styles.description}>{item.file_name}</AppText><AppText>{ui('Uploaded by')} {item.uploaded_by_name||ui('Unknown')}</AppText><Button title={ui('Open evidence')} variant="outline" onPress={async()=>{try{await openPrivatePropertyFile('/disputes/evidence/'+item.id,{mimeType:item.mime_type,name:item.file_name});}catch(error){Toast.show({type:'error',text1:ui('Open failed'),text2:getErrorMessage(error,'The private evidence could not be opened.')});}}}/>
              </View>
            );
          })
        )}
      </View>

      <View style={styles.card}>
        <View style={styles.cardHeading}><Icon name="chatbubbles-outline" size={20} color={colors.blue} /><AppText style={styles.cardTitle}>{ui("Case messages")}</AppText><AppText style={styles.count}>{messages.length}</AppText></View>
        {!dispute.is_legally_sealed ? (
          <View style={styles.composerRow}>
            <TextInput
              value={newMessage}
              onChangeText={setNewMessage}
              placeholder={ui("Write a message…")}
              placeholderTextColor={colors.muted}
              style={styles.composerInput}
              multiline
              editable={!sendingMessage}
            />
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={ui("Send message")}
              disabled={sendingMessage || !newMessage.trim()}
              onPress={sendMessage}
              style={[
                styles.composerSend,
                (sendingMessage || !newMessage.trim()) && styles.composerSendDisabled,
              ]}
            >
              {sendingMessage ? (
                <ActivityIndicator color={colors.white} size="small" />
              ) : (
                <Icon name="send" size={16} color={colors.white} />
              )}
            </TouchableOpacity>
          </View>
        ) : (
          <AppText style={styles.emptyText}>{ui("This dispute is legally sealed — no further messages can be added.")}</AppText>
        )}
        {messages.length === 0 ? (
          <AppText style={styles.emptyText}>{ui("No messages yet.")}</AppText>
        ) : (
          messages.map((item) => (
            <View key={item.id} style={styles.listRow}>
              <AppText style={styles.listTitle}>{item.sender_name || ui('Unknown sender')}</AppText>
              <AppText style={styles.listMeta}>
                {item.created_at ? new Date(item.created_at).toLocaleString() : ''}
              </AppText>
              <AppText style={styles.timelineDetails}>{item.message}</AppText>
            </View>
          ))
        )}
      </View>

      <View style={styles.card}>
        <View style={styles.cardHeading}><Icon name="finger-print-outline" size={20} color={colors.blue} /><AppText style={styles.cardTitle}>{ui("Legal audit trail")}</AppText><AppText style={styles.count}>{audit_logs.length}</AppText></View>
        {audit_logs.length === 0 ? (
          <AppText style={styles.emptyText}>{ui("No legal audit logs found.")}</AppText>
        ) : (
          audit_logs.map((item) => (
            <View key={item.id} style={styles.listRow}>
              <AppText style={styles.listTitle}>{item.action || ui('Audit log')}</AppText>
              <AppText style={styles.listMeta}>{item.actor_name || ui("System")}</AppText>
              <AppText style={styles.listMeta}>
                {item.created_at ? new Date(item.created_at).toLocaleString() : ''}
              </AppText>
            </View>
          ))
        )}
      </View>
    </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.surface },
  screen: { flex: 1, backgroundColor: colors.surface },
  content: { padding: 18, paddingBottom: 36 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  backButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border },
  refreshButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.surfaceBlue, alignItems: 'center', justifyContent: 'center' },
  topTitle: { fontFamily: typography.semibold, fontSize: typeScale.md, lineHeight: 26, color: colors.ink },
  headerCard: {
    backgroundColor: colors.navy,
    borderRadius: radius.lg,
    padding: 20,
    marginBottom: 12,
    ...shadows.soft,
  },
  caseTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  caseIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.navySoft, alignItems: 'center', justifyContent: 'center' },
  statusPill: { paddingVertical: 6, paddingHorizontal: 11, borderRadius: radius.pill, backgroundColor: '#244572' },
  statusText: { fontFamily: typography.semibold, fontSize: typeScale.xs, lineHeight: 18, color: colors.white, textTransform: 'capitalize' },
  eyebrow: { fontFamily: typography.semibold, fontSize: typeScale.xs, lineHeight: 18, letterSpacing: 0.8, color: colors.gold },
  title: { marginTop: 7, fontFamily: typography.semibold, fontSize: typeScale.xl, lineHeight: 32, color: colors.white },
  partyBlock: { marginTop: 16, padding: 12, borderRadius: radius.md, backgroundColor: colors.navySoft },
  partyRow: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 4 },
  partyLabel: { fontFamily: typography.regular, fontSize: typeScale.xs, lineHeight: 18, color: '#AFC3E6' },
  partyValue: { maxWidth: '67%', textAlign: 'right', fontFamily: typography.medium, fontSize: typeScale.xs, lineHeight: 18, color: colors.white },
  description: { marginTop: 14, fontFamily: typography.regular, color: '#D5E0F2', lineHeight: 20 },
  marginTop: { marginTop: 12 },
  card: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 14,
    marginBottom: 12,
  },
  cardHeading: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  cardTitle: { flex: 1, marginLeft: 8, fontFamily: typography.bold, fontSize: typeScale.base, lineHeight: 24, color: colors.ink },
  count: { minWidth: 25, textAlign: 'center', paddingVertical: 3, paddingHorizontal: 7, borderRadius: radius.pill, overflow: 'hidden', backgroundColor: colors.surfaceBlue, fontFamily: typography.semibold, fontSize: typeScale.xs, lineHeight: 18, color: colors.blue },
  emptyText: { fontFamily: typography.regular, color: colors.muted },
  composerRow: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  composerInput: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    color: colors.ink,
    flex: 1,
    fontFamily: typography.regular,
    maxHeight: 110,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  composerSend: {
    alignItems: 'center',
    backgroundColor: colors.blue,
    borderRadius: 22,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  composerSendDisabled: { opacity: 0.5 },
  uploadButton: {
    alignItems: 'center',
    backgroundColor: colors.blue,
    borderRadius: radius.md,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    marginTop: 12,
    paddingVertical: 11,
  },
  uploadButtonText: {
    color: colors.white,
    fontFamily: typography.semibold,
    fontSize: typeScale.sm,
    lineHeight: 20,
  },
  listRow: {
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  listTitle: { fontFamily: typography.semibold, color: colors.ink },
  listMeta: { marginTop: 4, fontFamily: typography.regular, color: colors.muted },
  timelineRow: {
    position: 'relative',
    paddingLeft: 17,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  timelineDot: { position: 'absolute', top: 15, left: 0, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.blue },
  timelineTitle: { fontFamily: typography.semibold, color: colors.ink },
  timelineMeta: { marginTop: 4, fontFamily: typography.regular, fontSize: typeScale.xs, lineHeight: 18, color: colors.muted },
  timelineDetails: { marginTop: 6, fontFamily: typography.regular, color: colors.text, lineHeight: 18 },
});

export default DisputeDetailsScreen;
