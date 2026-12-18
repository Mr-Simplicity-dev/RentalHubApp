

import RecruitmentOpportunityManager from '../../components/admin/RecruitmentOpportunityManager';
import React, { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AuthContext } from '../../context/AuthContext';
import BrandLogoMark from '../../components/brand/BrandLogoMark';
import { DashboardSearchBar } from '../../components/dashboard/DashboardSearch';
import { Alert, ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import TextInput from '../../components/common/AppTextInput';
import Icon from 'react-native-vector-icons/Ionicons';
import Toast from 'react-native-toast-message';
import recruitmentService from '../../services/recruitmentService';
import { colors, radius, typography, typeScale } from '../../theme';
import { getErrorMessage, pickList, pickObject } from '../../utils/http';
import {
  DashboardNotice,
  DashboardScreen,
  DashboardSection,
  MainActions,
  ServiceGrid,
  StatusCard,
} from '../../components/dashboard/DashboardKit';
import useAdminNotificationHeader from '../../hooks/useAdminNotificationHeader';

import AppText from '../../components/common/AppText';
const statusOptions = ['all', 'submitted', 'under_review', 'shortlisted', 'approved', 'rejected', 'disqualified'];
const paymentOptions = ['all', 'not_applicable', 'pending', 'paid', 'failed'];

const formatCurrency = (value) => (value == null ? '—' : `₦${Number(value || 0).toLocaleString()}`);

const getList = (response) => {
  if (Array.isArray(response?.data?.data)) return response.data.data;
  if (Array.isArray(response?.data)) return response.data;
  return pickList(response, ['data']);
};

const getObject = (response) => {
  if (response?.data?.data && typeof response.data.data === 'object') return response.data.data;
  return pickObject(response?.data || response, ['data']);
};

const Chip = ({ label, active, onPress }) => {  return (<TouchableOpacity
    accessibilityRole="button"
    style={[styles.chip, active && styles.chipActive]}
    onPress={onPress}
  >
    <AppText style={[styles.chipText, active && styles.chipTextActive]}>{label.replace(/_/g, ' ')}</AppText>
  </TouchableOpacity>); };

const ApplicantCard = ({ applicant, onDecision, onReport }) => {

  const score = applicant.interview_score ?? applicant.score;
  const hasViolation = applicant.violation_detected || applicant.status === 'disqualified';

  return (
    <View style={styles.applicantCard}>
      <View style={styles.applicantHeader}>
        <View style={styles.avatar}>
          <AppText style={styles.avatarText}>{String(applicant.full_name || applicant.email_address || '?').slice(0, 1).toUpperCase()}</AppText>
        </View>
        <View style={styles.applicantMain}>
          <AppText style={styles.applicantName}>{applicant.full_name || 'Unnamed applicant'}</AppText>
          <AppText style={styles.applicantMeta}>{applicant.reference_number || applicant.email_address || 'No reference'}</AppText>
        </View>
        <AppText style={[styles.statusBadge, hasViolation && styles.statusDanger]}>{applicant.status || 'draft'}</AppText>
      </View>

      <View style={styles.detailGrid}>
        <AppText style={styles.detailText}>{"Role: "}{applicant.role_title || "N/A"} {applicant.opportunity_type==="volunteer"?'· VOLUNTEER':''}</AppText>
        <AppText style={styles.detailText}>{"Payment: "}{applicant.opportunity_type==="volunteer"?'Not Applicable':(applicant.payment_status||"pending")}</AppText>
        <AppText style={styles.detailText}>{"Location: "}{[applicant.state_name, applicant.lga_name].filter(Boolean).join(', ') || "N/A"}</AppText>
        <AppText style={styles.detailText}>{"Interview: "}{score != null ? `${Math.round(Number(score)) ?? "{value0}"}%` : 'Not completed'}</AppText>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity style={styles.actionButton} onPress={() => onDecision(applicant, 'shortlist')}>
          <AppText style={styles.actionText}>{"Shortlist"}</AppText>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionButton} onPress={() => onDecision(applicant, 'approve')}>
          <AppText style={styles.approveText}>{"Approve"}</AppText>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionButton} onPress={() => onDecision(applicant, 'reject')}>
          <AppText style={styles.rejectText}>{"Reject"}</AppText>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionButton} onPress={() => onReport(applicant)}>
          <AppText style={styles.reportText}>{"Report"}</AppText>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const RecruitmentAdminScreen = ({ navigation }) => {
  const interfaceLanguage = 'en';
  const { user, exitImpersonation, isImpersonating, logout } = useContext(AuthContext) || {};
  const [loading, setLoading] = useState(true);

  useAdminNotificationHeader(navigation);
  const [refreshing, setRefreshing] = useState(false);
  const [status, setStatus] = useState(null);
  const [roles, setRoles] = useState([]);
  const [cycles, setCycles] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [applicants, setApplicants] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [detailModal, setDetailModal] = useState({
    applicant: null,
    loading: false,
    visible: false,
  });
  const [metricDetail, setMetricDetail] = useState(null);
  const [filters, setFilters] = useState({
    opportunity_type: '',
    status: 'all',
    payment_status: 'all',
    cycle_id: '',
    role_id: '',
    search: '',
    page: 1,
  });

  const queryParams = useMemo(() => {
    const params = { limit: 25, page: filters.page };
    if(filters.opportunity_type)params.opportunity_type=filters.opportunity_type;
    if (filters.status !== 'all') params.status = filters.status;
    if (filters.payment_status !== 'all') params.payment_status = filters.payment_status;
    if (filters.cycle_id) params.cycle_id = filters.cycle_id;
    if (filters.role_id) params.role_id = filters.role_id;
    if (filters.search.trim()) params.search = filters.search.trim();
    return params;
  }, [filters, interfaceLanguage]);

  const loadData = useCallback(async ({ soft = false } = {}) => {
    if (soft) setRefreshing(true);
    else setLoading(true);

    try {
      const [statusRes, cyclesRes, rolesRes, analyticsRes, applicantsRes] = await Promise.all([
        recruitmentService.getStatus(),
        recruitmentService.getAdminCycles(),
        recruitmentService.getAdminRoles(),
        recruitmentService.getAnalytics({cycle_id:filters.cycle_id||undefined,opportunity_type:filters.opportunity_type||undefined}),
        recruitmentService.getApplicants(queryParams),
      ]);

      setStatus(getObject(statusRes));
      setCycles(getList(cyclesRes));
      setRoles(getList(rolesRes));
      setAnalytics(getObject(analyticsRes));
      setApplicants(getList(applicantsRes));
      setPagination(applicantsRes?.data?.pagination || applicantsRes?.pagination || null);
    } catch (err) {
      Toast.show({
        type: 'error',
        text1: "Recruitment admin failed",
        text2: getErrorMessage(err, 'Could not load recruitment admin overview'),
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filters.cycle_id, queryParams]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const funnel = Array.isArray(analytics?.conversion_funnel) ? analytics.conversion_funnel : [];
  const paidFees = analytics?.total_fees_collected;
  const completedInterviews = analytics?.interview?.completed;
  const averageScore = analytics?.interview?.average_score;

  const applicantDetailRow=(applicant)=>({title:applicant.full_name||applicant.reference_number||applicant.email_address||'Unnamed applicant',subtitle:[applicant.role_title,applicant.status,applicant.payment_status].filter(Boolean).join(' · ')||'No status recorded',applicant});
  const openMetricDetail=(title,value,rows,note)=>setMetricDetail({title,value,rows,note});
  const scoredRows=()=>applicants.filter(a=>(a.interview_score??a.score)!=null).map(a=>({...applicantDetailRow(a),subtitle:`Interview score ${Math.round(Number(a.interview_score??a.score))}% · ${a.status||'draft'}`}));
  const metricDetails={
    volunteers:()=>openMetricDetail('Volunteers',analytics?.volunteer_applicants==null?'—':String(analytics.volunteer_applicants),applicants.filter(a=>a.opportunity_type==='volunteer').map(applicantDetailRow),'Volunteer applicants in the currently loaded list. Tap a person for the full record.'),
    applicants:()=>openMetricDetail('Applicants',String(analytics?.total_applicants||pagination?.total||applicants.length),applicants.map(applicantDetailRow),'Applicants matching the current filters. Tap a person for the full record.'),
    fees:()=>openMetricDetail('Fees',formatCurrency(paidFees),applicants.filter(a=>a.payment_status==='paid').map(applicantDetailRow),'Total fees collected, with paid applicants in the currently loaded list.'),
    interviews:()=>openMetricDetail('Interviews',completedInterviews==null?'—':String(completedInterviews),scoredRows(),'Completed interviews, with scored applicants in the currently loaded list.'),
    averageScore:()=>openMetricDetail('Avg score',averageScore==null?'—':`${Math.round(Number(averageScore))}%`,scoredRows(),'Average interview score across completed interviews.'),
  };

  const updateFilter = (key, value) => {
    setFilters((current) => ({ ...current, [key]: value, page: 1 }));
  };

  const confirmDecision = (applicant, action) => {
    const actionLabel = action === 'shortlist' ? 'shortlist' : action;
    Alert.alert(
      `${actionLabel.charAt(0).toUpperCase()}${actionLabel.slice(1)} applicant?`,
      `${applicant.full_name || applicant.reference_number || "This applicant"} will be marked ${actionLabel}.`,
      [
        { text: "Cancel", style: 'cancel' },
        {
          text: actionLabel,
          style: action === 'reject' ? 'destructive' : 'default',
          onPress: async () => {
            try {
              const payload = { notes: `Updated from Amana RentalHub mobile recruitment admin` };
              if (action === 'approve') await recruitmentService.approveApplicant(applicant.id, payload);
              if (action === 'reject') await recruitmentService.rejectApplicant(applicant.id, { ...payload, reason: 'Rejected from mobile recruitment admin' });
              if (action === 'shortlist') await recruitmentService.shortlistApplicant(applicant.id, payload);
              Toast.show({ type: 'success', text1: `Applicant ${actionLabel ?? "{value0}"}ed` });
              loadData({ soft: true });
            } catch (err) {
              Toast.show({
                type: 'error',
                text1: "Decision failed",
                text2: getErrorMessage(err, 'Could not update applicant'),
              });
            }
          },
        },
      ]
    );
  };

  const closeApplicantDetails = () => {
    setDetailModal({ applicant: null, loading: false, visible: false });
  };

  const openApplicantReport = async (applicant) => {
    setDetailModal({ applicant, loading: true, visible: true });
    try {
      const response = await recruitmentService.getApplicantDetail(applicant.id);
      setDetailModal({
        applicant: {
          ...applicant,
          ...getObject(response),
        },
        loading: false,
        visible: true,
      });
    } catch (err) {
      setDetailModal({ applicant, loading: false, visible: true });
      Toast.show({
        type: 'error',
        text1: "Applicant details unavailable",
        text2: getErrorMessage(err, 'Could not load the full applicant record'),
      });
    }
  };

  // Same session action the account pills offered, now a grid item below:
  // Profile stays on the header avatar (top-right) and is not duplicated.
  const confirmSessionAction = () => {
    if (isImpersonating) {
      Alert.alert(
        "Exit impersonation",
        "Return to your original super-admin dashboard?",
        [
          { text: "Cancel", style: 'cancel' },
          {
            text: "Exit admin",
            onPress: () => {
              exitImpersonation().catch((error) => {
                Alert.alert(
                  "Could not exit impersonation",
                  error?.message || "Please sign out and sign in again."
                );
              });
            },
          },
        ]
      );
      return;
    }
    Alert.alert("Logout", "Do you want to sign out of this admin session?", [
      { text: "Cancel", style: 'cancel' },
      { text: "Logout", style: 'destructive', onPress: logout },
    ]);
  };

  const sendExportEmail = () => {
    Alert.alert(
      "Email recruitment export?",
      "This sends a CSV export for the current filters to the configured recruitment email.",
      [
        { text: "Cancel", style: 'cancel' },
        {
          text: "Send export",
          onPress: async () => {
            try {
              await recruitmentService.emailDocuments({
                ...queryParams,
                application_ids: applicants.map((applicant) => applicant.id).filter(Boolean),
              });
              Toast.show({ type: 'success', text1: "Recruitment export sent" });
            } catch (err) {
              Toast.show({
                type: 'error',
                text1: "Export failed",
                text2: getErrorMessage(err, 'Could not send recruitment export'),
              });
            }
          },
        },
      ]
    );
  };

  const searchItems = [
    { label: "Profile", icon: 'person-circle-outline', destination: 'Profile', onPress: () => navigation.navigate('Profile') },
    ...applicants.map((applicant) => ({
      label: applicant.full_name || applicant.reference_number || applicant.email_address || 'Unnamed applicant',
      subLabels: [applicant.role_title, applicant.status, applicant.reference_number].filter(Boolean),
      icon: 'person-outline',
      destination: `applicant:${applicant.id}`,
      onPress: () => openApplicantReport(applicant),
    })),
    ...funnel.map((item) => ({
      label: String(item.status || 'unknown').replace(/_/g, ' '),
      subLabels: ["Hiring funnel"],
      icon: 'filter-outline',
      destination: `recruitment-funnel:${item.status || 'unknown'}`,
      onPress: () => openMetricDetail(String(item.status || 'unknown').replace(/_/g, ' '), String(item.count || 0), applicants.filter((a) => a.status === item.status).map(applicantDetailRow), 'Applicants at this stage in the currently loaded list. Tap a person for the full record.'),
    })),
  ];

  return (
    <DashboardScreen refreshing={loading || refreshing} onRefresh={() => loadData({ soft: true })} showSearch={false} searchItems={searchItems}>
      {/* Fintech layout/grouping only, in Amana RentalHub colours: navy
          brand panel (real logo, Amana in its original burgundy
          AmanaScript — never yellow), scoped search under the panel,
          status card with real figures, 4 round main actions, one white
          grouped grid (first 8, More +8). Bell/avatar stay in the
          navigation header (top-right); no headset for this staff
          dashboard and none is duplicated in the panel. Metric items
          keep opening their detail modal, from the main actions / grid. */}
      <View style={styles.brandPanel}>
        <BrandLogoMark size={42} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText numberOfLines={1} style={styles.brandLine}>
            <AppText style={styles.brandAmana}>Amana </AppText>RentalHub
          </AppText>
          <AppText style={styles.brandEyebrow}>RECRUITMENT ADMIN</AppText>
          <AppText accessibilityRole="header" style={styles.brandTitle}>Hello, {String(user?.full_name || 'there').split(' ')[0]}</AppText>
        </View>
      </View>
      <DashboardSearchBar />
      <StatusCard
        tourTarget="recruitment_overview"
        name={String(user?.full_name || 'Recruitment Admin').toUpperCase()}
        meta={"Hiring command centre"}
        leftLabel={"Applicants"}
        leftValue={loading && !analytics && !applicants.length ? '—' : String(analytics?.total_applicants ?? pagination?.total ?? applicants.length)}
        rightLabel={"Volunteers"}
        rightValue={analytics?.volunteer_applicants == null ? '—' : String(analytics.volunteer_applicants)}
        footer={`Fees: ${formatCurrency(paidFees)} · Interviews: ${completedInterviews == null ? '—' : completedInterviews} · Avg score: ${averageScore == null ? '—' : `${Math.round(Number(averageScore))}%`}`}
        searchOnPress={metricDetails.applicants}
        onRightSearchPress={metricDetails.volunteers}
      />
      {/* Destinations match the status card's derived destinations for
          Applicants/Volunteers so search shows each label once. */}
      <MainActions actions={[
        { label: "Applicants", icon: 'people-outline', color: colors.blue, badge: loading && !analytics && !applicants.length ? undefined : String(analytics?.total_applicants ?? pagination?.total ?? applicants.length), destination: 'recruitment_overview-left', onPress: metricDetails.applicants },
        { label: "Volunteers", icon: 'heart-outline', color: colors.success, badge: analytics?.volunteer_applicants == null ? undefined : String(analytics.volunteer_applicants), destination: 'recruitment_overview-right', onPress: metricDetails.volunteers },
        { label: "Fees", icon: 'card-outline', color: colors.blue, destination: 'recruitment-fees', onPress: metricDetails.fees },
        { label: "Interviews", icon: 'videocam-outline', color: colors.success, badge: completedInterviews == null ? undefined : String(completedInterviews), destination: 'recruitment-interviews', onPress: metricDetails.interviews },
      ]} />
      <ServiceGrid services={[
        { label: "Avg score", icon: 'school-outline', badge: averageScore == null ? undefined : `${Math.round(Number(averageScore))}%`, destination: 'recruitment-averageScore', onPress: metricDetails.averageScore },
        { label: "Email filtered CSV export", subLabels: ["Send applicant summary for the current filters."], icon: 'mail-outline', tourTarget: 'recruitment_reports', destination: 'recruitment-email-export', onPress: sendExportEmail },
        ...(user?.user_type !== 'super_admin' ? [{ label: "Staff ID", icon: 'id-card-outline', destination: 'MyStaffIdentity', onPress: () => navigation.navigate('MyStaffIdentity') }] : []),
        ...((navigation.getState?.()?.routeNames || []).includes('Careers') ? [{ label: "Careers", icon: 'briefcase-outline', destination: 'Careers', onPress: () => navigation.navigate('Careers') }] : []),
        { label: "Settings", icon: 'settings-outline', destination: 'Settings', onPress: () => navigation.navigate('Settings') },
        { label: isImpersonating ? "Exit admin" : "Logout", icon: isImpersonating ? 'return-up-back-outline' : 'log-out-outline', destination: 'recruitment-session-action', onPress: confirmSessionAction },
      ]} />

      <RecruitmentOpportunityManager status={status} cycles={cycles} roles={roles} onSaved={loadData} />
      <DashboardSection title={"Recruitment status"}>
        <DashboardNotice
          title={status?.is_active ? 'Recruitment is open' : 'Recruitment is closed'}
          message={status?.message || 'Use this workspace to monitor cycles, roles, applicants and hiring decisions.'}
          variant={status?.is_active ? 'info' : 'warning'}
        />
      </DashboardSection>

      <DashboardSection
        title={"Filters"}
        subtitle={"Narrow candidates by status, payment, cycle, role, and search text."}
        tourTarget="recruitment_filters"
      >
        <TextInput
          value={filters.search}
          onChangeText={(search) => updateFilter('search', search)}
          placeholder={"Search name, email, phone or reference"}
          placeholderTextColor={colors.muted}
          style={styles.searchInput}
        />

        <AppText style={styles.filterLabel}>{"Opportunity type"}</AppText><View style={styles.chipRow}>{['','employment','volunteer'].map(type=><Chip key={type||'all'} label={type||'All opportunities'} active={filters.opportunity_type===type} onPress={()=>{updateFilter('opportunity_type',type);updateFilter('payment_status','all');}}/>)}</View>
        <AppText style={styles.filterLabel}>{"Status"}</AppText>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {statusOptions.map((option) => (
            <Chip key={option} label={option} active={filters.status === option} onPress={() => updateFilter('status', option)} />
          ))}
        </ScrollView>

        <AppText style={styles.filterLabel}>{"Payment"}</AppText>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {paymentOptions.map((option) => (
            <Chip key={option} label={option} active={filters.payment_status === option} onPress={() => updateFilter('payment_status', option)} />
          ))}
        </ScrollView>

        <AppText style={styles.filterLabel}>{"Cycles"}</AppText>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          <Chip label={"All cycles"} active={!filters.cycle_id} onPress={() => updateFilter('cycle_id', '')} />
          {cycles.map((cycle) => (
            <Chip
              key={String(cycle.id)}
              label={cycle.title || cycle.name || `Cycle ${cycle.id ?? "{value0}"}`}
              active={String(filters.cycle_id) === String(cycle.id)}
              onPress={() => updateFilter('cycle_id', String(cycle.id))}
            />
          ))}
        </ScrollView>

        <AppText style={styles.filterLabel}>{"Roles"}</AppText>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          <Chip label={"All roles"} active={!filters.role_id} onPress={() => updateFilter('role_id', '')} />
          {roles.map((role) => (
            <Chip
              key={String(role.id)}
              label={role.title || `Role ${role.id ?? "{value0}"}`}
              active={String(filters.role_id) === String(role.id)}
              onPress={() => updateFilter('role_id', String(role.id))}
            />
          ))}
        </ScrollView>
      </DashboardSection>

      <DashboardSection
        title={"Hiring funnel"}
        subtitle={"Status breakdown from the current analytics set."}
      >
        <View style={styles.funnelGrid}>
          {funnel.length ? funnel.map((item) => (
            <TouchableOpacity key={item.status || 'unknown'} accessibilityRole="button" accessibilityLabel={`${String(item.status || 'unknown').replace(/_/g, ' ')} details`} style={styles.funnelCard} onPress={()=>openMetricDetail(String(item.status||'unknown').replace(/_/g,' '),String(item.count||0),applicants.filter(a=>a.status===item.status).map(applicantDetailRow),'Applicants at this stage in the currently loaded list. Tap a person for the full record.')}>
              <AppText style={styles.funnelLabel}>{String(item.status || 'unknown').replace(/_/g, ' ')}</AppText>
              <AppText style={styles.funnelValue}>{item.count || 0}</AppText>
            </TouchableOpacity>
          )) : (
            <View style={styles.funnelCard}>
              <AppText style={styles.funnelLabel}>{"No funnel data"}</AppText>
              <AppText style={styles.funnelValue}>0</AppText>
            </View>
          )}
        </View>
      </DashboardSection>

      <DashboardSection
        title={"Candidates"}
        subtitle={`${(pagination?.total || applicants.length) ?? "{value0}"} matching applicants`}
        tourTarget="recruitment_candidates"
      >
        {applicants.map((applicant) => (
          <ApplicantCard
            key={String(applicant.id)}
            applicant={applicant}
            onDecision={confirmDecision}
            onReport={openApplicantReport}
          />
        ))}
        {!applicants.length ? (
          <View style={styles.emptyCard}>
            <Icon name="search-outline" size={24} color={colors.muted} />
            <AppText style={styles.emptyText}>{"No applicants match the current filters."}</AppText>
          </View>
        ) : null}
      </DashboardSection>

      <Modal animationType="slide" transparent visible={Boolean(metricDetail)} onRequestClose={() => setMetricDetail(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setMetricDetail(null)}>
          <Pressable style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View>
                <AppText style={styles.modalEyebrow}>{"RECRUITMENT DETAILS"}</AppText>
                <AppText style={styles.modalTitle}>{metricDetail?.title}</AppText>
                <AppText style={styles.modalMuted}>{metricDetail?.value}</AppText>
              </View>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close details" onPress={() => setMetricDetail(null)}>
                <Icon name="close" size={22} color={colors.muted} />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={styles.detailList}>
              {metricDetail?.note ? <AppText style={styles.modalMuted}>{metricDetail.note}</AppText> : null}
              {metricDetail?.rows?.length ? metricDetail.rows.map((row, index) => (
                <TouchableOpacity key={`${row.applicant?.id || row.title}-${index}`} accessibilityRole="button" style={styles.detailRow} onPress={() => { setMetricDetail(null); openApplicantReport(row.applicant); }}>
                  <View style={{ flex: 1 }}>
                    <AppText style={styles.detailLabel}>{row.title}</AppText>
                    <AppText style={styles.detailValue}>{row.subtitle}</AppText>
                  </View>
                  <Icon name="chevron-forward" size={18} color={colors.muted} />
                </TouchableOpacity>
              )) : <AppText style={styles.modalMuted}>{"No matching records in the currently loaded list."}</AppText>}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        animationType="slide"
        transparent
        visible={detailModal.visible}
        onRequestClose={closeApplicantDetails}
      >
        <Pressable style={styles.modalBackdrop} onPress={closeApplicantDetails}>
          <Pressable style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View>
                <AppText style={styles.modalEyebrow}>{"APPLICANT REPORT"}</AppText>
                <AppText style={styles.modalTitle}>
                  {detailModal.applicant?.full_name || 'Applicant details'}
                </AppText>
              </View>
              <TouchableOpacity accessibilityRole="button" onPress={closeApplicantDetails}>
                <Icon name="close" size={22} color={colors.muted} />
              </TouchableOpacity>
            </View>

            {detailModal.loading ? (
              <View style={styles.modalLoading}>
                <ActivityIndicator color={colors.blue} />
                <AppText style={styles.modalMuted}>{"Loading applicant record…"}</AppText>
              </View>
            ) : (
              <ScrollView contentContainerStyle={styles.detailList}>
                {[
                  ['Reference', detailModal.applicant?.reference_number],
                  ['Email', detailModal.applicant?.email_address],
                  ['Phone', detailModal.applicant?.phone_number],
                  ['Role', detailModal.applicant?.role_title],
                  ['Preferred service location', [detailModal.applicant?.preferred_service_state,detailModal.applicant?.preferred_service_lga].filter(Boolean).join(', ') || 'Not provided'],
                  ['Location', [detailModal.applicant?.state_name, detailModal.applicant?.lga_name].filter(Boolean).join(', ')],
                  ['Status', detailModal.applicant?.status],
                  ['Payment', detailModal.applicant?.opportunity_type==='volunteer'?'Not Applicable':detailModal.applicant?.payment_status],
                  ['Opportunity type',detailModal.applicant?.opportunity_type||'employment'],
                  ['Volunteer motivation',detailModal.applicant?.volunteer_motivation],
                  ['Availability',detailModal.applicant?.availability],
                  ['Interview score', detailModal.applicant?.interview_score ?? detailModal.applicant?.score],
                  ['Education', detailModal.applicant?.highest_education],
                  ['Experience', detailModal.applicant?.years_of_experience],
                  ['Submitted', detailModal.applicant?.created_at],
                ].map(([label, value]) => (
                  <View key={label} style={styles.detailRow}>
                    <AppText style={styles.detailLabel}>{label}</AppText>
                    <AppText style={styles.detailValue}>{value || "N/A"}</AppText>
                  </View>
                ))}
                {detailModal.applicant?.suitability_reason ? (
                  <View style={styles.detailBlock}>
                    <AppText style={styles.detailLabel}>{"Suitability note"}</AppText>
                    <AppText style={styles.detailValue}>{detailModal.applicant.suitability_reason}</AppText>
                  </View>
                ) : null}
              </ScrollView>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </DashboardScreen>
  );
};

const styles = StyleSheet.create({
  brandPanel: { backgroundColor: colors.accountNavy || colors.navy, borderRadius: radius.lg, padding: 14, marginBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  brandLine: { color: colors.white, fontFamily: typography.bold, fontSize: 17, lineHeight: 22 },
  // Amana keeps its ORIGINAL burgundy colour and script font — never yellow.
  brandAmana: { color: '#a12a40', fontFamily: 'AmanaScript', fontSize: 20, letterSpacing: 0.5 },
  brandEyebrow: { color: colors.gold, fontFamily: typography.bold, fontSize: 12, lineHeight: 18, letterSpacing: 0.8 },
  brandTitle: { color: colors.white, fontFamily: typography.semibold, fontSize: 20, lineHeight: 26, marginTop: 2 },
  searchInput: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    color: colors.ink,
    fontFamily: typography.medium,
    fontSize: typeScale.sm,
    lineHeight: 20,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  filterLabel: {
    color: colors.ink,
    fontFamily: typography.bold,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 7,
  },
  chipRow: {
    gap: 8,
    paddingVertical: 2,
  },
  chip: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  chipActive: {
    backgroundColor: colors.blue,
    borderColor: colors.blue,
  },
  chipText: {
    color: colors.text,
    fontFamily: typography.semibold,
    fontSize: typeScale.xs,
    lineHeight: 18,
    textTransform: 'capitalize',
  },
  chipTextActive: {
    color: colors.white,
  },
  funnelGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  funnelCard: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    padding: 12,
    width: '48%',
  },
  funnelLabel: {
    color: colors.muted,
    fontFamily: typography.semibold,
    fontSize: typeScale.xs,
    lineHeight: 18,
    textTransform: 'capitalize',
  },
  funnelValue: {
    color: colors.ink,
    fontFamily: typography.bold,
    fontSize: typeScale.xl,
    lineHeight: 32,
    marginTop: 4,
  },
  applicantCard: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    padding: 14,
  },
  applicantHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  avatar: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBlue,
    borderRadius: 18,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  avatarText: {
    color: colors.blue,
    fontFamily: typography.bold,
    fontSize: 16,
  },
  applicantMain: {
    flex: 1,
  },
  applicantName: {
    color: colors.ink,
    fontFamily: typography.bold,
    fontSize: typeScale.base,
    lineHeight: 24,
  },
  applicantMeta: {
    color: colors.muted,
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 2,
  },
  statusBadge: {
    backgroundColor: colors.surfaceBlue,
    borderRadius: radius.pill,
    color: colors.success,
    fontFamily: typography.bold,
    fontSize: 13,
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 4,
    textTransform: 'capitalize',
  },
  statusDanger: {
    backgroundColor: '#FEF3F2',
    color: colors.danger,
  },
  detailGrid: {
    gap: 3,
    marginTop: 11,
  },
  detailText: {
    color: colors.text,
    fontFamily: typography.regular,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  actionButton: {
    backgroundColor: colors.surfaceBlue,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  actionText: {
    color: colors.blue,
    fontFamily: typography.bold,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  approveText: {
    color: colors.success,
    fontFamily: typography.bold,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  rejectText: {
    color: colors.danger,
    fontFamily: typography.bold,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  reportText: {
    color: colors.navy,
    fontFamily: typography.bold,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  emptyCard: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: 8,
    padding: 18,
  },
  emptyText: {
    color: colors.muted,
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
    textAlign: 'center',
  },
  modalBackdrop: {
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '82%',
    padding: 18,
  },
  modalHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalEyebrow: {
    color: colors.blue,
    fontFamily: typography.bold,
    fontSize: typeScale.xs,
    lineHeight: 18,
    letterSpacing: 0.5,
  },
  modalTitle: {
    color: colors.ink,
    fontFamily: typography.semibold,
    fontSize: typeScale.lg,
    lineHeight: 28,
    marginTop: 3,
  },
  modalLoading: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 28,
  },
  modalMuted: {
    color: colors.muted,
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  detailList: {
    gap: 9,
    paddingBottom: 22,
  },
  detailRow: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    padding: 11,
  },
  detailBlock: {
    backgroundColor: '#F8FAFC',
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    padding: 12,
  },
  detailLabel: {
    color: colors.muted,
    fontFamily: typography.semibold,
    fontSize: typeScale.xs,
    lineHeight: 18,
    textTransform: 'uppercase',
  },
  detailValue: {
    color: colors.ink,
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 3,
  },
});

export default RecruitmentAdminScreen;
