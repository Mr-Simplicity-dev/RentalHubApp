

import { typeScale } from '../../theme';
import React, { useCallback, useEffect, useState } from 'react';
import {StyleSheet, TouchableOpacity, View} from 'react-native';
import Toast from 'react-native-toast-message';
import Button from '../common/Button';
import OperationNoteModal from './OperationNoteModal';
import { propertyAlertAdminService } from '../../services/propertyAlertAdminService';
import { getErrorMessage, pickList } from '../../utils/http';

import AppText from '../../components/common/AppText';
const SUPPORT_STATUSES = [
  ['pending_support_review', 'Pending Review'],
  ['approved_assigned', 'Approved'],
  ['rejected', 'Rejected'],
  ['sourcing', 'Sourcing'],
  ['lga_coverage_missing', 'LGA Missing'],
  ['fulfilled', 'Fulfilled'],
  ['all', 'All'],
];

const STATE_STATUSES = [
  ['approved_assigned', 'Assigned'],
  ['sourcing', 'Sourcing'],
  ['lga_coverage_missing', 'LGA Missing'],
  ['fulfilled', 'Fulfilled'],
  ['all', 'All'],
];

const PropertyRequestWorkflowSection = ({
  mode = 'support',
  title = 'Tenant Property Requests',
}) => {

  const [loading, setLoading] = useState(false);
  const [requests, setRequests] = useState([]);
  const [status, setStatus] = useState(
    mode === 'support' ? 'pending_support_review' : 'approved_assigned'
  );
  const [pendingAction, setPendingAction] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [visibleRequests, setVisibleRequests] = useState(8);

  const statusOptions = mode === 'support' ? SUPPORT_STATUSES : STATE_STATUSES;
  // An unknown mode must not silently fall through to state actions.
  if (mode !== 'support' && mode !== 'state') return null;

  const loadRequests = useCallback(async () => {
    try {
      setLoading(true);
      const response = await propertyAlertAdminService.listRequests({ status, limit: 50 });
      setRequests(pickList(response, ['data']) || []);
      setLoadError(false);
    } catch (error) {
      setLoadError(true);
      Toast.show({
        type: 'error',
        text1: "Load failed",
        text2: getErrorMessage(error, 'Could not load property requests'),
      });
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const supportReview = (request, decision) => {
    setPendingAction({ kind: 'support', request, action: decision });
  };

  const stateAction = (request, action) => {
    setPendingAction({ kind: 'state', request, action });
  };

  const submitPendingAction = async (note) => {
    if (!pendingAction) return;

    try {
      setLoading(true);
      if (pendingAction.kind === 'support') {
        await propertyAlertAdminService.supportReview(pendingAction.request.id, {
          decision: pendingAction.action,
          review_note: note || undefined,
        });
      } else {
        await propertyAlertAdminService.stateAction(pendingAction.request.id, {
          action: pendingAction.action,
          note: note || undefined,
        });
      }
      Toast.show({ type: 'success', text1: "Request updated" });
      setPendingAction(null);
      await loadRequests();
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: "Failed",
        text2: getErrorMessage(error, 'Could not update request'),
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <AppText style={styles.heading}>{title}</AppText>
      <View style={styles.chipRow}>
        {statusOptions.map(([value, label]) => (
          <TouchableOpacity
            key={value}
            style={[styles.chip, status === value && styles.chipActive]}
            onPress={() => setStatus(value)}
          >
            <AppText style={[styles.chipText, status === value && styles.chipTextActive]}>
              {label}
            </AppText>
          </TouchableOpacity>
        ))}
      </View>
      <Button title={"Refresh"} onPress={loadRequests} loading={loading} />

      {requests.length === 0 ? (
        <AppText style={styles.meta}>{loadError ? "Could not load requests. Reconnect and refresh." : "No requests for this filter."}</AppText>
      ) : (
        <>
        {requests.slice(0, visibleRequests).map((item) => (
          <View key={item.id} style={styles.card}>
            <AppText style={styles.cardTitle}>
              {item.full_name || "Tenant"} · {item.state_name || "State"}
              {item.lga_name ? ` · ${item.lga_name}` : ''}
            </AppText>
            <AppText style={styles.meta}>{"Status: "}{statusOptions.find(([value]) => value === item.workflow_status)?.[1] || item.workflow_status}</AppText>
            {item.min_price != null || item.max_price != null ? (
              <AppText style={styles.meta}>{"Budget: "}{[
                item.min_price == null ? null : `₦${Number(item.min_price).toLocaleString()}`,
                item.max_price == null ? null : `₦${Number(item.max_price).toLocaleString()}`,
              ].filter(Boolean).join(' – ')}
              </AppText>
            ) : null}
            {mode === "support" ? (
              <View style={styles.row}>
                <TouchableOpacity onPress={() => supportReview(item, 'approved')}>
                  <AppText style={styles.link}>{"Approve"}</AppText>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => supportReview(item, 'rejected')}>
                  <AppText style={styles.danger}>{"Reject"}</AppText>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.row}>
                <TouchableOpacity onPress={() => stateAction(item, 'sourcing')}>
                  <AppText style={styles.link}>{"Sourcing"}</AppText>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => stateAction(item, 'fulfilled')}>
                  <AppText style={styles.link}>{"Fulfilled"}</AppText>
                </TouchableOpacity>
              </View>
            )}
          </View>
        ))}
        {visibleRequests < requests.length ? (
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="More" onPress={() => setVisibleRequests((count) => count + 8)} style={styles.moreButton}>
            <AppText style={styles.link}>{"More"}</AppText>
          </TouchableOpacity>
        ) : null}
        </>
      )}

      <OperationNoteModal
        visible={Boolean(pendingAction)}
        title={
          pendingAction?.kind === "support"
            ? pendingAction?.action === "approved"
              ? 'Approve property request'
              : 'Reject property request'
            : pendingAction?.action === "fulfilled"
              ? 'Mark request fulfilled'
              : 'Start property sourcing'
        }
        message={"Add context for the audit history, or continue without a note."}
        label={"Review note"}
        placeholder={"Optional context for this decision"}
        confirmText={
          pendingAction?.action === "approved"
            ? "Approve"
            : pendingAction?.action === "rejected"
              ? "Reject"
              : pendingAction?.action === "fulfilled"
                ? 'Mark fulfilled'
                : 'Start sourcing'
        }
        icon={
          pendingAction?.action === 'rejected'
            ? 'close-circle-outline'
            : 'checkmark-circle-outline'
        }
        variant={pendingAction?.action === 'rejected' ? 'danger' : 'primary'}
        required={false}
        loading={loading}
        onCancel={() => setPendingAction(null)}
        onConfirm={submitPendingAction}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: 8, marginTop: 12 },
  heading: { fontSize: typeScale.base, lineHeight: 24, fontWeight: '700', color: '#0f172a' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chipActive: { backgroundColor: '#1769E0', borderColor: '#1769E0' },
  chipText: { fontSize: typeScale.xs, lineHeight: 18, color: '#334155' },
  chipTextActive: { color: '#fff' },
  card: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  cardTitle: { fontSize: typeScale.sm, lineHeight: 20, fontWeight: '600', color: '#0f172a' },
  meta: { fontSize: typeScale.xs, lineHeight: 18, color: '#64748b', marginTop: 4 },
  row: { flexDirection: 'row', gap: 16, marginTop: 8 },
  link: { color: '#2563eb', fontWeight: '600' },
  danger: { color: '#dc2626', fontWeight: '600' },
  moreButton: { alignItems: 'center', justifyContent: 'center', minHeight: 48 },
});

export default PropertyRequestWorkflowSection;
