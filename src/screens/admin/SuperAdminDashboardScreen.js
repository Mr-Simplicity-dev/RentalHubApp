import LawyerTransfers from '../../components/admin/LawyerTransfers';
import OperationsAnalytics from '../../components/admin/OperationsAnalytics';
import CallSoundSettings from '../../components/calls/CallSoundSettings';
import HeadphoneSupportButton from '../../components/calls/HeadphoneSupportButton';
import BrandLogoMark from '../../components/brand/BrandLogoMark';
import {getReviewStatus, getReviewStatusLabel} from '../../utils/verificationStatus.cjs';
import React, { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Image, Modal, ScrollView, StyleSheet, Switch, TouchableOpacity, View } from 'react-native';
import TextInput from '../../components/common/AppTextInput';
import Toast from 'react-native-toast-message';
import Input from '../../components/common/Input';
import BaseButton from '../../components/common/Button';
import SelectField from '../../components/common/SelectField';
import OptionPickerModal from '../../components/common/OptionPickerModal';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import EmptyState from '../../components/common/EmptyState';
import StatusBadge from '../../components/common/StatusBadge';
import AdminAccountActions from '../../components/admin/AdminAccountActions';
import OperationNoteModal from '../../components/admin/OperationNoteModal';
import { superAdminService } from '../../services/superAdminService';
import { getIdentityRequirements } from '../../utils/identityReview.cjs';
import { authService } from '../../services/authService';
import useUnreadActivity from '../../hooks/useUnreadActivity';
import { API_BASE_URL } from '../../services/api';
import { storageService } from '../../services/storageService';
import { getErrorMessage, pickList, pickObject } from '../../utils/http';
import { createNativePassportPhotoSource, getPassportPhotoFilename, isValidPassportPhotoFilename } from '../../utils/privatePassportPhoto.cjs';
import { formatDisplayValue, isPlainTextValue } from '../../utils/display';
import FlagsSection from '../../components/admin/FlagsSection';
import RegistrationAccessSection from '../../components/admin/RegistrationAccessSection';
import TenancyWorkflowSection from '../../components/admin/TenancyWorkflowSection';
import PropertyRequestWorkflowSection from '../../components/admin/PropertyRequestWorkflowSection';
import {
  ActionRow,
  AlertBanner,
  MainActions,
  ServiceGrid,
  StatusCard,
} from '../../components/dashboard/DashboardKit';
import { DashboardSearchBar, DashboardSearchProvider } from '../../components/dashboard/DashboardSearch';
import { AuthContext } from '../../context/AuthContext';
import { colors, typography, radius, typeScale } from '../../theme';
import TourTarget from '../../components/tour/TourTarget';
import {
  TourScrollProvider,
  useTourScrollController,
} from '../../components/tour/TourScrollContext';
import { useAccessibilityPreferences } from '../../hooks/useAccessibilityPreferences';
import Icon from 'react-native-vector-icons/Ionicons';

import AppText from '../../components/common/AppText';
import UserAvatar from '../../components/common/UserAvatar';

const Button = ({ style, textStyle, ...props }) => (
  <BaseButton
    {...props}
    style={[styles.dashboardButton, style]}
    textStyle={[styles.dashboardButtonText, textStyle]}
  />
);

const sections = [
  'call_settings',
  'overview',
  'users',
  'verifications',
  'moderation',
  'lawyer_invites',
  'analytics',
  'platform_lawyers',
  'platform_agents',
  'lawyer_activity',
  'admin_management',
  'pending_approvals',
  'property_requests',
  'pricing',
  'registration_access',
  'properties',
  'reports',
  'broadcasts',
  'ad_spaces',
  'flags',
  'sfa_permissions',
  'fraud',
  'logs',
];

// One home for every super-admin workspace, grouped by the job it belongs to.
// An item either switches an inline section (`section`) or opens a separate screen (`route`).
const WORKSPACE_GROUPS = [
  {
    title: 'People & Verification',
    icon: 'people-outline',
    items: [
      { label: 'Users', section: 'users', icon: 'people-outline' },
      { label: 'Verifications', section: 'verifications', icon: 'shield-checkmark-outline' },
      { label: 'Security Devices', route: 'SecurityDevices', icon: 'shield-checkmark-outline' },
      { label: 'Lawyer Invites', section: 'lawyer_invites', icon: 'mail-outline' },
      { label: 'Admin Management', section: 'admin_management', icon: 'construct-outline' },
      { label: 'Code of Conduct management', route: 'AdminConduct', icon: 'document-text-outline' },
      { label: 'Pending Approvals', section: 'pending_approvals', icon: 'hourglass-outline' },
      { label: 'Assisted registration', route: 'AssistedRegistration', icon: 'person-add-outline' },
      { label: 'Admin Accounts & Reminders', route: 'AdminAccounts', icon: 'person-add-outline' },
      { label: 'Staff Identity Management', route: 'StaffIdentityManagement', icon: 'id-card-outline' },
      { label: 'Verify Staff Portal', route: 'VerifyStaff', icon: 'shield-checkmark-outline' },
      { label: 'Applications', route: 'AdminApplications', icon: 'documents-outline' },
      { label: 'Agent Assignments', route: 'AdminAgentAssignments', icon: 'people-circle-outline' },
    ],
  },
  {
    title: 'Properties & Trust',
    icon: 'home-outline',
    items: [
      { label: 'Properties', section: 'properties', icon: 'home-outline' },
      { label: 'Property Market', route: 'PropertyList', icon: 'compass-outline' },
      { label: 'Property Approvals', route: 'AdminProperties', params: { pending: true }, icon: 'checkmark-circle-outline' },
      { label: 'Property Protection management', route: 'PropertyProtection', params: {view:'operations'}, icon: 'shield-checkmark-outline' },
      { label: 'Property Requests', section: 'property_requests', icon: 'document-text-outline' },
      { label: 'Moderation', section: 'moderation', icon: 'shield-outline' },
      { label: 'Content Moderation', route: 'ContentModeration', icon: 'images-outline' },
      { label: 'Ratings & Credentials', route: 'ModerationHub', icon: 'star-outline' },
      { label: 'Reports', section: 'reports', icon: 'flag-outline' },
      { label: 'Fraud', section: 'fraud', icon: 'alert-circle-outline' },
      { label: 'Inspections', route: 'AdminInspections', icon: 'search-outline' },
      { label: 'Evidence Verifications', route: 'AdminEvidenceVerifications', icon: 'shield-checkmark-outline' },
      { label: 'Location', route: 'LocationInfo', icon: 'location-outline' },
      { label: 'Verify Case', route: 'VerifyCase', icon: 'shield-checkmark-outline' },
    ],
  },
  {
    title: 'Money',
    icon: 'cash-outline',
    items: [
      { label: 'Pricing', section: 'pricing', icon: 'pricetags-outline' },
      { label: 'Rent Savings Setup Fees', route: 'RentSavingsSetupFees', icon: 'cash-outline' },
      { label: 'Rent Savings Withdrawals', route: 'RentSavingsAdmin', icon: 'wallet-outline' },
      { label: 'Rent Calculator Fees', route: 'RentCalculatorFeesAdmin', icon: 'calculator-outline' },
      { label: 'Agent Commissions', route: 'AgentCommissionAdmin', icon: 'trending-up-outline' },
      { label: 'Registration Access', section: 'registration_access', icon: 'key-outline' },
      { label: 'SFA Permissions', section: 'sfa_permissions', icon: 'lock-open-outline' },
      { label: 'Ledger', route: 'AdminLedger', icon: 'receipt-outline' },
      { label: 'Super Financial', route: 'SuperFinancialAdminDashboard', icon: 'cash-outline' },
    ],
  },
  {
    title: 'Growth & Marketing',
    icon: 'trending-up-outline',
    items: [
      { label: 'Analytics', section: 'analytics', icon: 'analytics-outline' },
      { label: 'Survey Analytics', route: 'SurveyAnalytics', icon: 'clipboard-outline' },
      { label: 'Tour Analytics', route: 'TourAnalytics', icon: 'map-outline' },
      { label: 'Email & SMS Marketing', route: 'MarketingOps', icon: 'mail-outline' },
      { label: 'WhatsApp Marketing', route: 'WhatsappMarketing', icon: 'logo-whatsapp' },
      { label: 'Campaign Builder', route: 'MarketingBuilder', icon: 'megaphone-outline' },
      { label: 'Email Template Editor', route: 'EmailTemplateEditor', icon: 'code-outline' },
      { label: 'SEO Tools', route: 'SeoTools', icon: 'search-outline' },
      { label: 'Diaspora Desk', route: 'DiasporaDesk', icon: 'globe-outline' },
      { label: 'Broadcasts', section: 'broadcasts', icon: 'radio-outline' },
      { label: 'Ad Spaces', section: 'ad_spaces', icon: 'image-outline' },
    ],
  },
  {
    title: 'Operations',
    icon: 'construct-outline',
    items: [
      { label: 'Fumigation Oversight', route: 'SuperAdminFumigationDashboard', icon: 'sparkles-outline' },
      { label: 'Transport Oversight', route: 'SuperAdminTransportationDashboard', icon: 'car-outline' },
      { label: 'Support Governance', route: 'SuperAdminSupportGovernance', icon: 'headset-outline' },
      { label: 'Notifications', route: 'Notifications', icon: 'notifications-outline' },
      { label: 'Appeals', route: 'AdminAppeals', icon: 'git-compare-outline' },
      { label: 'Voice Monitor', route: 'VoiceMonitor', icon: 'call-outline' },
      { label: 'Court Bundle', route: 'CourtBundle', icon: 'briefcase-outline' },
      { label: 'State Admin Management', route: 'FinanceStateAdmins', icon: 'business-outline' },
      { label: 'Service Bookings', route: 'ServiceBookings', icon: 'calendar-outline' },
      { label: 'Compliance', route: 'AdminCompliance', icon: 'shield-outline' },
      { label: 'Activity Monitor', route: 'AdminMonitor', icon: 'pulse-outline' },
      { label: 'Safety Compliance', route: 'FumigationCompliance', icon: 'shield-outline' },
    ],
  },
  {
    title: 'Platform',
    icon: 'server-outline',
    items: [
      { label: 'Platform Lawyers', section: 'platform_lawyers', icon: 'briefcase-outline' },
      { label: 'Platform Agents', section: 'platform_agents', icon: 'people-circle-outline' },
      { label: 'Lawyer Activity', section: 'lawyer_activity', icon: 'pulse-outline' },
      { label: 'Call Settings', section: 'call_settings', icon: 'call-outline' },
      { label: 'Flags', section: 'flags', icon: 'toggle-outline' },
      { label: 'Logs', section: 'logs', icon: 'list-outline' },
    ],
  },
];

const sectionOptions = [
  { value: '__home', label: 'Home', __header: true },
  { value: 'overview', label: 'Overview', section: 'overview', icon: 'grid-outline' },
  ...WORKSPACE_GROUPS.flatMap((group) => [
    { value: `__header_${group.title}`, label: group.title, __header: true },
    ...group.items.map((item) => ({
      ...item,
      value: item.section || item.route,
      group: group.title,
    })),
  ]),
];

const normalizeRequestedSection = (value) => {
  const requested = String(value || '').trim().toLowerCase();
  const aliases = {
    broadcast: 'broadcasts',
    live_moderation: 'moderation',
  };
  const normalized = aliases[requested] || requested;
  return sections.includes(normalized) ? normalized : null;
};

// Analytics values can be numbers, arrays of rows (usersByRole, userGrowth,
// propertiesByState) or plain objects. Render arrays as labelled rows instead
// of the default "[object Object]" string coercion.
const formatAnalyticsValue = (value) => {
  if (typeof value === 'number') return value.toLocaleString();
  if (value === null || value === undefined) return '—';
  if (Array.isArray(value)) return `${value.length} item${value.length === 1 ? '' : 's'}`;
  if (typeof value === 'object') {
    const keys = Object.keys(value);
    return `${keys.length} field${keys.length === 1 ? '' : 's'}`;
  }
  return String(value);
};

const analyticsBreakdownRows = (value) => {
  if (!Array.isArray(value)) return [];
  return value.map((row, index) => {
    if (row && typeof row === 'object') {
      const rawLabel =
        row.role || row.state || row.month || row.label || row.name || row.key || `Row ${index + 1}`;
      const rawCount = row.count ?? row.users ?? row.total ?? row.value ?? row.amount ?? '';
      return {
        label: formatDisplayValue(rawLabel).replace(/_/g, ' '),
        count: isPlainTextValue(rawCount) ? rawCount : formatDisplayValue(rawCount),
      };
    }
    return { label: formatDisplayValue(row), count: '' };
  });
};

const LGA_JURISDICTION_ROLES = new Set([
  'admin',
  'lga_admin',
  'lga_support_admin',
  'lga_financial_admin',
  'lawyer',
  'transportation_admin',
  'lga_transportation_admin',
  'fumigation_admin',
  'lga_fumigation_admin',
]);

const defaultPricingForm = {
  applies_to: 'tenant_registration',
  state_id: '',
  lga_name: '',
  amount: '',
  is_active: true,
};

const fallbackAdPlacements = [
  { value: 'home_top', label: 'Home top banner' },
  { value: 'home_featured', label: 'Home featured section' },
  { value: 'dashboard_top', label: 'Dashboard top banner' },
  { value: 'dashboard_inline', label: 'Dashboard inline banner' },
  { value: 'properties_top', label: 'Properties top banner' },
  { value: 'properties_inline', label: 'Properties inline banner' },
];

const defaultAdSpaceForm = {
  placement: 'home_top',
  title: '',
  description: '',
  sponsor_name: '',
  image_url: '',
  target_url: '',
  cta_label: 'Learn more',
  background_color: '#ffffff',
  text_color: '#111827',
  is_active: true,
  sort_order: '0',
  starts_at: '',
  ends_at: '',
};

const FilterChip = ({ label, active, onPress }) => (
  <TouchableOpacity
    accessibilityRole="button"
    accessibilityState={{ selected: active }}
    activeOpacity={0.82}
    style={[styles.filterChip, active && styles.filterChipActive]}
    onPress={onPress}
  >
    <AppText style={[styles.filterChipText, active && styles.filterChipTextActive]}>{label}</AppText>
  </TouchableOpacity>
);

const SuperAdminDashboardScreen = ({ navigation, route }) => {
  const interfaceLanguage = 'en';
  const { user, beginImpersonation } = useContext(AuthContext);
  const { reduceMotion } = useAccessibilityPreferences();
  const tourScroll = useTourScrollController({ animated: !reduceMotion });
  const [section, setSection] = useState(
    () => normalizeRequestedSection(route?.params?.initialPanel) || 'overview'
  );
  useLayoutEffect(() => {
    navigation.setOptions({
      headerLeft: () => (
        <View style={styles.headerLeftActions}>
          {section !== 'overview' ? (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Back to overview"
              activeOpacity={0.7}
              onPress={() => setSection('overview')}
              style={styles.headerBack}
            >
              <Icon name="arrow-back" size={22} color={colors.navy} />
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Explore homes"
            accessibilityHint="Browse the public property marketplace"
            activeOpacity={0.85}
            onPress={() => navigation.navigate('Home')}
            style={styles.headerExplore}
          >
            <Icon name="compass-outline" size={22} color={colors.navy} />
          </TouchableOpacity>
        </View>
      ),
    });
    return () => navigation.setOptions({ headerLeft: undefined });
  }, [navigation, section]);

  const [showSectionPicker, setShowSectionPicker] = useState(false);
  const loadedSections = useRef(new Set());
  const [analytics, setAnalytics] = useState({});
  const [users, setUsers] = useState([]);
  const [userLookup, setUserLookup] = useState('');
  const [lookingUpUsers, setLookingUpUsers] = useState(false);
  const [verifications, setVerifications] = useState([]);
  const [passportPreview, setPassportPreview] = useState(null);
  const [passportPhotoStatus, setPassportPhotoStatus] = useState('idle');
  const [passportPhotoRetry, setPassportPhotoRetry] = useState(0);
  // Bell badge = unread notifications only; unread messages belong on
  // the envelope/Messages surface, never in a combined total here.
  const { unreadNotifications: unreadCount } = useUnreadActivity();
  const [properties, setProperties] = useState([]);
  const [reports, setReports] = useState([]);
  const [broadcasts, setBroadcasts] = useState([]);
  const [lawyerInvites, setLawyerInvites] = useState([]);
  const [flags, setFlags] = useState([]);
  const [fraud, setFraud] = useState([]);
  const [logs, setLogs] = useState([]);
  const [adminPerformance, setAdminPerformance] = useState([]);
  const [pricingRules, setPricingRules] = useState([]);
  const [pricingTargets, setPricingTargets] = useState([]);
  const [pricingLocations, setPricingLocations] = useState([]);
  const [editingPricingRuleId, setEditingPricingRuleId] = useState(null);

  useEffect(() => {
    if (!passportPreview) return undefined;
    if (!isValidPassportPhotoFilename(passportPreview.filename || '')) {
      setPassportPhotoStatus('missing');
      return undefined;
    }
    let active = true;
    setPassportPhotoStatus('loading');
    storageService.getToken().then((token) => {
      if (!active) return;
      if (!token) {
        setPassportPhotoStatus('expired');
        return;
      }
      const photoSource = createNativePassportPhotoSource(
        passportPreview.filename,
        token,
        API_BASE_URL
      );
      if (!photoSource) {
        setPassportPhotoStatus('missing');
        return;
      }
      setPassportPreview((current) => current?.filename === passportPreview.filename
        ? {
          ...current,
          ...photoSource,
        }
        : current);
    }).catch(() => {
      if (active) setPassportPhotoStatus('error');
    });
    return () => {
      active = false;
    };
  }, [passportPreview?.filename, passportPhotoRetry]);
  const [showPricingStatePicker, setShowPricingStatePicker] = useState(false);
  const [showPricingLgaPicker, setShowPricingLgaPicker] = useState(false);
  const [broadcastForm, setBroadcastForm] = useState({
    title: '',
    message: '',
    target_role: '',
  });
  const [verificationFilters, setVerificationFilters] = useState({
    search: '',
    status: 'all',
    user_type: 'all',
  });
  const [availableUserTypes, setAvailableUserTypes] = useState([]);
  const [logSearch, setLogSearch] = useState('');
  const [pricingForm, setPricingForm] = useState(defaultPricingForm);
  const [lawyerInviteSearch, setLawyerInviteSearch] = useState('');
  const [editingInviteId, setEditingInviteId] = useState(null);
  const [editingInviteEmail, setEditingInviteEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // New state for analytics tab
  const [analyticsTimeRange, setAnalyticsTimeRange] = useState('week');

  // New state for platform lawyers
  const [platformLawyers, setPlatformLawyers] = useState([]);
  const [showAddLawyerModal, setShowAddLawyerModal] = useState(false);
  const [lawyerForm, setLawyerForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    state_id: '',
    specialization: '',
    license_number: '',
  });

  useEffect(() => {
    const applyRequestedSection = () => {
      const requestedSection = normalizeRequestedSection(route?.params?.initialPanel);
      if (requestedSection) setSection(requestedSection);
    };

    applyRequestedSection();
    return navigation.addListener('focus', applyRequestedSection);
  }, [navigation, route?.params?.initialPanel]);

  useLayoutEffect(() => {
    navigation.setOptions({ headerRight: () => (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <HeadphoneSupportButton variant="light" />
        <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`Notifications${(unreadCount ? `, ${unreadCount} unread` : '') ?? "{value0}"}`}
            activeOpacity={0.85}
            onPress={() => navigation.navigate('Notifications')}
            style={styles.headerBell}
          >
            <Icon name="notifications-outline" size={20} color={colors.white} />
            {unreadCount > 0 ? (
              <View style={styles.headerBellBadge}>
                <AppText style={styles.headerBellBadgeText}>
                  {unreadCount > 99 ? '99+' : unreadCount}
                </AppText>
              </View>
            ) : null}
          </TouchableOpacity>
        <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Profile"
            activeOpacity={0.85}
            onPress={() => navigation.navigate('Profile')}
          >
            <UserAvatar user={user} size={36} interactive={false} />
          </TouchableOpacity>
      </View>
    ) });
    return () => navigation.setOptions({ headerRight: undefined });
  }, [navigation, unreadCount, user, interfaceLanguage]);

  const [editingLawyerId, setEditingLawyerId] = useState(null);
  const [lawyerApplications, setLawyerApplications] = useState([]);
  const [showLawyerApplications, setShowLawyerApplications] = useState(false);
  const [reviewNote, setReviewNote] = useState('');
  const [showReviewDialog, setShowReviewDialog] = useState(false);
  const [selectedApplicationId, setSelectedApplicationId] = useState(null);
  const [reviewAction, setReviewAction] = useState(null); // 'approve' or 'reject'
  const [sfaList, setSfaList] = useState([]);
  const [platformAgents, setPlatformAgents] = useState([]);
  const [adSpaces, setAdSpaces] = useState([]);

  // New state for lawyer activity
  const [lawyerActivities, setLawyerActivities] = useState([]);
  const [activityTimeRange, setActivityTimeRange] = useState('7days');

  // New state for admin management
  const [admins, setAdmins] = useState([]);
  const [expandedAdminId, setExpandedAdminId] = useState(null);
  const [adminStateUsers, setAdminStateUsers] = useState([]);
  const [loadingStateUsers, setLoadingStateUsers] = useState(false);
  const [editingJurisdiction, setEditingJurisdiction] = useState(null);
  const [jurisdictionForm, setJurisdictionForm] = useState({ state: '', city: '' });

  // New state for pending admin approvals
  const [pendingAdmins, setPendingAdmins] = useState([]);
  const [adPlacements, setAdPlacements] = useState(fallbackAdPlacements);
  const [adSpaceForm, setAdSpaceForm] = useState(defaultAdSpaceForm);
  const [editingAdSpaceId, setEditingAdSpaceId] = useState(null);

  // New state for report status changes
  const [reportStatusTargets, setReportStatusTargets] = useState({});

  // New state for bulk actions
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [selectedPropertyIds, setSelectedPropertyIds] = useState([]);
  const [bulkAction, setBulkAction] = useState('');
  const [showBulkActionPicker, setShowBulkActionPicker] = useState(false);
  const [operationPrompt, setOperationPrompt] = useState(null);

  const selectedPricingState = useMemo(
    () => pricingLocations.find((item) => String(item.id) === String(pricingForm.state_id)),
    [pricingForm.state_id, pricingLocations, interfaceLanguage]
  );

  const availablePricingLgas = selectedPricingState?.lgas || [];

  const loadLawyerInvites = async (search = lawyerInviteSearch) => {
    const response = await authService.getLawyerInvites({
      search: search || undefined,
    });
    setLawyerInvites(pickList(response, ['data']));
  };

  const loadVerificationData = async (filters = verificationFilters) => {
    const [verificationsResponse, performanceResponse] = await Promise.all([
      superAdminService.getVerifications(filters),
      superAdminService.getAdminsPerformance(),
    ]);

    setVerifications(pickList(verificationsResponse, ['data', 'verifications']));
    setAvailableUserTypes(
      Array.isArray(verificationsResponse?.available_user_types)
        ? verificationsResponse.available_user_types.map((row) => row.role).filter(Boolean)
        : []
    );
    setAdminPerformance(pickList(performanceResponse, ['data']));
  };

  const loadPlatformLawyers = async () => {
    const response = await superAdminService.getPlatformLawyers();
    setPlatformLawyers(pickList(response, ['data']));
  };

  const loadLawyerApplications = async () => {
    const response = await superAdminService.getPlatformLawyers();
    const lawyers = pickList(response, ['data']);
    // Filter for pending applications from the lawyers list if available
    // Or load separately if there's a dedicated endpoint
    setLawyerApplications(lawyers.filter((l) => l.status === 'pending_application' || l.application_status === 'pending'));
  };

  const loadLawyerActivitiesData = async (timeRange) => {
    const response = await superAdminService.getLawyerActivities(timeRange || activityTimeRange);
    setLawyerActivities(pickList(response, ['data']));
  };

  const loadAdmins = async () => {
    const response = await superAdminService.getAdminsPerformance();
    setAdmins(pickList(response, ['data']));
  };

  const loadAdminStateUsers = async (adminId) => {
    setLoadingStateUsers(true);
    try {
      const response = await superAdminService.getAdminStateUsers(adminId);
      setAdminStateUsers(pickList(response, ['data']));
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: 'Failed',
        text2: getErrorMessage(error, 'Could not load admin state users'),
      });
    } finally {
      setLoadingStateUsers(false);
    }
  };

  const loadPendingAdmins = async () => {
    const response = await superAdminService.getPendingAdmins();
    setPendingAdmins(pickList(response, ['data']));
  };

  const loadSfaPermissions = async () => {
    const response = await superAdminService.getSFAPermissions();
    setSfaList(pickList(response, ['data', 'permissions']) || []);
  };

  const loadPlatformAgents = async () => {
    const response = await superAdminService.getPlatformAgents();
    const payload = pickObject(response, ['data']) || response;
    setPlatformAgents(
      pickList(payload, ['agents']) || payload.agents || pickList(response, ['agents']) || []
    );
  };

  const loadAdSpaces = async () => {
    const response = await superAdminService.getAdSpaces();
    const payload = pickObject(response, ['data']) || {};
    setAdSpaces(payload.ads || []);
    setAdPlacements(payload.placements || fallbackAdPlacements);
  };

  const loadAll = async () => {
    setLoading(true);
    try {
      const [
        usersResponse,
        propertiesResponse,
        analyticsResponse,
        reportsResponse,
        broadcastsResponse,
        lawyerInvitesResponse,
        flagsResponse,
        fraudResponse,
        logsResponse,
        pricingResponse,
        platformLawyersResponse,
        lawyerActivitiesResponse,
        pendingAdminsResponse,
      ] = await Promise.all([
        superAdminService.getUsers(),
        superAdminService.getProperties(),
        superAdminService.getAnalytics(),
        superAdminService.getReports(),
        superAdminService.getBroadcasts(),
        authService.getLawyerInvites(),
        superAdminService.getFlags(),
        superAdminService.getFraudFlags(),
        superAdminService.getLogs(),
        superAdminService.getPricingRules(),
        superAdminService.getPlatformLawyers(),
        superAdminService.getLawyerActivities('7days'),
        superAdminService.getPendingAdmins(),
      ]);

      setUsers(pickList(usersResponse, ['users', 'data']));
      setProperties(pickList(propertiesResponse, ['properties', 'data']));
      setAnalytics(pickObject(analyticsResponse, ['data']) || {});
      setReports(pickList(reportsResponse, ['reports', 'data']));
      setBroadcasts(pickList(broadcastsResponse, ['broadcasts', 'data']));
      setLawyerInvites(pickList(lawyerInvitesResponse, ['data']));
      setFlags(pickList(flagsResponse, ['flags', 'data']));
      setFraud(pickList(fraudResponse, ['flags', 'data']));
      setLogs(pickList(logsResponse, ['logs', 'data']));

      const pricingPayload = pickObject(pricingResponse, ['data']) || {};
      setPricingRules(pricingPayload.rules || []);
      setPricingTargets(pricingPayload.targets || []);
      setPricingLocations(pricingPayload.locations || []);

      setPlatformLawyers(pickList(platformLawyersResponse, ['data']));
      setLawyerActivities(pickList(lawyerActivitiesResponse, ['data']));
      setPendingAdmins(pickList(pendingAdminsResponse, ['data']));

      await loadVerificationData();
      await loadAdmins();
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: 'Failed',
        text2: getErrorMessage(error, 'Could not load super admin data'),
      });
    } finally {
      setLoading(false);
    }
  };

  const loadSection = async (targetSection, force = false) => {
    if (!force && loadedSections.current.has(targetSection)) {
      return;
    }

    setLoading(true);
    try {
      switch (targetSection) {
        case 'overview':
        case 'analytics': {
          const response = await superAdminService.getAnalytics();
          setAnalytics(pickObject(response, ['data']) || {});
          break;
        }
        case 'users': {
          const response = await superAdminService.getUsers();
          setUsers(pickList(response, ['users', 'data']));
          break;
        }
        case 'verifications':
          await loadVerificationData();
          break;
        case 'moderation': {
          const [verificationsResponse, reportsResponse, flagsResponse, fraudResponse] = await Promise.all([
            superAdminService.getVerifications(verificationFilters),
            superAdminService.getReports(),
            superAdminService.getFlags(),
            superAdminService.getFraudFlags(),
          ]);
          setVerifications(pickList(verificationsResponse, ['data', 'verifications']));
          setReports(pickList(reportsResponse, ['reports', 'data']));
          setFlags(pickList(flagsResponse, ['flags', 'data']));
          setFraud(pickList(fraudResponse, ['flags', 'data']));
          break;
        }
        case 'lawyer_invites':
          await loadLawyerInvites();
          break;
        case 'platform_lawyers':
          await loadPlatformLawyers();
          break;
        case 'platform_agents':
          await loadPlatformAgents();
          break;
        case 'lawyer_activity': {
          const response = await superAdminService.getLawyerActivities(activityTimeRange);
          setLawyerActivities(pickList(response, ['data']));
          break;
        }
        case 'admin_management':
          await loadAdmins();
          break;
        case 'pending_approvals':
          await loadPendingAdmins();
          break;
        case 'pricing': {
          const response = await superAdminService.getPricingRules();
          const payload = pickObject(response, ['data']) || {};
          setPricingRules(payload.rules || []);
          setPricingTargets(payload.targets || []);
          setPricingLocations(payload.locations || []);
          break;
        }
        case 'properties': {
          const response = await superAdminService.getProperties();
          setProperties(pickList(response, ['properties', 'data']));
          break;
        }
        case 'reports': {
          const response = await superAdminService.getReports();
          setReports(pickList(response, ['reports', 'data']));
          break;
        }
        case 'broadcasts': {
          const response = await superAdminService.getBroadcasts();
          setBroadcasts(pickList(response, ['broadcasts', 'data']));
          break;
        }
        case 'ad_spaces':
          await loadAdSpaces();
          break;
        case 'flags': {
          const response = await superAdminService.getFlags();
          setFlags(pickList(response, ['flags', 'data']));
          break;
        }
        case 'sfa_permissions':
          await loadSfaPermissions();
          break;
        case 'fraud': {
          const response = await superAdminService.getFraudFlags();
          setFraud(pickList(response, ['flags', 'data']));
          break;
        }
        case 'logs': {
          const response = await superAdminService.getLogs();
          setLogs(pickList(response, ['logs', 'data']));
          break;
        }
        default:
          break;
      }
      loadedSections.current.add(targetSection);
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: 'Failed',
        text2: getErrorMessage(error, 'Could not load this workspace'),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSection(section);
  }, [section]);

  const runAction = async (
    action,
    successMessage,
    reload = () => loadSection(section, true)
  ) => {
    try {
      setSubmitting(true);
      await action();
      if (reload) {
        await reload();
      }
      Toast.show({ type: 'success', text1: successMessage });
      return true;
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: 'Failed',
        text2: getErrorMessage(error, 'Action failed'),
      });
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  // Many super-admin actions require a written reason for the audit trail. Every one
  // of them opens this prompt and receives the note in its `run` callback.
  const openOperationPrompt = (config) => {
    setOperationPrompt({
      variant: 'primary',
      label: 'Reason',
      confirmText: 'Confirm action',
      icon: 'document-text-outline',
      ...config,
    });
  };

  const submitOperationNote = async (note) => {
    if (!operationPrompt?.run) return;

    const succeeded = await runAction(
      () => operationPrompt.run(note),
      operationPrompt.successMessage || 'Action completed',
      operationPrompt.reload
    );

    if (succeeded) setOperationPrompt(null);
  };

  const resetPricingForm = () => {
    setEditingPricingRuleId(null);
    setPricingForm(defaultPricingForm);
  };

  const handleSavePricingRule = async () => {
    if (!pricingForm.state_id) {
      Toast.show({ type: 'error', text1: 'Select a state' });
      return;
    }

    if (!pricingForm.amount) {
      Toast.show({ type: 'error', text1: 'Enter the amount to charge' });
      return;
    }

    const payload = {
      applies_to: pricingForm.applies_to,
      state_id: Number(pricingForm.state_id),
      lga_name: pricingForm.lga_name || undefined,
      amount: Number(pricingForm.amount),
      is_active: pricingForm.is_active,
    };

    await runAction(
      async () => {
        if (editingPricingRuleId) {
          await superAdminService.updatePricingRule(editingPricingRuleId, payload);
        } else {
          await superAdminService.createPricingRule(payload);
        }
        resetPricingForm();
      },
      editingPricingRuleId ? 'Pricing rule updated' : 'Pricing rule created'
    );
  };

  const resetAdSpaceForm = () => {
    setEditingAdSpaceId(null);
    setAdSpaceForm(defaultAdSpaceForm);
  };

  const buildAdSpacePayload = (form = adSpaceForm) => ({
    placement: form.placement,
    title: form.title.trim(),
    description: form.description.trim(),
    sponsor_name: form.sponsor_name.trim(),
    image_url: form.image_url.trim(),
    target_url: form.target_url.trim(),
    cta_label: form.cta_label.trim() || 'Learn more',
    background_color: form.background_color.trim() || '#ffffff',
    text_color: form.text_color.trim() || '#111827',
    is_active: Boolean(form.is_active),
    sort_order: Number(form.sort_order || 0),
    starts_at: form.starts_at.trim() || null,
    ends_at: form.ends_at.trim() || null,
  });

  const handleEditAdSpace = (ad) => {
    setEditingAdSpaceId(ad.id);
    setAdSpaceForm({
      placement: ad.placement || 'home_top',
      title: ad.title || '',
      description: ad.description || '',
      sponsor_name: ad.sponsor_name || '',
      image_url: ad.image_url || '',
      target_url: ad.target_url || '',
      cta_label: ad.cta_label || 'Learn more',
      background_color: ad.background_color || '#ffffff',
      text_color: ad.text_color || '#111827',
      is_active: ad.is_active === true,
      sort_order: String(ad.sort_order || 0),
      starts_at: ad.starts_at || '',
      ends_at: ad.ends_at || '',
    });
  };

  const handleSaveAdSpace = async () => {
    if (!adSpaceForm.title.trim()) {
      Toast.show({ type: 'error', text1: 'Ad title is required' });
      return;
    }

    if (!adSpaceForm.target_url.trim()) {
      Toast.show({ type: 'error', text1: 'Target URL is required' });
      return;
    }

    await runAction(
      async () => {
        const payload = buildAdSpacePayload();
        if (editingAdSpaceId) {
          await superAdminService.updateAdSpace(editingAdSpaceId, payload);
        } else {
          await superAdminService.createAdSpace(payload);
        }
        resetAdSpaceForm();
        await loadAdSpaces();
      },
      editingAdSpaceId ? 'Ad space updated' : 'Ad space created',
      null
    );
  };

  const handleToggleAdSpace = async (ad) => {
    await runAction(
      async () => {
        await superAdminService.updateAdSpace(ad.id, {
          ...ad,
          is_active: !ad.is_active,
        });
        await loadAdSpaces();
      },
      ad.is_active ? 'Ad space paused' : 'Ad space activated',
      null
    );
  };

  const handleDeleteAdSpace = (adId) => {
    Alert.alert('Delete ad space', 'Delete this ad space permanently?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          runAction(
            async () => {
              await superAdminService.deleteAdSpace(adId);
              if (editingAdSpaceId === adId) {
                resetAdSpaceForm();
              }
              await loadAdSpaces();
            },
            'Ad space deleted',
            null
          ),
      },
    ]);
  };

  // Workspace items are either an inline section or a separate screen.
  const openWorkspace = (item) => {
    if (!item) return;
    if (item.section) {
      setSection(item.section);
      return;
    }
    if (item.route) {
      navigation.navigate(item.route, item.params);
    }
  };

  const overviewGroups = useMemo(
    () =>
      WORKSPACE_GROUPS.map((group) => ({
        ...group,
        items: group.items
          .filter((item) => !['pending_approvals', 'properties', 'users', 'reports', 'verifications', 'moderation', 'analytics', 'admin_management', 'property_requests', 'pricing', 'broadcasts'].includes(item.section))
          .map((item) => ({
            ...item,
            onPress: () => openWorkspace(item),
          })),
      })).filter((group) => group.items.length > 0),
    [interfaceLanguage]
  );

  const renderOverview = () => {
    // Responsive summary cards. Values come from the existing super-admin
    // analytics API; each card opens its existing section.
    const summaryCards = [
      {
        key: 'properties',
        label: 'Total Properties',
        icon: 'home-outline',
        section: 'properties',
        value: Number(analytics.totalProperties ?? properties.length) || 0,
      },
      {
        key: 'applications',
        label: 'Applications',
        icon: 'documents-outline',
        section: 'property_requests',
        value: Number(analytics.totalApplications ?? 0) || 0,
      },
      {
        key: 'verified',
        label: 'Verified Users',
        icon: 'shield-checkmark-outline',
        section: 'verifications',
        value: Number(analytics.verifiedUsers ?? 0) || 0,
      },
      {
        key: 'notifications',
        label: 'Notifications',
        icon: 'notifications-outline',
        route: 'Notifications',
        value: unreadCount,
        badge: true,
      },
    ];

    return (
      <DashboardSearchProvider>
        {/* Same design as My Hub: navy brand panel, search scoped to THIS
            dashboard only (provider-local registry, no global fallback),
            status card, 4 round main actions in own blue/green, conditional
            alert with GO, one white grouped grid (More +8). Existing
            buttons only — every workspace item is in the grid below. */}
        <View style={styles.brandPanel}>
          <BrandLogoMark size={42} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <AppText numberOfLines={1} style={styles.brandLine}>
              <AppText style={styles.brandAmana}>Amana </AppText>RentalHub
            </AppText>
            <AppText style={styles.brandEyebrow}>SUPER ADMIN</AppText>
            <AppText accessibilityRole="header" style={styles.brandTitle}>
              Hello, {String(user?.full_name || 'there').split(' ')[0]}
            </AppText>
          </View>
        </View>
        <DashboardSearchBar inset />
        <StatusCard
          name="National Admin"
          meta="Nigeria"
          leftLabel="Total Properties"
          leftValue={summaryCards[0].value.toLocaleString()}
          rightLabel="Applications"
          rightValue={summaryCards[1].value.toLocaleString()}
          footer={`Verified users ${summaryCards[2].value.toLocaleString()} · Unread notifications ${unreadCount}`}
          searchOnPress={() => setSection('properties')}
          onRightSearchPress={() => setSection('property_requests')}
        />
        <MainActions actions={[
          { label: 'Approvals', icon: 'checkmark-circle-outline', color: colors.blue, destination: 'section:pending_approvals', onPress: () => setSection('pending_approvals') },
          { label: 'Properties', icon: 'home-outline', color: colors.success, destination: 'section:properties', onPress: () => setSection('properties') },
          { label: 'Users', icon: 'people-outline', color: colors.blue, destination: 'section:users', onPress: () => setSection('users') },
          { label: 'Reports', icon: 'bar-chart-outline', color: colors.success, destination: 'section:reports', onPress: () => setSection('reports') },
        ]} />
        {pendingAdmins.length > 0 ? (
          <AlertBanner
            title={`${pendingAdmins.length} pending admin${pendingAdmins.length === 1 ? '' : 's'} awaiting review`}
            destination="section:admin_management"
            onPress={() => setSection('admin_management')}
          />
        ) : null}
        <ServiceGrid services={[
          { label: 'Verifications', icon: 'shield-checkmark-outline', destination: 'section:verifications', onPress: () => setSection('verifications') },
          { label: 'Moderation', icon: 'flag-outline', destination: 'section:moderation', onPress: () => setSection('moderation') },
          { label: 'Analytics', icon: 'stats-chart-outline', destination: 'section:analytics', onPress: () => setSection('analytics') },
          { label: 'Admins', icon: 'key-outline', destination: 'section:admin_management', onPress: () => setSection('admin_management') },
          { label: 'Requests', icon: 'documents-outline', destination: 'section:property_requests', onPress: () => setSection('property_requests') },
          { label: 'Pricing', icon: 'pricetag-outline', destination: 'section:pricing', onPress: () => setSection('pricing') },
          { label: 'Broadcasts', icon: 'megaphone-outline', destination: 'section:broadcasts', onPress: () => setSection('broadcasts') },
          ...overviewGroups.flatMap((group) => group.items.map((item) => ({
            label: item.label,
            icon: item.icon,
            subLabels: [group.title],
            destination: item.section ? `section:${item.section}` : `route:${item.route}${item.params ? JSON.stringify(item.params) : ''}`,
            onPress: item.onPress,
          }))),
        ]} />



        {(() => {
          const revenue = Array.isArray(analytics.revenueByMonth) ? analytics.revenueByMonth : [];
          const hasRevenue = revenue.some((d) => Number(d.revenue ?? d.amount ?? d.total ?? d.value) > 0);
          const series = hasRevenue
            ? revenue.map((d) => ({ label: String(d.month || d.label || '').slice(0, 3), value: Number(d.revenue ?? d.amount ?? d.total ?? d.value) || 0 }))
            : (Array.isArray(analytics.userGrowth) ? analytics.userGrowth : []).map((d) => ({ label: String(d.month || d.label || '').slice(0, 3), value: Number(d.users ?? d.count ?? d.value) || 0 }));
          const max = Math.max(1, ...series.map((d) => d.value));
          const activity = (Array.isArray(analytics.recentActivity) ? analytics.recentActivity : []).slice(0, 4);
          return (
            <>
              {series.length ? (
                <View style={styles.card}>
                  <AppText style={styles.cardTitle}>{hasRevenue ? 'Revenue Overview' : 'User growth'}</AppText>
                  <AppText style={styles.meta}>{hasRevenue ? 'Last 12 months' : 'Registered users by month'}</AppText>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 72, marginTop: 10, gap: 4 }}>
                    {series.map((d, i) => (
                      <View key={`${d.label}-${i}`} style={{ flex: 1, alignItems: 'center' }}>
                        <AppText minFontSize={9} style={{ fontSize: 10, color: '#475569' }}>{hasRevenue ? '' : d.value}</AppText>
                        <View style={{ width: '70%', height: Math.max(3, Math.round((d.value / max) * 44)), backgroundColor: colors.success, borderRadius: 3 }} />
                        <AppText minFontSize={9} style={{ fontSize: 10, color: '#475569' }}>{d.label}</AppText>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}
              <View style={styles.card}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <AppText style={styles.cardTitle}>Recent Activity</AppText>
                  <TouchableOpacity accessibilityRole="button" accessibilityLabel="View all activity" onPress={() => setSection('logs')}>
                    <AppText style={{ color: colors.blue, fontWeight: '700' }}>View all</AppText>
                  </TouchableOpacity>
                </View>
                {activity.length ? activity.map((a, i) => (
                  <View key={a.id || i} style={{ paddingVertical: 6, borderTopWidth: i ? 1 : 0, borderTopColor: '#e2e8f0' }}>
                    <AppText style={{ fontWeight: '600', color: '#0f172a' }}>{String(a.title || a.action || 'Activity').replace(/_/g, ' ')}</AppText>
                    <AppText style={styles.meta}>{[a.detail || a.actor_name, a.date || a.created_at ? new Date(a.date || a.created_at).toLocaleDateString('en-NG') : null].filter(Boolean).join(' · ')}</AppText>
                  </View>
                )) : <AppText style={styles.meta}>No recent activity yet.</AppText>}
              </View>
            </>
          );
        })()}

        <TenancyWorkflowSection title="National Tenancy Grace and Refund Enablement" />
      </DashboardSearchProvider>
    );
  };

  const toggleUserSelection = (id) => {
    setSelectedUserIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleBulkUserAction = async () => {
    if (selectedUserIds.length === 0) {
      Toast.show({ type: 'error', text1: 'Select at least one user' });
      return;
    }
    if (!bulkAction) {
      Toast.show({ type: 'error', text1: 'Select a bulk action' });
      return;
    }
    const bulkUserCount = selectedUserIds.length;
    openOperationPrompt({
      type: 'bulk_users',
      target: { id: 'bulk-users' },
      title: `Bulk ${bulkAction ?? "{value0}"} users`,
      message: `${bulkAction ?? "{value0}"} will be applied to ${bulkUserCount ?? "{value1}"} selected user${(bulkUserCount === 1 ? '' : "s") ?? "{value2}"}.`,
      label: "Reason",
      placeholder: "Explain why this bulk action is needed",
      confirmText: `Apply to ${bulkUserCount ?? "{value0}"}`,
      icon: 'people-outline',
      variant: bulkAction === 'ban' || bulkAction === 'delete' ? 'danger' : 'primary',
      successMessage: `Bulk action "${bulkAction ?? "{value0}"}" completed on ${bulkUserCount ?? "{value1}"} users`,
      run: async (note) => {
        await superAdminService.bulkUserAction(selectedUserIds, bulkAction, note);
        setSelectedUserIds([]);
        setBulkAction('');
      },
    });
  };

  const searchUsers = async () => {
    if (lookingUpUsers) return;
    setLookingUpUsers(true);
    try {
      const response = await superAdminService.getUsers(userLookup.trim());
      setUsers(response.users ?? []);
      setSelectedUserIds([]);
    } catch {
      Toast.show({ type: 'error', text1: 'Could not search users. Please try again.' });
    } finally {
      setLookingUpUsers(false);
    }
  };

  const renderUsers = () => (
    <>
      <View style={styles.card}>
        <AppText style={styles.cardTitle}>Users ({users.length})</AppText>
        <Input label="Find a user" placeholder="Name, email, phone or account ID"
          value={userLookup} onChangeText={setUserLookup} autoCapitalize="none"
          returnKeyType="search" onSubmitEditing={searchUsers} />
        <Button title="Search" size="sm" loading={lookingUpUsers} onPress={searchUsers} />
        <AppText style={styles.meta}>
          Select users to ban, verify or promote. A recorded reason is required.
        </AppText>
        {selectedUserIds.length > 0 && (
          <View style={styles.bulkActions}>
            <AppText style={styles.filterLabel}>{selectedUserIds.length} selected</AppText>
            <View style={styles.filtersRow}>
              {['ban', 'verify', 'promote'].map((action) => (
                <FilterChip
                  key={action}
                  label={action}
                  active={bulkAction === action}
                  onPress={() => setBulkAction(action)}
                />
              ))}
            </View>
            <View style={styles.row}>
              <Button
                title={`Apply to ${selectedUserIds.length}`}
                onPress={handleBulkUserAction}
                loading={submitting}
                size="sm"
              />
              <TouchableOpacity onPress={() => setSelectedUserIds([])}>
                <AppText style={styles.warnText}>Clear Selection</AppText>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>

      {users.length === 0 ? (
        <EmptyState
          icon="people-outline"
          title="No users"
          message="Registered users will appear here."
        />
      ) : (
        users.map((item) => (
          <View key={item.id} style={styles.card}>
            <TouchableOpacity onPress={() => toggleUserSelection(item.id)}>
              <View style={styles.checkboxRow}>
                <View style={[styles.checkbox, selectedUserIds.includes(item.id) && styles.checkboxActive]}>
                  {selectedUserIds.includes(item.id) && <AppText style={styles.checkmark}>✓</AppText>}
                </View>
                <View>
                  <AppText style={styles.cardTitle}>{item.full_name}</AppText>
                  <AppText style={styles.meta}>{item.email}</AppText>
                </View>
              </View>
            </TouchableOpacity>
            <AppText style={styles.meta} selectable>Account ID #{item.id}</AppText>
            <AppText style={styles.meta}>Role: {item.user_type}</AppText>
            <TouchableOpacity accessibilityRole="button" onPress={() => Alert.alert(
              item.full_name || 'User details',
              ['Account ID #' + item.id, item.email, item.phone].filter(Boolean).join('\n'),
            )}>
              <AppText style={styles.linkText}>View account details</AppText>
            </TouchableOpacity>
            {item.state_name ? <AppText style={styles.meta}>State: {item.state_name}</AppText> : null}
            <StatusBadge status={item.is_active === false || item.is_banned === true ? 'banned' : 'active'} />
            {!item.identity_verified && <View style={styles.row}><Button title="Verify identity" size="sm" disabled={submitting} onPress={() => {const readiness=getIdentityRequirements(item);openOperationPrompt(readiness.ready ? {title:'Approve identity',label:'Approval note',confirmText:'Verify identity',message:'Review the submitted identity evidence and record your decision.',successMessage:'Identity verified',run:note=>superAdminService.approveVerification(item.id,note)} : {title:'Verification incomplete',label:'Request note',confirmText:'Send verification reminder',message:'Missing: '+readiness.missing.join(' and ')+'. The user must complete this in Profile before approval.',successMessage:'Verification reminder sent',run:note=>superAdminService.sendVerificationReminder(item.id,'Please complete your verification in Profile. Missing: '+readiness.missing.join(' and ')+'. '+note)});}} /></View>}
            <View style={styles.row}>
              {item.is_active === false || item.is_banned === true ? (
                <TouchableOpacity onPress={() => runAction(() => superAdminService.unbanUser(item.id), 'User unbanned')}>
                  <AppText style={styles.linkText}>Unban</AppText>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  onPress={() =>
                    openOperationPrompt({
                      type: 'ban_user',
                      target: item,
                      title: "Ban user account",
                      message: `${(item.full_name || item.email || "This user") ?? "{value0}"} will be blocked from accessing Amana RentalHub.`,
                      label: "Ban reason",
                      placeholder: "Explain why this user must be banned",
                      confirmText: "Ban user",
                      icon: 'ban-outline',
                      variant: 'danger',
                      successMessage: 'User banned',
                      run: (note) => superAdminService.banUser(item.id, note),
                    })
                  }
                >
                  <AppText style={styles.warnText}>Ban</AppText>
                </TouchableOpacity>
              )}
              <TouchableOpacity onPress={() => openOperationPrompt({title:'Promote user to admin',label:'Promotion reason',confirmText:'Promote user',message:'This grants administrator access. Explain why this account should be promoted.',successMessage:'User promoted',run:note=>superAdminService.promoteUser(item.id,note)})}>
                <AppText style={styles.linkText}>Promote</AppText>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => openOperationPrompt({title:'Delete user account',label:'Deletion reason',confirmText:'Delete user',variant:'danger',message:'This removes account access. Explain why this account should be deleted.',successMessage:'User deleted',run:note=>superAdminService.deleteUser(item.id,note)})}>
                <AppText style={styles.warnText}>Delete</AppText>
              </TouchableOpacity>
            </View>
          </View>
        ))
      )}
    </>
  );

  const openPassportPhoto = async (item) => {
    const filename = getPassportPhotoFilename(item.passport_photo_url);
    if (!/^passport_\d+_[A-Za-z0-9_.-]+$/.test(filename)) {
      setPassportPhotoStatus('missing');
      setPassportPreview({
        filename: '',
        name: item.full_name || item.email || 'User',
      });
      return;
    }
    setPassportPreview({
      filename,
      name: item.full_name || item.email || 'User',
    });
  };

  const renderVerifications = () => (
    <>
      <View style={styles.card}>
        <AppText style={styles.cardTitle}>Verification Filters</AppText>
        <Input
          label="Search"
          value={verificationFilters.search}
          onChangeText={(value) =>
            setVerificationFilters((prev) => ({ ...prev, search: value }))
          }
          placeholder="Name, email, NIN, passport"
        />
        <AppText style={styles.filterLabel}>Status</AppText>
        <View style={styles.filtersRow}>
          {['all', 'pending', 'provider_pending', 'not_submitted', 'verified', 'rejected', 'revalidation_required'].map((value) => (
            <FilterChip
              key={value}
              label={value === 'not_submitted' ? 'Incomplete' : value.replace(/_/g, ' ')}
              active={verificationFilters.status === value}
              onPress={() =>
                setVerificationFilters((prev) => ({ ...prev, status: value }))
              }
            />
          ))}
        </View>

        <AppText style={styles.filterLabel}>Role</AppText>
        <View style={styles.filtersRow}>
          {[
            'all',
            ...(availableUserTypes.length
              ? availableUserTypes
              : ['tenant', 'landlord', 'agent', 'lawyer']),
          ].map((value) => (
            <FilterChip
              key={value}
              label={value.replace(/_/g, ' ')}
              active={verificationFilters.user_type === value}
              onPress={() =>
                setVerificationFilters((prev) => ({ ...prev, user_type: value }))
              }
            />
          ))}
        </View>

        <Button
          title="Apply Filters"
          onPress={() => runAction(() => loadVerificationData(), 'Verification filters applied', null)}
        />
      </View>

      {verifications.map((item) => {
        const reviewStatus = getReviewStatus(item);
        const documentNumber =
          item.identity_document_type === 'passport'
            ? item.international_passport_number
            : item.nin;

        return (
          <View key={item.id} style={styles.card}>
            <AppText style={styles.cardTitle}>{item.full_name}</AppText>
            <AppText style={styles.meta}>{item.email}</AppText>
            <AppText style={styles.meta}>Role: {item.user_type}</AppText>
            <AppText style={styles.meta}>Document: {item.identity_document_type || 'nin'}</AppText>
            <AppText style={styles.meta}>Number: {documentNumber || '-'}</AppText>
            <AppText style={styles.meta}>Status: {reviewStatus === 'not_submitted' ? 'Incomplete' : getReviewStatusLabel(item)}</AppText>
            {reviewStatus === 'not_submitted' && <AppText style={styles.meta}>{!item.passport_photo_url ? 'Face photo needed. ' : ''}{!(item.nin || item.international_passport_number) ? 'NIN or passport needed. ' : ''}User completes these steps in Profile.</AppText>}
            <AppText style={styles.meta}>Verified By: {item.identity_verified_by_name || '-'}</AppText>
            {(item.identity_review_flags || []).map(flag=><View key={flag.id} style={{marginVertical:6}}><AppText style={styles.meta}>{flag.reason.replace(/_/g,' ')}</AppText><TouchableOpacity onPress={()=>openOperationPrompt({title:'Record identity investigation',label:'Review note',message:'Explain the evidence reviewed. This does not approve the account.',successMessage:'Review recorded',run:note=>superAdminService.reviewIdentityFlag(item.id,flag.id,note)})}><AppText style={styles.linkText}>Record investigation</AppText></TouchableOpacity></View>)}
            {item.passport_photo_url ? (
              <TouchableOpacity
                onPress={() => openPassportPhoto(item)}
              >
                <AppText style={styles.linkText}>Open passport photo</AppText>
              </TouchableOpacity>
            ) : null}
            <View style={styles.row}>
              {(reviewStatus === 'pending' || reviewStatus === 'rejected') ? (
                <TouchableOpacity
                  onPress={() =>
                    openOperationPrompt({title:'Approve identity',label:'Approval note',message:'Confirm the identity evidence and explain your decision.',successMessage:'Verification approved',run:note=>superAdminService.approveVerification(item.id,note)})
                  }
                >
                  <AppText style={styles.linkText}>Approve</AppText>
                </TouchableOpacity>
              ) : null}
              {reviewStatus === 'pending' ? (
                <TouchableOpacity
                  onPress={() =>
                    openOperationPrompt({
                      type: 'reject_verification',
                      target: item,
                      title: "Reject verification",
                      message: `${(item.full_name || item.email || "This user") ?? "{value0}"}'s identity verification will be rejected.`,
                      label: "Rejection reason",
                      placeholder: "Explain why this verification is rejected",
                      confirmText: "Reject verification",
                      icon: 'close-circle-outline',
                      variant: 'danger',
                      successMessage: 'Verification rejected',
                      run: (note) => superAdminService.rejectVerification(item.id, note),
                    })
                  }
                >
                  <AppText style={styles.warnText}>Reject</AppText>
                </TouchableOpacity>
              ) : null}
              {reviewStatus === 'rejected' ? (
                <TouchableOpacity
                  onPress={() =>
                    openOperationPrompt({
                      type: 'delete_verification',
                      target: item,
                      title: "Delete rejected verification",
                      message: `${(item.full_name || item.email || "This record") ?? "{value0}"}'s rejected verification will be removed.`,
                      label: "Delete reason",
                      placeholder: "Explain why this record is being deleted",
                      confirmText: "Delete record",
                      icon: 'trash-outline',
                      variant: 'danger',
                      successMessage: 'Rejected verification deleted',
                      run: (note) =>
                        superAdminService.deleteRejectedVerification(item.id, note),
                    })
                  }
                >
                  <AppText style={styles.warnText}>Delete</AppText>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        );
      })}

      {verifications.length === 0 ? (
        <EmptyState
          icon="shield-checkmark-outline"
          title="No verifications found"
          message="No users match these filters. Try a different status or role."
        />
      ) : null}

      <View style={styles.card}>
        <AppText style={styles.cardTitle}>Admin Verification Performance</AppText>
        {adminPerformance.length === 0 ? (
          <AppText style={styles.meta}>No admin verification activity yet.</AppText>
        ) : (
          adminPerformance.map((item) => (
            <View key={item.id} style={styles.listRow}>
              <AppText style={styles.listTitle}>{item.full_name}</AppText>
              <AppText style={styles.meta}>{item.email}</AppText>
              <AppText style={styles.meta}>Verified: {item.credentials_verified_count ?? 0}</AppText>
              <AppText style={styles.meta}>
                Last activity:{' '}
                {item.last_verification_at
                  ? new Date(item.last_verification_at).toLocaleString()
                  : 'No activity'}
              </AppText>
            </View>
          ))
        )}
      </View>

      <Modal
        visible={Boolean(passportPreview)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setPassportPreview(null);
          setPassportPhotoStatus('idle');
        }}
      >
        <View style={styles.photoModalOverlay}>
          <View style={styles.photoModalCard}>
            <View style={styles.photoModalHeader}>
              <AppText style={styles.photoModalTitle}>
                {passportPreview?.name || 'Passport photo'}
              </AppText>
              <TouchableOpacity onPress={() => {
                setPassportPreview(null);
                setPassportPhotoStatus('idle');
              }}>
                <Icon name="close" size={24} color={colors.ink} />
              </TouchableOpacity>
            </View>
            {passportPreview?.uri && passportPhotoStatus !== 'error' && passportPhotoStatus !== 'expired' && passportPhotoStatus !== 'missing' ? (
              <Image
                source={{ uri: passportPreview.uri, headers: passportPreview.headers }}
                resizeMode="contain"
                style={styles.photoModalImage}
                onLoad={() => setPassportPhotoStatus('loaded')}
                onError={() => setPassportPhotoStatus('missing')}
              />
            ) : null}
            {passportPhotoStatus === 'loading' ? (
              <ActivityIndicator size="large" color={colors.blue} />
            ) : null}
            {['expired', 'error', 'missing'].includes(passportPhotoStatus) ? (
              <View style={styles.photoModalMessage}>
                <AppText style={styles.photoErrorText}>
                  {passportPhotoStatus === 'expired'
                    ? 'Your session may have expired. Sign in again and retry.'
                    : passportPhotoStatus === 'missing'
                      ? "The photo could not load; its file may be missing or your session may have expired. Do not substitute another person's photo."
                      : 'Could not load the private photo. Your session may have expired; retry.'}
                </AppText>
                <TouchableOpacity
                  accessibilityRole="button"
                  activeOpacity={0.84}
                  onPress={() => {
                    setPassportPreview((current) => current ? { ...current, uri: null } : current);
                    setPassportPhotoRetry((current) => current + 1);
                  }}
                  style={styles.photoRetryButton}
                >
                  <AppText style={styles.photoRetryText}>Retry</AppText>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        </View>
      </Modal>
    </>
  );

  const getInviteStatusLabel = (invite) => {
    const isExpired =
      invite.status !== 'accepted' &&
      invite.expires_at &&
      new Date(invite.expires_at).getTime() < Date.now();

    if (invite.status === 'accepted') return 'Accepted';
    if (isExpired) return 'Expired';
    return 'Pending';
  };

  const renderLawyerInvites = () => (
    <>
      <View style={styles.card}>
        <AppText style={styles.cardTitle}>Lawyer Invite Search</AppText>
        <Input
          label="Search"
          value={lawyerInviteSearch}
          onChangeText={setLawyerInviteSearch}
          placeholder="Client or Your legal representative's email"
        />
        <Button
          title="Apply Search"
          onPress={() => runAction(() => loadLawyerInvites(), 'Lawyer invites refreshed', null)}
        />
      </View>

      {lawyerInvites.length === 0 ? (
        <View style={styles.card}>
          <AppText style={styles.meta}>No lawyer invites found.</AppText>
        </View>
      ) : null}

      {lawyerInvites.map((invite) => (
        <View key={invite.id} style={styles.card}>
          <AppText style={styles.cardTitle}>{invite.client_name}</AppText>
          <AppText style={styles.meta}>Assigned By: {invite.assigned_by_name || invite.client_name || '-'}</AppText>
          <AppText style={styles.meta}>Role: {invite.client_role}</AppText>
          <AppText style={styles.meta}>Your legal representative's email: {invite.lawyer_email}</AppText>
          <AppText style={styles.meta}>Status: {getInviteStatusLabel(invite)}</AppText>
          <AppText style={styles.meta}>
            Expires:{' '}
            {invite.expires_at ? new Date(invite.expires_at).toLocaleString() : '-'}
          </AppText>
          <AppText style={styles.meta}>
            Last Sent:{' '}
            {invite.last_sent_at ? new Date(invite.last_sent_at).toLocaleString() : '-'}
          </AppText>
          <AppText style={styles.meta}>Resends: {invite.resent_count ?? 0}</AppText>

          {editingInviteId === invite.id ? (
            <>
              <Input
                label="New Your legal representative's email"
                value={editingInviteEmail}
                onChangeText={setEditingInviteEmail}
                placeholder="lawyer@email.com"
                keyboardType="email-address"
                autoCapitalize="none"
              />
              <View style={styles.row}>
                <TouchableOpacity
                  onPress={() =>
                    runAction(
                      async () => {
                        await authService.updateLawyerInviteEmail(invite.id, editingInviteEmail.trim());
                        setEditingInviteId(null);
                        setEditingInviteEmail('');
                        await loadLawyerInvites();
                      },
                      "Your legal representative's email updated",
                      null
                    )
                  }
                >
                  <AppText style={styles.linkText}>Save Email</AppText>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setEditingInviteId(null);
                    setEditingInviteEmail('');
                  }}
                >
                  <AppText style={styles.warnText}>Cancel</AppText>
                </TouchableOpacity>
              </View>
            </>
          ) : null}

          {invite.status !== 'accepted' ? (
            <View style={styles.row}>
              <TouchableOpacity
                onPress={() =>
                  runAction(
                    async () => {
                      await authService.resendLawyerInvite(invite.id);
                      await loadLawyerInvites();
                    },
                    'Lawyer invite resent',
                    null
                  )
                }
              >
                <AppText style={styles.linkText}>Resend Invite</AppText>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setEditingInviteId(invite.id);
                  setEditingInviteEmail(invite.lawyer_email || '');
                }}
              >
                <AppText style={styles.linkText}>Change Email</AppText>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      ))}
    </>
  );

  const renderPricing = () => (
    <>
      <View style={styles.card}>
        <AppText style={styles.cardTitle}>Location Pricing Rules</AppText>
        <AppText style={styles.meta}>
          Configure final amounts by state or local government area. LGA rules override state rules.
        </AppText>
        <View style={styles.targetGrid}>
          {pricingTargets.map((target) => (
            <View key={target.key} style={styles.targetCard}>
              <AppText style={styles.listTitle}>{target.label}</AppText>
              <AppText style={styles.meta}>
                {target.base_amount==null?'No base price. Set a location price.':`Base fee: ${new Intl.NumberFormat('en-NG',{style:'currency',currency:target.currency||'NGN'}).format(Number(target.base_amount))}`}
              </AppText>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.card}>
        <AppText style={styles.cardTitle}>
          {editingPricingRuleId ? 'Edit Pricing Rule' : 'Create Pricing Rule'}
        </AppText>
        <View style={styles.filtersRow}>
          {pricingTargets.map((target) => (
            <FilterChip
              key={target.key}
              label={target.label}
              active={pricingForm.applies_to === target.key}
              onPress={() =>
                setPricingForm((prev) => ({ ...prev, applies_to: target.key }))
              }
            />
          ))}
        </View>

        <Input
          label="Amount (NGN)"
          value={pricingForm.amount}
          onChangeText={(value) => setPricingForm((prev) => ({ ...prev, amount: value }))}
          keyboardType="numeric"
          placeholder="Enter final amount"
        />

        <SelectField
          label="State"
          value={selectedPricingState?.state_name}
          placeholder="Select state"
          onPress={() => setShowPricingStatePicker(true)}
        />

        <SelectField
          label="Local Government Area"
          value={pricingForm.lga_name}
          placeholder={selectedPricingState ? 'Whole state or choose LGA' : 'Choose state first'}
          onPress={() => setShowPricingLgaPicker(true)}
          disabled={!selectedPricingState}
          helperText="Leave empty to apply the amount to the whole state."
        />

        <View style={styles.switchRow}>
          <AppText style={styles.meta}>Rule is active</AppText>
          <Switch
            value={pricingForm.is_active}
            onValueChange={(value) =>
              setPricingForm((prev) => ({ ...prev, is_active: value }))
            }
          />
        </View>

        <Button
          title={editingPricingRuleId ? 'Update Pricing Rule' : 'Create Pricing Rule'}
          onPress={handleSavePricingRule}
          loading={submitting}
        />
        {editingPricingRuleId ? (
          <Button
            title="Cancel Edit"
            variant="outline"
            onPress={resetPricingForm}
            style={styles.marginTop}
          />
        ) : null}
      </View>

      {pricingRules.map((rule) => {
        const target = pricingTargets.find((item) => item.key === rule.applies_to);

        return (
          <View key={rule.id} style={styles.card}>
            <AppText style={styles.cardTitle}>{target?.label || rule.applies_to}</AppText>
            <AppText style={styles.meta}>State: {rule.state_name}</AppText>
            <AppText style={styles.meta}>LGA: {rule.lga_name || 'Whole state'}</AppText>
            <AppText style={styles.meta}>
              Amount: ₦{Number(rule.amount || 0).toLocaleString()}
            </AppText>
            <AppText style={styles.meta}>Status: {rule.is_active ? 'Active' : 'Inactive'}</AppText>
            <View style={styles.row}>
              <TouchableOpacity
                onPress={() => {
                  setEditingPricingRuleId(rule.id);
                  setPricingForm({
                    applies_to: rule.applies_to,
                    state_id: String(rule.state_id),
                    lga_name: rule.lga_name || '',
                    amount: String(rule.amount),
                    is_active: rule.is_active === true,
                  });
                  setSection('pricing');
                }}
              >
                <AppText style={styles.linkText}>Edit</AppText>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() =>
                  runAction(
                    () =>
                      superAdminService.updatePricingRule(rule.id, {
                        applies_to: rule.applies_to,
                        state_id: rule.state_id,
                        lga_name: rule.lga_name || undefined,
                        amount: rule.amount,
                        is_active: !rule.is_active,
                      }),
                    `Pricing rule ${rule.is_active ? 'disabled' : 'enabled'}`
                  )
                }
              >
                <AppText style={styles.linkText}>{rule.is_active ? "Disable" : "Enable"}</AppText>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() =>
                  runAction(
                    () => superAdminService.deletePricingRule(rule.id),
                    'Pricing rule deleted'
                  )
                }
              >
                <AppText style={styles.warnText}>Delete</AppText>
              </TouchableOpacity>
            </View>
          </View>
        );
      })}
    </>
  );

  const togglePropertySelection = (id) => {
    setSelectedPropertyIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleBulkPropertyAction = async () => {
    if (selectedPropertyIds.length === 0) {
      Toast.show({ type: 'error', text1: 'Select at least one property' });
      return;
    }
    if (!bulkAction) {
      Toast.show({ type: 'error', text1: 'Select a bulk action' });
      return;
    }
    const bulkPropertyCount = selectedPropertyIds.length;
    openOperationPrompt({
      type: 'bulk_properties',
      target: { id: 'bulk-properties' },
      title: `Bulk ${bulkAction ?? "{value0}"} properties`,
      message: `Apply ${bulkAction ?? "{value0}"} to selected properties (${bulkPropertyCount ?? "{value1}"}).`,
      label: "Reason",
      placeholder: "Explain why this bulk action is needed",
      confirmText: `Apply to ${bulkPropertyCount ?? "{value0}"}`,
      icon: 'home-outline',
      variant: 'danger',
      successMessage: `Bulk action "${bulkAction ?? "{value0}"}" completed on ${bulkPropertyCount ?? "{value1}"} properties`,
      run: async (note) => {
        await superAdminService.bulkPropertyAction(selectedPropertyIds, bulkAction, note);
        setSelectedPropertyIds([]);
        setBulkAction('');
      },
    });
  };

  const renderProperties = () => (
    <>
      <View style={styles.card}>
        <AppText style={styles.cardTitle}>Properties ({properties.length})</AppText>
        <AppText style={styles.meta}>
          Select multiple properties for bulk actions, or manage individually below.
        </AppText>
        {selectedPropertyIds.length > 0 && (
          <View style={styles.bulkActions}>
            <AppText style={styles.filterLabel}>{selectedPropertyIds.length} selected</AppText>
            <View style={styles.filtersRow}>
              {['unlist', 'feature', 'unfeature', 'delete'].map((action) => (
                <FilterChip
                  key={action}
                  label={action}
                  active={bulkAction === action}
                  onPress={() => setBulkAction(action)}
                />
              ))}
            </View>
            <View style={styles.row}>
              <Button
                title={`Apply to ${selectedPropertyIds.length}`}
                onPress={handleBulkPropertyAction}
                loading={submitting}
                size="sm"
              />
              <TouchableOpacity onPress={() => setSelectedPropertyIds([])}>
                <AppText style={styles.warnText}>Clear Selection</AppText>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>

      {properties.length === 0 ? (
        <EmptyState
          icon="home-outline"
          title="No properties"
          message="Properties will appear here once listed."
        />
      ) : (
        properties.map((item) => (
          <View key={item.id} style={styles.card}>
            <View style={styles.rowBetween}>
              <TouchableOpacity onPress={() => togglePropertySelection(item.id)}>
                <View style={styles.checkboxRow}>
                  <View style={[styles.checkbox, selectedPropertyIds.includes(item.id) && styles.checkboxActive]}>
                    {selectedPropertyIds.includes(item.id) && <AppText style={styles.checkmark}>✓</AppText>}
                  </View>
                  <AppText style={styles.cardTitle}>{item.title}</AppText>
                </View>
              </TouchableOpacity>
              {item.is_featured !== undefined && (
                <StatusBadge status={item.is_featured ? 'featured' : 'standard'} />
              )}
            </View>
            <AppText style={styles.meta}>{item.landlord_name || 'No landlord'}</AppText>
            {item.state_name ? <AppText style={styles.meta}>State: {item.state_name}</AppText> : null}
            {item.city ? <AppText style={styles.meta}>City: {item.city}</AppText> : null}
            {item.price ? <AppText style={styles.meta}>Price: ₦{Number(item.price).toLocaleString()}</AppText> : null}
            <StatusBadge status={item.status || 'active'} />
            <Button title='View property details' size='sm' onPress={() => navigation.navigate('AdminPropertyDetail', { id: item.id })} />
            <View style={styles.row}>
              <TouchableOpacity
                onPress={() =>
                  openOperationPrompt({
                    type: 'unlist_property',
                    target: item,
                    title: "Unlist property",
                    message: `${(item.title || "This property") ?? "{value0}"} will be hidden from listings.`,
                    label: "Unlist reason",
                    placeholder: "Explain why this property is being unlisted",
                    confirmText: "Unlist property",
                    icon: 'eye-off-outline',
                    variant: 'danger',
                    successMessage: 'Property unlisted',
                    run: (note) => superAdminService.unlistProperty(item.id, note),
                  })
                }
              >
                <AppText style={styles.warnText}>Unlist</AppText>
              </TouchableOpacity>
              {item.is_featured ? (
                <TouchableOpacity
                  onPress={() =>
                    openOperationPrompt({
                      type: 'unfeature_property',
                      target: item,
                      title: "Remove from featured",
                      message: `${(item.title || "This property") ?? "{value0}"} will no longer be featured.`,
                      label: "Unfeature reason",
                      placeholder: "Explain why this property is being unfeatured",
                      confirmText: "Unfeature property",
                      icon: 'star-outline',
                      variant: 'danger',
                      successMessage: 'Property unfeatured',
                      run: (note) => superAdminService.unfeatureProperty(item.id, note),
                    })
                  }
                >
                  <AppText style={styles.linkText}>Unfeature</AppText>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  onPress={() =>
                    openOperationPrompt({
                      type: 'feature_property',
                      target: item,
                      title: "Feature property",
                      message: `${(item.title || "This property") ?? "{value0}"} will be highlighted as featured.`,
                      label: "Feature reason",
                      placeholder: "Explain why this property should be featured",
                      confirmText: "Feature property",
                      icon: 'star-outline',
                      successMessage: 'Property featured',
                      run: (note) => superAdminService.featureProperty(item.id, note),
                    })
                  }
                >
                  <AppText style={styles.linkText}>Feature</AppText>
                </TouchableOpacity>
              )}
            </View>
          </View>
        ))
      )}
    </>
  );

  const handleUpdateReportStatus = async (reportId, status) => {
    const applyStatus = async (note) => {
      await superAdminService.updateReportStatus(reportId, status, note);
      setReportStatusTargets((prev) => {
        const updated = { ...prev };
        delete updated[reportId];
        return updated;
      });
    };

    // The backend only demands an investigation note for closing statuses.
    if (status !== 'resolved' && status !== 'dismissed') {
      await runAction(() => applyStatus(''), `Report status changed to ${status}`);
      return;
    }

    openOperationPrompt({
      type: 'report_status',
      target: { id: reportId },
      title: `Mark report ${status ?? "{value0}"}`,
      message: `This report will be marked as ${status ?? "{value0}"}.`,
      label: "Investigation note",
      placeholder: "Summarise what the investigation found",
      confirmText: `Mark ${status ?? "{value0}"}`,
      icon: 'document-text-outline',
      variant: status === 'dismissed' ? 'danger' : 'primary',
      successMessage: `Report status changed to ${status ?? "{value0}"}`,
      run: (note) => applyStatus(note),
    });
  };

  const toggleReportStatusPicker = (reportId) => {
    setReportStatusTargets((prev) => {
      if (prev[reportId]) {
        const updated = { ...prev };
        delete updated[reportId];
        return updated;
      }
      return { ...prev, [reportId]: true };
    });
  };

  const renderModeration = () => {
    const pendingVerifications = verifications.filter((item) => {
      const status = getReviewStatus(item);
      return status === 'pending';
    });
    const openReports = reports.filter((item) => !['resolved', 'dismissed'].includes(item.status));
    const openFraud = fraud.filter((item) => !['resolved', 'closed'].includes(item.status));

    return (
      <>
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <View style={styles.flex1}>
              <AppText style={styles.cardTitle}>Live Moderation Queue</AppText>
              <AppText style={styles.meta}>
                Review identity checks, user reports, and fraud flags from one native screen.
              </AppText>
            </View>
            <View style={styles.liveDot} />
          </View>
          <View style={styles.analyticsGrid}>
            <View style={styles.analyticsCard}>
              <AppText style={styles.analyticsValue}>{pendingVerifications.length}</AppText>
              <AppText minFontSize={12} style={styles.analyticsLabel}>Verifications</AppText>
            </View>
            <View style={styles.analyticsCard}>
              <AppText style={styles.analyticsValue}>{openReports.length}</AppText>
              <AppText minFontSize={12} style={styles.analyticsLabel}>Reports</AppText>
            </View>
            <View style={styles.analyticsCard}>
              <AppText style={styles.analyticsValue}>{openFraud.length}</AppText>
              <AppText minFontSize={12} style={styles.analyticsLabel}>Fraud Flags</AppText>
            </View>
          </View>
          <Button
            title="Refresh Moderation"
            onPress={() =>
              runAction(
                async () => {
                  await Promise.all([loadVerificationData(), loadAll()]);
                },
                'Moderation queue refreshed',
                null
              )
            }
            loading={submitting}
          />
        </View>

        <AppText style={styles.sectionTitle}>Pending Verifications</AppText>
        {pendingVerifications.length === 0 ? (
          <AppText style={styles.meta}>No pending identity verifications.</AppText>
        ) : (
          pendingVerifications.slice(0, 6).map((item) => (
            <View key={`verification-${item.id}`} style={styles.card}>
              <AppText style={styles.cardTitle}>{item.full_name}</AppText>
              <AppText style={styles.meta}>{item.email}</AppText>
              <View style={styles.row}>
                <TouchableOpacity
                  onPress={() =>
                    openOperationPrompt({title:'Approve identity',label:'Approval note',message:'Confirm the identity evidence and explain your decision.',successMessage:'Verification approved',run:note=>superAdminService.approveVerification(item.id,note)})
                  }
                >
                  <AppText style={styles.linkText}>Approve</AppText>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() =>
                    openOperationPrompt({
                      type: 'reject_verification',
                      target: item,
                      title: "Reject verification",
                      message: `${(item.full_name || item.email || "This user") ?? "{value0}"}'s identity verification will be rejected.`,
                      label: "Rejection reason",
                      placeholder: "Explain why this verification is rejected",
                      confirmText: "Reject verification",
                      icon: 'close-circle-outline',
                      variant: 'danger',
                      successMessage: 'Verification rejected',
                      run: (note) => superAdminService.rejectVerification(item.id, note),
                    })
                  }
                >
                  <AppText style={styles.warnText}>Reject</AppText>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}

        <AppText style={styles.sectionTitle}>Open Reports</AppText>
        {openReports.length === 0 ? (
          <AppText style={styles.meta}>No open reports.</AppText>
        ) : (
          openReports.slice(0, 6).map((item) => (
            <View key={`report-${item.id}`} style={styles.card}>
              <AppText style={styles.cardTitle}>{item.reason || item.report_reason || `Report #${item.id}`}</AppText>
              <StatusBadge status={item.status || 'open'} />
              <TouchableOpacity
                onPress={() =>
                  openOperationPrompt({
                    type: 'resolve_report',
                    target: item,
                    title: 'Resolve report',
                    message: `${
                      item.reason || item.report_reason || `Report #${item.id}`
                    } will be marked resolved.`,
                    label: 'Investigation note',
                    placeholder: 'Summarise what the investigation found',
                    confirmText: 'Resolve report',
                    icon: 'checkmark-circle-outline',
                    successMessage: 'Report resolved',
                    run: (note) => superAdminService.resolveReport(item.id, note),
                  })
                }
              >
                <AppText style={styles.linkText}>Resolve</AppText>
              </TouchableOpacity>
            </View>
          ))
        )}

        <AppText style={styles.sectionTitle}>Fraud Flags</AppText>
        {openFraud.length === 0 ? (
          <AppText style={styles.meta}>No open fraud flags.</AppText>
        ) : (
          openFraud.slice(0, 6).map((item) => (
            <View key={`fraud-${item.id}`} style={styles.card}>
              <AppText style={styles.cardTitle}>{item.rule || 'Fraud flag'}</AppText>
              <AppText style={styles.meta}>Score: {item.score ?? '-'}</AppText>
              <TouchableOpacity
                onPress={() =>
                  openOperationPrompt({
                    type: 'resolve_fraud',
                    target: item,
                    title: "Resolve fraud flag",
                    message: `${(item.rule || "This fraud flag") ?? "{value0}"} will be marked resolved.`,
                    label: "Resolution note",
                    placeholder: "Explain how this flag was investigated and resolved",
                    confirmText: "Resolve flag",
                    icon: 'shield-checkmark-outline',
                    successMessage: 'Fraud flag resolved',
                    run: (note) => superAdminService.resolveFraudFlag(item.id, note),
                  })
                }
              >
                <AppText style={styles.linkText}>Resolve</AppText>
              </TouchableOpacity>
            </View>
          ))
        )}
      </>
    );
  };

  const renderReports = () => {
    const reportStatusOptions = ['open', 'investigating', 'resolved', 'dismissed'];

    return (
      <>
        <View style={styles.card}>
          <AppText style={styles.cardTitle}>Reports ({reports.length})</AppText>
          <AppText style={styles.meta}>
            Manage reported content. Update status to track investigation progress.
          </AppText>
        </View>

        {reports.length === 0 ? (
          <EmptyState
            icon="flag-outline"
            title="No reports"
            message="User reports will appear here."
          />
        ) : (
          reports.map((item) => (
            <View key={item.id} style={styles.card}>
              <AppText style={styles.cardTitle}>{item.reason || item.report_reason || `Report #${item.id}`}</AppText>
              <View style={styles.rowBetween}>
                <StatusBadge status={item.status || 'open'} />
                <TouchableOpacity onPress={() => toggleReportStatusPicker(item.id)}>
                  <AppText style={styles.linkText}>Change Status</AppText>
                </TouchableOpacity>
              </View>
              {item.reporter_name ? (
                <AppText style={styles.meta}>Reported by: {item.reporter_name}</AppText>
              ) : null}
              {item.reported_user_name ? (
                <AppText style={styles.meta}>Against: {item.reported_user_name}</AppText>
              ) : null}
              {item.property_title ? (
                <AppText style={styles.meta}>Property: {item.property_title}</AppText>
              ) : null}
              {item.description ? (
                <AppText style={styles.meta}>Details: {item.description}</AppText>
              ) : null}
              {item.created_at ? (
                <AppText style={styles.meta}>
                  Created: {new Date(item.created_at).toLocaleString()}
                </AppText>
              ) : null}

              {reportStatusTargets[item.id] && (
                <View style={styles.statusOptions}>
                  <AppText style={styles.filterLabel}>Set Status:</AppText>
                  <View style={styles.filtersRow}>
                    {reportStatusOptions.map((status) => (
                      <FilterChip
                        key={status}
                        label={status}
                        active={(item.status || 'open') === status}
                        onPress={() => handleUpdateReportStatus(item.id, status)}
                      />
                    ))}
                  </View>
                </View>
              )}

              <View style={styles.row}>
                <TouchableOpacity
                  onPress={() =>
                    openOperationPrompt({
                      type: 'resolve_report',
                      target: item,
                      title: 'Resolve report',
                      message: `${
                        item.reason || item.report_reason || `Report #${item.id}`
                      } will be marked resolved.`,
                      label: 'Investigation note',
                      placeholder: 'Summarise what the investigation found',
                      confirmText: 'Resolve report',
                      icon: 'checkmark-circle-outline',
                      successMessage: 'Report resolved',
                      run: (note) => superAdminService.resolveReport(item.id, note),
                    })
                  }
                >
                  <AppText style={styles.linkText}>Resolve</AppText>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </>
    );
  };

  const renderBroadcasts = () => (
    <>
      <View style={styles.card}>
        <AppText style={styles.cardTitle}>Send Broadcast</AppText>
        <Input
          label="Title"
          value={broadcastForm.title}
          onChangeText={(value) => setBroadcastForm((prev) => ({ ...prev, title: value }))}
        />
        <Input
          label="Message"
          value={broadcastForm.message}
          onChangeText={(value) => setBroadcastForm((prev) => ({ ...prev, message: value }))}
          multiline
          numberOfLines={4}
        />
        <Input
          label="Target Role"
          value={broadcastForm.target_role}
          onChangeText={(value) =>
            setBroadcastForm((prev) => ({ ...prev, target_role: value }))
          }
          placeholder="tenant, landlord, admin, lawyer"
        />
        <Button
          title="Send Broadcast"
          onPress={() =>
            runAction(() => superAdminService.createBroadcast(broadcastForm), 'Broadcast sent')
          }
        />
      </View>

      {broadcasts.length === 0 ? (
        <EmptyState
          icon="megaphone-outline"
          title="No broadcasts yet"
          message="Broadcasts you send will be listed here."
        />
      ) : (
        broadcasts.map((item) => (
          <View key={item.id} style={styles.card}>
            <AppText style={styles.cardTitle}>{item.title}</AppText>
            <AppText style={styles.meta}>{item.message}</AppText>
            <AppText style={styles.meta}>Target: {item.target_role || 'all'}</AppText>
          </View>
        ))
      )}
    </>
  );

  const renderFlags = () => (
    <FlagsSection
      flags={flags}
      onToggle={(key, enabled) =>
        openOperationPrompt({
          type: 'toggle_flag',
          target: { id: key },
          title: `${(enabled ? "Enable" : "Disable") ?? "{value0}"} feature flag`,
          message: `${key ?? "{value0}"} will be turned ${(enabled ? "on" : "off") ?? "{value1}"}.`,
          label: "Change reason",
          placeholder: "Explain why this flag is changing",
          confirmText: enabled ? "Enable flag" : "Disable flag",
          icon: 'toggle-outline',
          variant: enabled ? 'primary' : 'danger',
          successMessage: 'Flag updated',
          run: (note) => superAdminService.updateFlag(key, enabled, note),
        })
      }
    />
  );

  const renderRegistrationAccess = () => <RegistrationAccessSection />;

  const renderPropertyRequests = () => (
    <PropertyRequestWorkflowSection mode="support" title="Tenant Property Requests" />
  );

  const renderSfaPermissions = () => (
    <>
      <AppText style={styles.sectionTitle}>Super Financial Admin Permissions</AppText>
      {sfaList.length === 0 ? (
        <AppText style={styles.meta}>No SFA records found.</AppText>
      ) : (
        sfaList.map((item) => (
          <View key={item.id || item.super_financial_admin_id} style={styles.card}>
            <AppText style={styles.cardTitle}>{item.full_name || item.email}</AppText>
            <AppText style={styles.meta}>Approve admins: {String(item.can_approve_admins)}</AppText>
            <TouchableOpacity
              onPress={() =>
                runAction(
                  () =>
                    superAdminService.updateSFAPermission(item.super_financial_admin_id, {
                      can_approve_admins: !item.can_approve_admins,
                    }),
                  'SFA permissions updated',
                  loadSfaPermissions
                )
              }
            >
              <AppText style={styles.linkText}>Toggle approve admins</AppText>
            </TouchableOpacity>
          </View>
        ))
      )}
    </>
  );

  const renderPlatformAgents = () => (
    <>
      <AppText style={styles.sectionTitle}>Platform Agents</AppText>
      {platformAgents.length === 0 ? (
        <AppText style={styles.meta}>No platform agents loaded.</AppText>
      ) : (
        platformAgents.map((agent) => (
          <View key={agent.id} style={styles.card}>
            <AppText style={styles.cardTitle}>{agent.full_name || agent.email}</AppText>
            <AppText style={styles.meta}>{agent.email}</AppText>
            <AppText style={styles.meta}>Status: {agent.status || 'active'}</AppText>
          </View>
        ))
      )}
    </>
  );

  const renderAdSpaces = () => (
    <>
      <View style={styles.card}>
        <AppText style={styles.sectionTitle}>{editingAdSpaceId ? 'Edit Ad Space' : 'Create Ad Space'}</AppText>
        <AppText style={styles.meta}>Create, update, pause, and delete sponsored placements from mobile.</AppText>

        <AppText style={styles.filterLabel}>Placement</AppText>
        <View style={styles.filtersRow}>
          {adPlacements.map((placement) => (
            <FilterChip
              key={placement.value}
              label={placement.label}
              active={adSpaceForm.placement === placement.value}
              onPress={() =>
                setAdSpaceForm((prev) => ({ ...prev, placement: placement.value }))
              }
            />
          ))}
        </View>

        <Input
          label="Title"
          value={adSpaceForm.title}
          onChangeText={(value) => setAdSpaceForm((prev) => ({ ...prev, title: value }))}
          placeholder="Ad headline"
        />
        <Input
          label="Sponsor"
          value={adSpaceForm.sponsor_name}
          onChangeText={(value) => setAdSpaceForm((prev) => ({ ...prev, sponsor_name: value }))}
          placeholder="Sponsor name"
        />
        <AppText style={styles.filterLabel}>Description</AppText>
        <TextInput
          value={adSpaceForm.description}
          onChangeText={(value) => setAdSpaceForm((prev) => ({ ...prev, description: value }))}
          placeholder="Short ad message"
          multiline
          style={styles.textArea}
        />
        <Input
          label="Image URL"
          value={adSpaceForm.image_url}
          onChangeText={(value) => setAdSpaceForm((prev) => ({ ...prev, image_url: value }))}
          placeholder="https://... or /uploads/ad-spaces/image.jpg"
          autoCapitalize="none"
        />
        <Input
          label="Target URL"
          value={adSpaceForm.target_url}
          onChangeText={(value) => setAdSpaceForm((prev) => ({ ...prev, target_url: value }))}
          placeholder="/register, /properties/123, or https://..."
          autoCapitalize="none"
        />
        <Input
          label="CTA Label"
          value={adSpaceForm.cta_label}
          onChangeText={(value) => setAdSpaceForm((prev) => ({ ...prev, cta_label: value }))}
          placeholder="Learn more"
        />
        <View style={styles.row}>
          <View style={styles.flex1}>
            <Input
              label="Background Color"
              value={adSpaceForm.background_color}
              onChangeText={(value) => setAdSpaceForm((prev) => ({ ...prev, background_color: value }))}
              placeholder="#ffffff"
              autoCapitalize="none"
            />
          </View>
          <View style={styles.flex1}>
            <Input
              label="Text Color"
              value={adSpaceForm.text_color}
              onChangeText={(value) => setAdSpaceForm((prev) => ({ ...prev, text_color: value }))}
              placeholder="#111827"
              autoCapitalize="none"
            />
          </View>
        </View>
        <Input
          label="Sort Order"
          value={adSpaceForm.sort_order}
          onChangeText={(value) => setAdSpaceForm((prev) => ({ ...prev, sort_order: value }))}
          keyboardType="number-pad"
        />
        <Input
          label="Starts At"
          value={adSpaceForm.starts_at}
          onChangeText={(value) => setAdSpaceForm((prev) => ({ ...prev, starts_at: value }))}
          placeholder="YYYY-MM-DDTHH:mm or leave blank"
          autoCapitalize="none"
        />
        <Input
          label="Ends At"
          value={adSpaceForm.ends_at}
          onChangeText={(value) => setAdSpaceForm((prev) => ({ ...prev, ends_at: value }))}
          placeholder="YYYY-MM-DDTHH:mm or leave blank"
          autoCapitalize="none"
        />

        <View style={styles.switchRow}>
          <AppText style={styles.filterLabel}>Active</AppText>
          <Switch
            value={adSpaceForm.is_active}
            onValueChange={(value) => setAdSpaceForm((prev) => ({ ...prev, is_active: value }))}
          />
        </View>

        <View
          style={[
            styles.adPreview,
            { backgroundColor: adSpaceForm.background_color || '#ffffff' },
          ]}
        >
          <AppText style={[styles.cardTitle, { color: adSpaceForm.text_color || '#111827' }]}>
            {adSpaceForm.title || 'Ad preview title'}
          </AppText>
          <AppText style={[styles.meta, { color: adSpaceForm.text_color || '#111827' }]}>
            {adSpaceForm.description || 'Description preview'}
          </AppText>
        </View>

        <View style={styles.row}>
          <Button
            title={editingAdSpaceId ? 'Update Ad' : 'Create Ad'}
            onPress={handleSaveAdSpace}
            loading={submitting}
            size="sm"
          />
          {editingAdSpaceId ? (
            <Button title="New Ad" variant="outline" onPress={resetAdSpaceForm} size="sm" />
          ) : null}
        </View>
      </View>

      <AppText style={styles.sectionTitle}>Ad Spaces</AppText>
      {adSpaces.length === 0 ? (
        <EmptyState
          icon="megaphone-outline"
          title="No ad spaces configured"
          message="Create a sponsored placement above."
        />
      ) : (
        adSpaces.map((ad) => (
          <View key={ad.id} style={styles.card}>
            <AppText style={styles.cardTitle}>{ad.title || ad.placement}</AppText>
            <AppText style={styles.meta}>Placement: {ad.placement}</AppText>
            <AppText style={styles.meta}>Sponsor: {ad.sponsor_name || '-'}</AppText>
            <AppText style={styles.meta}>Target: {ad.target_url || '-'}</AppText>
            <AppText style={styles.meta}>Active: {ad.is_active ? 'Yes' : 'No'}</AppText>
            <AppText style={styles.meta}>Impressions: {ad.impression_count ?? 0}</AppText>
            <AppText style={styles.meta}>Clicks: {ad.click_count ?? 0}</AppText>
            <View style={styles.row}>
              <TouchableOpacity onPress={() => handleEditAdSpace(ad)}>
                <AppText style={styles.linkText}>Edit</AppText>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleToggleAdSpace(ad)}>
                <AppText style={styles.linkText}>{ad.is_active ? 'Pause' : 'Activate'}</AppText>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleDeleteAdSpace(ad.id)}>
                <AppText style={styles.warnText}>Delete</AppText>
              </TouchableOpacity>
            </View>
          </View>
        ))
      )}
    </>
  );

  const renderFraud = () =>
    fraud.length === 0 ? (
      <EmptyState
        icon="alert-circle-outline"
        title="No fraud flags"
        message="Suspicious activity flagged by the rules engine will appear here."
      />
    ) : (
      fraud.map((item) => (
        <View key={item.id} style={styles.card}>
          <AppText style={styles.cardTitle}>{item.rule || 'Fraud rule'}</AppText>
          <AppText style={styles.meta}>Score: {item.score}</AppText>
          <TouchableOpacity
            onPress={() =>
              openOperationPrompt({
                type: 'resolve_fraud',
                target: item,
                title: "Resolve fraud flag",
                message: `${(item.rule || "This fraud flag") ?? "{value0}"} will be marked resolved.`,
                label: "Resolution note",
                placeholder: "Explain how this flag was investigated and resolved",
                confirmText: "Resolve flag",
                icon: 'shield-checkmark-outline',
                successMessage: 'Fraud flag resolved',
                run: (note) => superAdminService.resolveFraudFlag(item.id, note),
              })
            }
          >
            <AppText style={styles.linkText}>Resolve</AppText>
          </TouchableOpacity>
        </View>
      ))
    );

  const renderLogs = () => {
    const query = logSearch.trim().toLowerCase();
    const filteredLogs = query
      ? logs.filter((item) =>
          [
            item.action,
            item.event_type,
            item.user_name,
            item.actor_name,
            item.user_email,
            item.actor_email,
            item.target_type,
          ]
            .filter(Boolean)
            .some((field) => String(field).toLowerCase().includes(query))
        )
      : logs;

    return (
      <>
        <View style={styles.card}>
          <AppText style={styles.cardTitle}>Audit Logs</AppText>
          <Input
            label="Search"
            value={logSearch}
            onChangeText={setLogSearch}
            placeholder="Action, user or target"
          />
          <AppText style={styles.meta}>
            Showing {filteredLogs.length} of {logs.length} entries
          </AppText>
        </View>

        {filteredLogs.length === 0 ? (
          <EmptyState
            icon="document-text-outline"
            title="No audit logs found"
            message={
              logs.length === 0
                ? 'Activity will appear here as admins use the platform.'
                : 'No entries match your search.'
            }
          />
        ) : (
          filteredLogs.map((item, index) => (
            <View key={`${item.id || 'log'}-${index}`} style={styles.card}>
              <AppText style={styles.cardTitle}>
                {item.action || item.event_type || 'Audit log'}
              </AppText>
              <AppText style={styles.meta}>
                {item.user_name || item.actor_name || 'System'}
              </AppText>
              <AppText style={styles.meta}>
                {item.created_at ? new Date(item.created_at).toLocaleString() : ''}
              </AppText>
            </View>
          ))
        )}
      </>
    );
  };

  // ===================== NEW: ANALYTICS TAB =====================
  const renderStructuredAnalytics = () => {
    const analyticEntries = Object.entries(analytics).filter(([key]) => key !== 'operations');
    const timeRangeOptions = [
      { label: 'Today', value: 'today' },
      { label: 'This Week', value: 'week' },
      { label: 'This Month', value: 'month' },
      { label: 'All Time', value: 'all' },
    ];

    const fetchAnalytics = async (range) => {
      const response = await superAdminService.getAnalytics(range);
      setAnalytics(pickObject(response, ['data']) || {});
    };

    const selectTimeRange = (range) => {
      setAnalyticsTimeRange(range);
      runAction(() => fetchAnalytics(range), 'Analytics updated', null);
    };

    return (
      <View>
        <View style={styles.card}>
          <AppText style={styles.cardTitle}>Analytics Dashboard</AppText>
          <AppText style={styles.filterLabel}>Time Range</AppText>
          <View style={styles.filtersRow}>
            {timeRangeOptions.map((opt) => (
              <FilterChip
                key={opt.value}
                label={opt.label}
                active={analyticsTimeRange === opt.value}
                onPress={() => selectTimeRange(opt.value)}
              />
            ))}
          </View>
          <Button
            title="Refresh Analytics"
            onPress={() =>
              runAction(
                () => fetchAnalytics(analyticsTimeRange),
                'Analytics refreshed',
                null
              )
            }
            loading={submitting}
          />
        </View>

        <OperationsAnalytics data={analytics.operations} />

        {analyticEntries.length === 0 ? (
          <EmptyState
            icon="analytics-outline"
            title="No analytics data"
            message="Data will appear once users interact with the platform."
          />
        ) : (
          <View style={styles.analyticsGrid}>
            {analyticEntries.map(([key, value]) => {
              const label = key
                .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
                .replace(/_/g, ' ')
                .replace(/\b\w/g, (c) => c.toUpperCase());
              const rows = analyticsBreakdownRows(value);
              if (rows.length > 0) {
                return (
                  <View key={key} style={[styles.analyticsCard, styles.analyticsCardWide]}>
                    <AppText minFontSize={12} style={styles.analyticsLabel}>{label}</AppText>
                    {rows.map((row, index) => (
                      <View key={`${key}-${index}`} style={styles.breakdownRow}>
                        <AppText style={styles.breakdownLabel}>{row.label}</AppText>
                        <AppText style={styles.breakdownValue}>
                          {formatDisplayValue(row.count)}
                        </AppText>
                      </View>
                    ))}
                  </View>
                );
              }
              return (
                <View key={key} style={styles.analyticsCard}>
                  <AppText style={styles.analyticsValue}>{formatAnalyticsValue(value)}</AppText>
                  <AppText minFontSize={12} style={styles.analyticsLabel}>{label}</AppText>
                </View>
              );
            })}
          </View>
        )}
      </View>
    );
  };

  // ===================== NEW: PLATFORM LAWYERS TAB =====================
  const resetLawyerForm = () => {
    setLawyerForm({
      full_name: '',
      email: '',
      phone: '',
      state_id: '',
      specialization: '',
      license_number: '',
    });
    setEditingLawyerId(null);
  };

  const handleSaveLawyer = async () => {
    if (!lawyerForm.full_name || !lawyerForm.email) {
      Toast.show({ type: 'error', text1: 'Full name and email are required' });
      return;
    }

    await runAction(
      async () => {
        if (editingLawyerId) {
          await superAdminService.updatePlatformLawyer(editingLawyerId, lawyerForm);
        } else {
          await superAdminService.createManualPlatformLawyer(lawyerForm);
        }
        resetLawyerForm();
        setShowAddLawyerModal(false);
        await loadPlatformLawyers();
      },
      editingLawyerId ? 'Platform lawyer updated' : 'Platform lawyer created',
      null
    );
  };

  const handleDeleteLawyer = (lawyerId, lawyerName) => {
    Alert.alert(
      'Delete Platform Lawyer',
      `Are you sure you want to remove ${lawyerName} from platform lawyers?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () =>
            openOperationPrompt({
              type: 'delete_platform_lawyer',
              target: { id: lawyerId, full_name: lawyerName },
              title: "Delete platform lawyer",
              message: `${(lawyerName || "This lawyer") ?? "{value0}"} will be removed from the platform lawyer list.`,
              label: "Deletion reason",
              placeholder: "Explain why this lawyer is being removed",
              confirmText: "Delete lawyer",
              icon: 'trash-outline',
              variant: 'danger',
              successMessage: 'Platform lawyer removed',
              reload: null,
              run: async (note) => {
                await superAdminService.deletePlatformLawyer(lawyerId, note);
                await loadPlatformLawyers();
              },
            }),
        },
      ]
    );
  };

  const handleReviewApplication = (applicationId, action) => {
    setSelectedApplicationId(applicationId);
    setReviewAction(action);
    setReviewNote('');
    setShowReviewDialog(true);
  };

  const confirmReviewApplication = async () => {
    if (!selectedApplicationId || !reviewAction) return;

    await runAction(
      async () => {
        if (reviewAction === 'approve') {
          await superAdminService.approvePlatformLawyerApplication(selectedApplicationId, reviewNote);
        } else {
          await superAdminService.rejectPlatformLawyerApplication(selectedApplicationId, reviewNote);
        }
        setShowReviewDialog(false);
        setSelectedApplicationId(null);
        setReviewAction(null);
        setReviewNote('');
        await loadPlatformLawyers();
        await loadLawyerApplications();
      },
      reviewAction === 'approve' ? 'Lawyer application approved' : 'Lawyer application rejected',
      null
    );
  };

  const renderPlatformLawyers = () => (
    <>
      <View style={styles.card}>
      <LawyerTransfers />
        <View style={styles.rowBetween}>
          <AppText style={styles.cardTitle}>Platform Lawyers</AppText>
          <TouchableOpacity
            accessibilityRole="button"
            activeOpacity={0.84}
            style={styles.smallBtn}
            onPress={() => {
              resetLawyerForm();
              setShowAddLawyerModal(true);
            }}
          >
            <AppText style={styles.smallBtnText}>+ Add Lawyer</AppText>
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          onPress={() => {
            loadLawyerApplications();
            setShowLawyerApplications(!showLawyerApplications);
          }}
        >
          <AppText style={styles.linkText}>
            {showLawyerApplications ? 'Hide' : 'View'} Pending Applications
          </AppText>
        </TouchableOpacity>
      </View>

      {showLawyerApplications && (
        <>
          {lawyerApplications.length === 0 ? (
            <EmptyState title="No pending applications" message="No lawyer applications awaiting review." />
          ) : (
            lawyerApplications.map((app) => (
              <View key={app.id} style={styles.card}>
                <AppText style={styles.cardTitle}>{app.full_name || app.name}</AppText>
                {app.email ? <AppText style={styles.meta}>Email: {app.email}</AppText> : null}
                {app.phone ? <AppText style={styles.meta}>Phone: {app.phone}</AppText> : null}
                {app.specialization ? <AppText style={styles.meta}>Specialization: {app.specialization}</AppText> : null}
                {app.license_number ? <AppText style={styles.meta}>License: {app.license_number}</AppText> : null}
                {app.state_name ? <AppText style={styles.meta}>State: {app.state_name}</AppText> : null}
                {app.notes ? <AppText style={styles.meta}>Notes: {app.notes}</AppText> : null}
                <View style={styles.row}>
                  <TouchableOpacity onPress={() => handleReviewApplication(app.id, 'approve')}>
                    <AppText style={styles.linkText}>Approve</AppText>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => handleReviewApplication(app.id, 'reject')}>
                    <AppText style={styles.warnText}>Reject</AppText>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </>
      )}

      {platformLawyers.length === 0 ? (
        <EmptyState
          icon="briefcase-outline"
          title="No platform lawyers"
          message="Add a lawyer manually or review pending applications."
        />
      ) : (
        platformLawyers.map((lawyer) => (
          <View key={lawyer.id} style={styles.card}>
            <View style={styles.rowBetween}>
              <AppText style={styles.cardTitle}>{lawyer.full_name || lawyer.name}</AppText>
              <StatusBadge status={lawyer.status || lawyer.invite_status || 'active'} />
            </View>
            {lawyer.email ? <AppText style={styles.meta}>Email: {lawyer.email}</AppText> : null}
            {lawyer.phone ? <AppText style={styles.meta}>Phone: {lawyer.phone}</AppText> : null}
            {lawyer.specialization ? <AppText style={styles.meta}>Specialization: {lawyer.specialization}</AppText> : null}
            {lawyer.license_number ? <AppText style={styles.meta}>License: {lawyer.license_number}</AppText> : null}
            {lawyer.state_name ? <AppText style={styles.meta}>State: {lawyer.state_name}</AppText> : null}

            <View style={styles.row}>
              {lawyer.invite_status !== 'accepted' ? (
                <TouchableOpacity
                  onPress={() =>
                    runAction(
                      async () => {
                        await superAdminService.resendPlatformLawyerInvite(lawyer.id);
                        await loadPlatformLawyers();
                      },
                      'Invite resent',
                      null
                    )
                  }
                >
                  <AppText style={styles.linkText}>Resend Invite</AppText>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                onPress={() => {
                  setEditingLawyerId(lawyer.id);
                  setLawyerForm({
                    full_name: lawyer.full_name || lawyer.name || '',
                    email: lawyer.email || '',
                    phone: lawyer.phone || '',
                    state_id: String(lawyer.state_id || ''),
                    specialization: lawyer.specialization || '',
                    license_number: lawyer.license_number || '',
                  });
                  setShowAddLawyerModal(true);
                }}
              >
                <AppText style={styles.linkText}>Edit</AppText>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleDeleteLawyer(lawyer.id, lawyer.full_name || lawyer.name)}>
                <AppText style={styles.warnText}>Remove</AppText>
              </TouchableOpacity>
            </View>
          </View>
        ))
      )}

      {/* Add/Edit Lawyer Modal */}
      <ConfirmDialog
        visible={showAddLawyerModal}
        title={editingLawyerId ? 'Edit Platform Lawyer' : 'Add Platform Lawyer'}
        message=""
        confirmText={editingLawyerId ? 'Update' : 'Add Lawyer'}
        cancelText="Cancel"
        onConfirm={handleSaveLawyer}
        onCancel={() => {
          setShowAddLawyerModal(false);
          resetLawyerForm();
        }}
        loading={submitting}
        variant="primary"
      />
      {showAddLawyerModal && (
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <AppText style={styles.cardTitle}>{editingLawyerId ? 'Edit Platform Lawyer' : 'Add Platform Lawyer'}</AppText>
            <Input
              label="Full Name"
              value={lawyerForm.full_name}
              onChangeText={(v) => setLawyerForm((prev) => ({ ...prev, full_name: v }))}
              placeholder="Enter lawyer name"
            />
            <Input
              label="Email"
              value={lawyerForm.email}
              onChangeText={(v) => setLawyerForm((prev) => ({ ...prev, email: v }))}
              placeholder="lawyer@email.com"
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <Input
              label="Phone"
              value={lawyerForm.phone}
              onChangeText={(v) => setLawyerForm((prev) => ({ ...prev, phone: v }))}
              placeholder="Phone number"
              keyboardType="phone-pad"
            />
            <Input
              label="Specialization"
              value={lawyerForm.specialization}
              onChangeText={(v) => setLawyerForm((prev) => ({ ...prev, specialization: v }))}
              placeholder="e.g. Property Law, Litigation"
            />
            <Input
              label="License Number"
              value={lawyerForm.license_number}
              onChangeText={(v) => setLawyerForm((prev) => ({ ...prev, license_number: v }))}
              placeholder="License number"
            />
            <SelectField
              label="State"
              value={lawyerForm.state_id ? pricingLocations.find((s) => String(s.id) === lawyerForm.state_id)?.state_name : ''}
              placeholder="Select state"
              onPress={() => setShowPricingStatePicker(true)}
            />
            <View style={styles.row}>
              <Button
                title={editingLawyerId ? 'Update' : 'Add Lawyer'}
                onPress={handleSaveLawyer}
                loading={submitting}
                style={styles.flex1}
              />
              <Button
                title="Cancel"
                variant="outline"
                onPress={() => {
                  setShowAddLawyerModal(false);
                  resetLawyerForm();
                }}
                style={styles.flex1}
              />
            </View>
          </View>
        </View>
      )}

      {/* Review Application Dialog */}
      <ConfirmDialog
        visible={showReviewDialog}
        title={reviewAction === 'approve' ? 'Approve Application' : 'Reject Application'}
        message={reviewAction === 'approve' ? 'Add a review note (optional):' : 'Provide a reason for rejection:'}
        confirmText={reviewAction === 'approve' ? 'Approve' : 'Reject'}
        cancelText="Cancel"
        onConfirm={confirmReviewApplication}
        onCancel={() => {
          setShowReviewDialog(false);
          setSelectedApplicationId(null);
          setReviewAction(null);
          setReviewNote('');
        }}
        loading={submitting}
        variant={reviewAction === 'approve' ? 'primary' : 'danger'}
      />
      {showReviewDialog && (
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <AppText style={styles.cardTitle}>
              {reviewAction === 'approve' ? 'Approve Application' : 'Reject Application'}
            </AppText>
            <TextInput
              style={styles.textArea}
              value={reviewNote}
              onChangeText={setReviewNote}
              placeholder={reviewAction === 'approve' ? 'Review note (optional)...' : 'Reason for rejection...'}
              multiline
              numberOfLines={4}
            />
            <View style={styles.row}>
              <Button
                title={reviewAction === 'approve' ? 'Approve' : 'Reject'}
                variant={reviewAction === 'approve' ? 'primary' : 'danger'}
                onPress={confirmReviewApplication}
                loading={submitting}
                style={styles.flex1}
              />
              <Button
                title="Cancel"
                variant="outline"
                onPress={() => {
                  setShowReviewDialog(false);
                  setSelectedApplicationId(null);
                  setReviewAction(null);
                  setReviewNote('');
                }}
                style={styles.flex1}
              />
            </View>
          </View>
        </View>
      )}
    </>
  );

  // ===================== NEW: LAWYER ACTIVITY TAB =====================
  const renderLawyerActivity = () => {
    const timeRangeOptions = [
      { label: '24 Hours', value: '24hours' },
      { label: '7 Days', value: '7days' },
      { label: '30 Days', value: '30days' },
      { label: '90 Days', value: '90days' },
    ];

    return (
      <View>
        <View style={styles.card}>
          <AppText style={styles.cardTitle}>Lawyer Activity Stats</AppText>
          <AppText style={styles.filterLabel}>Time Range</AppText>
          <View style={styles.filtersRow}>
            {timeRangeOptions.map((opt) => (
              <FilterChip
                key={opt.value}
                label={opt.label}
                active={activityTimeRange === opt.value}
                onPress={() => {
                  setActivityTimeRange(opt.value);
                  loadLawyerActivitiesData(opt.value);
                }}
              />
            ))}
          </View>
        </View>

        {lawyerActivities.length === 0 ? (
          <EmptyState
            icon="pulse-outline"
            title="No activity data"
            message="Lawyer activity statistics will appear here."
          />
        ) : (
          lawyerActivities.map((activity, index) => (
            <View key={activity.id || index} style={styles.card}>
              <AppText style={styles.cardTitle}>{activity.lawyer_name || activity.full_name || 'Lawyer'}</AppText>
              {activity.email ? <AppText style={styles.meta}>Email: {activity.email}</AppText> : null}
              <View style={styles.activityStatRow}>
                {activity.properties_managed !== undefined && (
                  <View style={styles.activityStat}>
                    <AppText style={styles.analyticsValue}>{activity.properties_managed}</AppText>
                    <AppText minFontSize={12} style={styles.analyticsLabel}>Properties</AppText>
                  </View>
                )}
                {activity.clients_served !== undefined && (
                  <View style={styles.activityStat}>
                    <AppText style={styles.analyticsValue}>{activity.clients_served}</AppText>
                    <AppText minFontSize={12} style={styles.analyticsLabel}>Clients</AppText>
                  </View>
                )}
                {activity.documents_filed !== undefined && (
                  <View style={styles.activityStat}>
                    <AppText style={styles.analyticsValue}>{activity.documents_filed}</AppText>
                    <AppText minFontSize={12} style={styles.analyticsLabel}>Documents</AppText>
                  </View>
                )}
                {activity.disputes_handled !== undefined && (
                  <View style={styles.activityStat}>
                    <AppText style={styles.analyticsValue}>{activity.disputes_handled}</AppText>
                    <AppText minFontSize={12} style={styles.analyticsLabel}>Disputes</AppText>
                  </View>
                )}
                {activity.agreements_generated !== undefined && (
                  <View style={styles.activityStat}>
                    <AppText style={styles.analyticsValue}>{activity.agreements_generated}</AppText>
                    <AppText minFontSize={12} style={styles.analyticsLabel}>Agreements</AppText>
                  </View>
                )}
              </View>
              {activity.last_active_at ? (
                <AppText style={styles.meta}>
                  Last active: {new Date(activity.last_active_at).toLocaleString()}
                </AppText>
              ) : null}
              {activity.total_hours_logged ? (
                <AppText style={styles.meta}>Total hours logged: {activity.total_hours_logged}</AppText>
              ) : null}
            </View>
          ))
        )}
      </View>
    );
  };

  // ===================== NEW: ADMIN MANAGEMENT TAB =====================
  const handleImpersonateAdmin = async (adminId, adminName) => {
    Alert.alert(
      'Impersonate Admin',
      `You are about to impersonate ${adminName}. This will log you in as this admin. Continue?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Impersonate',
          onPress: async () => {
            try {
              setSubmitting(true);
              const response = await superAdminService.impersonateAdmin(adminId);
              if (!response?.success || !response?.data?.token || !response?.data?.user) {
                throw new Error(
                  response?.message ||
                  'The server did not return a complete impersonation session.'
                );
              }
              await beginImpersonation(response.data);
              Toast.show({ type: 'success', text1: `Now impersonating ${adminName}` });
            } catch (error) {
              Toast.show({
                type: 'error',
                text1: 'Failed',
                text2: getErrorMessage(error, 'Could not impersonate admin'),
              });
            } finally {
              setSubmitting(false);
            }
          },
        },
      ]
    );
  };

  const handleUpdateJurisdiction = async (adminId) => {
    if (!jurisdictionForm.state) {
      Toast.show({ type: 'error', text1: 'State is required' });
      return;
    }

    const targetAdmin =
      admins.find((admin) => String(admin.id) === String(adminId)) || { id: adminId };
    if (
      LGA_JURISDICTION_ROLES.has(String(targetAdmin.user_type || '').toLowerCase()) &&
      !jurisdictionForm.city.trim()
    ) {
      Toast.show({
        type: 'error',
        text1: 'Local government is required for this LGA role',
      });
      return;
    }

    const jurisdiction = {
      state: jurisdictionForm.state.trim(),
      city: jurisdictionForm.city.trim(),
    };

    openOperationPrompt({
      type: 'update_jurisdiction',
      target: targetAdmin,
      title: "Update admin jurisdiction",
      message: `${(targetAdmin.full_name || targetAdmin.email || "This admin") ?? "{value0}"} will be assigned to ${(jurisdiction.city ? `${jurisdiction.city}, ` : '') ?? "{value1}"}${jurisdiction.state ?? "{value2}"}.`,
      label: "Change reason",
      placeholder: "Explain why this jurisdiction is changing",
      confirmText: "Update jurisdiction",
      icon: 'location-outline',
      successMessage: 'Admin jurisdiction updated',
      reload: null,
      run: async (note) => {
        await superAdminService.updateAdminJurisdiction(
          targetAdmin.id,
          jurisdiction.state,
          jurisdiction.city || undefined,
          note
        );
        setEditingJurisdiction(null);
        setJurisdictionForm({ state: '', city: '' });
        await loadAdmins();
      },
    });
  };

  const toggleAdminExpand = (adminId) => {
    if (expandedAdminId === adminId) {
      setExpandedAdminId(null);
      setAdminStateUsers([]);
    } else {
      setExpandedAdminId(adminId);
      loadAdminStateUsers(adminId);
    }
  };

  const renderAdminManagement = () => (
    <>
      <View style={styles.card}>
        <AppText style={styles.cardTitle}>Admin Management</AppText>
        <AppText style={styles.meta}>
          Manage admin accounts, impersonate admins, and edit jurisdictions.
        </AppText>
      </View>

      {admins.length === 0 ? (
        <EmptyState
          icon="shield-checkmark-outline"
          title="No admins found"
          message="Admin accounts will appear here once they are created."
        />
      ) : (
        admins.map((admin) => (
          <View key={admin.id} style={styles.card}>
            <TouchableOpacity onPress={() => toggleAdminExpand(admin.id)}>
              <View style={styles.rowBetween}>
                <AppText style={styles.cardTitle}>{admin.full_name}</AppText>
                <AppText style={styles.meta}>{expandedAdminId === admin.id ? '▲' : '▼'}</AppText>
              </View>
            </TouchableOpacity>
            <AppText style={styles.meta}>Email: {admin.email}</AppText>
            {admin.assigned_state ? (
              <AppText style={styles.meta}>Jurisdiction: {admin.assigned_state}{admin.assigned_city ? ` - ${admin.assigned_city}` : ''}</AppText>
            ) : (
              <AppText style={styles.meta}>Jurisdiction: Not assigned</AppText>
            )}
            <AppText style={styles.meta}>
              Verified: {admin.credentials_verified_count ?? 0} users
            </AppText>
            {admin.last_verification_at ? (
              <AppText style={styles.meta}>
                Last activity: {new Date(admin.last_verification_at).toLocaleString()}
              </AppText>
            ) : null}

            <View style={styles.row}>
              <TouchableOpacity onPress={() => handleImpersonateAdmin(admin.id, admin.full_name)}>
                <AppText style={styles.linkText}>Impersonate</AppText>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setEditingJurisdiction(admin.id);
                  setJurisdictionForm({
                    state: admin.assigned_state || '',
                    city: admin.assigned_city || '',
                  });
                }}
              >
                <AppText style={styles.linkText}>Edit Jurisdiction</AppText>
              </TouchableOpacity>
            </View>

            {expandedAdminId === admin.id && (
              <View style={styles.expandedSection}>
                <AppText style={styles.filterLabel}>State Users</AppText>
                {loadingStateUsers ? (
                  <AppText style={styles.meta}>Loading...</AppText>
                ) : adminStateUsers.length === 0 ? (
                  <AppText style={styles.meta}>No users in this admin's jurisdiction.</AppText>
                ) : (
                  adminStateUsers.map((user) => (
                    <View key={user.id} style={styles.listRow}>
                      <AppText style={styles.listTitle}>{user.full_name || user.name}</AppText>
                      <AppText style={styles.meta}>{user.email}</AppText>
                      <AppText style={styles.meta}>Role: {user.user_type}</AppText>
                    </View>
                  ))
                )}
              </View>
            )}

            {editingJurisdiction === admin.id && (
              <View style={styles.inlineForm}>
                <Input
                  label="State"
                  value={jurisdictionForm.state}
                  onChangeText={(v) => setJurisdictionForm((prev) => ({ ...prev, state: v }))}
                  placeholder="Enter state name"
                />
                <Input
                  label={
                    LGA_JURISDICTION_ROLES.has(String(admin.user_type || '').toLowerCase())
                      ? 'Local government'
                      : 'City (optional)'
                  }
                  value={jurisdictionForm.city}
                  onChangeText={(v) => setJurisdictionForm((prev) => ({ ...prev, city: v }))}
                  placeholder="Enter city or LGA name"
                />
                <View style={styles.row}>
                  <Button
                    title="Save"
                    onPress={() => handleUpdateJurisdiction(admin.id)}
                    loading={submitting}
                    size="sm"
                  />
                  <Button
                    title="Cancel"
                    variant="outline"
                    onPress={() => {
                      setEditingJurisdiction(null);
                      setJurisdictionForm({ state: '', city: '' });
                    }}
                    size="sm"
                  />
                </View>
              </View>
            )}
          </View>
        ))
      )}
    </>
  );

  // ===================== NEW: PENDING ADMIN APPROVALS TAB =====================
  const renderPendingApprovals = () => (
    <>
      <View style={styles.card}>
        <AppText style={styles.cardTitle}>Pending Admin Approvals</AppText>
        <AppText style={styles.meta}>
          Review and approve/reject admin account requests.
        </AppText>
        <Button
          title="Refresh"
          onPress={() => runAction(() => loadPendingAdmins(), 'Pending admins refreshed', null)}
          loading={submitting}
          size="sm"
        />
      </View>

      {pendingAdmins.length === 0 ? (
        <EmptyState
          icon="checkmark-circle-outline"
          title="No pending approvals"
          message="All admin requests have been processed."
        />
      ) : (
        pendingAdmins.map((admin) => (
          <View key={admin.id} style={styles.card}>
            <AppText style={styles.cardTitle}>{admin.full_name || admin.name || 'Unknown'}</AppText>
            <AppText style={styles.meta}>Email: {admin.email}</AppText>
            {admin.phone ? <AppText style={styles.meta}>Phone: {admin.phone}</AppText> : null}
            {admin.state_name || admin.state ? (
              <AppText style={styles.meta}>State: {admin.state_name || admin.state}</AppText>
            ) : null}
            {admin.city ? <AppText style={styles.meta}>City: {admin.city}</AppText> : null}
            {admin.role_requested ? (
              <AppText style={styles.meta}>Role requested: {admin.role_requested}</AppText>
            ) : null}
            {admin.created_at ? (
              <AppText style={styles.meta}>
                Requested: {new Date(admin.created_at).toLocaleDateString()}
              </AppText>
            ) : null}
            {admin.reason ? (
              <AppText style={styles.meta}>Reason: {admin.reason}</AppText>
            ) : null}
            <StatusBadge status={admin.status || 'pending'} />

            <View style={styles.row}>
              <TouchableOpacity
                onPress={() =>
                  runAction(
                    async () => {
                      await superAdminService.approvePendingAdmin(admin.id);
                      await loadPendingAdmins();
                    },
                    'Admin approved',
                    null
                  )
                }
              >
                <AppText style={styles.linkText}>Approve</AppText>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() =>
                  openOperationPrompt({
                    type: 'reject_admin',
                    target: admin,
                    title: "Reject admin request",
                    message: `${(admin.full_name || admin.email || "This applicant") ?? "{value0}"} will be rejected and the pending account removed.`,
                    label: "Rejection reason",
                    placeholder: "Explain why this admin request is rejected",
                    confirmText: "Reject admin",
                    icon: 'close-circle-outline',
                    variant: 'danger',
                    successMessage: 'Admin rejected',
                    reload: null,
                    run: async (note) => {
                      await superAdminService.rejectPendingAdmin(admin.id, note);
                      await loadPendingAdmins();
                    },
                  })
                }
              >
                <AppText style={styles.warnText}>Reject</AppText>
              </TouchableOpacity>
            </View>
          </View>
        ))
      )}
    </>
  );

  const renderCurrentSection = () => {
    switch (section) {
      case 'overview': return renderOverview();
      case 'users': return renderUsers();
      case 'verifications': return renderVerifications();
      case 'moderation': return renderModeration();
      case 'lawyer_invites': return renderLawyerInvites();
      case 'analytics': return renderStructuredAnalytics();
      case 'platform_lawyers': return renderPlatformLawyers();
      case 'platform_agents': return renderPlatformAgents();
      case 'lawyer_activity': return renderLawyerActivity();
      case 'admin_management': return renderAdminManagement();
      case 'pending_approvals': return renderPendingApprovals();
      case 'property_requests': return renderPropertyRequests();
      case 'pricing': return renderPricing();
      case 'registration_access': return renderRegistrationAccess();
      case 'properties': return renderProperties();
      case 'reports': return renderReports();
      case 'broadcasts': return renderBroadcasts();
      case 'ad_spaces': return renderAdSpaces();
      case 'call_settings': return <CallSoundSettings admin />;
      case 'flags': return renderFlags();
      case 'sfa_permissions': return renderSfaPermissions();
      case 'fraud': return renderFraud();
      case 'logs': return renderLogs();
      default: return renderOverview();
    }
  };
  const renderedSection = renderCurrentSection();
  const selectedSection = sectionOptions.find((item) => item.value === section);

  return (
    <TourScrollProvider controller={tourScroll}>
    <ScrollView
      ref={tourScroll.scrollRef}
      style={styles.screen}
      contentContainerStyle={styles.content}
      onScroll={tourScroll.onScroll}
      scrollEventThrottle={16}
    >
      {section !== 'overview' ? <AdminAccountActions navigation={navigation} /> : null}
      {section !== 'overview' ? (
      <ActionRow
        title={selectedSection?.label || 'Choose workspace'}
        subtitle="Switch to approvals, analytics, staff identity or other tools"
        icon="apps-outline"
        badge="Workspace"
        tourTarget="super_workspace"
        onPress={() => setShowSectionPicker(true)}
      />
      ) : null}

      {section !== 'overview' ? (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Back to overview"
          activeOpacity={0.85}
          onPress={() => setSection('overview')}
          style={styles.backToOverview}
        >
          <Icon name="arrow-back" size={18} color={colors.blue} />
          <AppText style={styles.backToOverviewText}>Back to Overview</AppText>
        </TouchableOpacity>
      ) : null}

      <TourTarget
        id={({ users: 'super_users', property_requests: 'super_requests', pricing: 'super_pricing', pending_approvals: 'super_approvals', registration_access: 'super_access', verifications: 'super_trust', fraud: 'super_trust', analytics: 'super_analytics' })[section]}
        label={selectedSection?.label}
        disabled={
          loading || !['verifications', 'fraud', 'analytics', 'users', 'property_requests', 'pricing', 'pending_approvals', 'registration_access'].includes(section)
        }
      >
        {section !== 'overview' ? (
          <View style={styles.tourSectionAnchor}>
            <Icon name="sparkles-outline" size={18} color={colors.gold} />
            <AppText accessibilityRole="header" style={styles.tourSectionAnchorText}>
              {selectedSection?.label || 'Selected workspace'}
            </AppText>
          </View>
        ) : null}
      </TourTarget>
      <View>
        {loading ? <AppText accessibilityRole="progressbar" accessibilityLiveRegion="polite" style={styles.meta}>Loading workspace…</AppText> : renderedSection}
      </View>

      <OperationNoteModal
        visible={Boolean(operationPrompt)}
        title={operationPrompt?.title || 'Confirm action'}
        message={operationPrompt?.message}
        label={operationPrompt?.label || 'Reason'}
        placeholder={operationPrompt?.placeholder}
        confirmText={operationPrompt?.confirmText || 'Confirm action'}
        icon={operationPrompt?.icon || 'document-text-outline'}
        variant={operationPrompt?.variant || 'primary'}
        loading={submitting}
        onCancel={() => setOperationPrompt(null)}
        onConfirm={submitOperationNote}
      />

      <OptionPickerModal
        visible={showSectionPicker}
        title="Choose workspace"
        options={sectionOptions}
        selectedValue={section}
        searchable
        searchPlaceholder="Search workspaces"
        getOptionLabel={(item) => item?.label || String(item?.value ?? '')}
        onClose={() => setShowSectionPicker(false)}
        onSelect={(item) => {
          if (item?.__header) return;
          openWorkspace(item);
          setShowSectionPicker(false);
        }}
      />

      <OptionPickerModal
        visible={showPricingStatePicker}
        title="Select State"
        options={pricingLocations}
        selectedValue={pricingForm.state_id}
        searchable
        searchPlaceholder="Search states"
        getOptionLabel={(item) => item.state_name}
        getOptionValue={(item) => item.id}
        onClose={() => setShowPricingStatePicker(false)}
        onSelect={(item) =>
          setPricingForm((prev) => ({
            ...prev,
            state_id: String(item.id),
            lga_name: '',
          }))
        }
      />

      <OptionPickerModal
        visible={showPricingLgaPicker}
        title="Select Local Government Area"
        options={availablePricingLgas}
        selectedValue={pricingForm.lga_name}
        searchable
        searchPlaceholder="Search LGAs"
        getOptionLabel={(item) => String(item)}
        getOptionValue={(item) => String(item)}
        onClose={() => setShowPricingLgaPicker(false)}
        onSelect={(item) =>
          setPricingForm((prev) => ({
            ...prev,
            lga_name: String(item),
          }))
        }
      />
    </ScrollView>
    </TourScrollProvider>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, paddingBottom: 24 },
  dashboardButton: {
    borderRadius: 12,
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  dashboardButtonText: {
    fontSize: typeScale.sm,
    lineHeight: 20,
  },
  title: { fontFamily: typography.semibold, fontSize: typeScale.xxl, lineHeight: 36, color: colors.ink, marginBottom: 12 },
  tabRow: { marginBottom: 12 },
  tabBtn: {
    marginRight: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  tabBtnActive: { backgroundColor: '#0284c7', borderColor: '#0284c7' },
  tabText: { color: '#1d4ed8', fontWeight: '700', textTransform: 'capitalize' },
  tabTextActive: { color: '#ffffff' },
  card: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  cardTitle: { fontSize: typeScale.base, lineHeight: 24, fontWeight: '700', color: '#0f172a', marginBottom: 4 },
  sectionTitle: { fontFamily: typography.semibold, fontSize: 17, lineHeight: 25, color: colors.ink, marginBottom: 8 },
  meta: { marginTop: 4, color: '#475569' },
  tourSectionAnchor: {
    alignItems: 'center',
    backgroundColor: colors.navy,
    borderColor: colors.gold,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    marginTop: 4,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  tourSectionAnchorText: {
    color: colors.white,
    fontFamily: typography.semibold,
    fontSize: typeScale.sm,
    lineHeight: 20,
    marginLeft: 9,
  },
  row: { flexDirection: 'row', gap: 16, marginTop: 10, flexWrap: 'wrap' },
  linkText: { color: '#0284c7', fontWeight: '700', marginTop: 8 },
  warnText: { color: '#dc2626', fontWeight: '700', marginTop: 8 },
  photoModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(7, 26, 61, 0.6)',
    justifyContent: 'center',
    padding: 20,
  },
  photoModalCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 14,
    maxHeight: '85%',
  },
  photoModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  photoModalTitle: {
    color: colors.ink,
    fontFamily: typography.bold,
    fontSize: typeScale.base,
    lineHeight: 24,
    flex: 1,
    marginRight: 10,
  },
  photoModalImage: {
    width: '100%',
    height: 420,
    borderRadius: 10,
    backgroundColor: colors.surface,
  },
  photoModalMessage: { alignItems: 'center', padding: 18 },
  photoErrorText: { color: colors.danger, fontFamily: typography.medium, fontSize: typeScale.sm, lineHeight: 20, textAlign: 'center' },
  photoRetryButton: {
    alignItems: 'center',
    backgroundColor: colors.blue,
    borderRadius: radius.md,
    justifyContent: 'center',
    marginTop: 12,
    minHeight: 44,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  photoRetryText: { color: colors.white, fontFamily: typography.semibold, fontSize: typeScale.sm, lineHeight: 20 },
  filterLabel: {
    marginBottom: 8,
    color: '#334155',
    fontWeight: '700',
  },
  filtersRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  filterChip: {
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 999,
    paddingHorizontal: 10,
    minHeight: 44,
    justifyContent: 'center',
    backgroundColor: '#ffffff',
  },
  filterChipActive: {
    backgroundColor: '#eff6ff',
    borderColor: '#38bdf8',
  },
  filterChipText: {
    color: '#475569',
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  filterChipTextActive: {
    color: '#0369a1',
  },
  listRow: {
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingTop: 10,
    marginTop: 10,
  },
  listTitle: {
    fontWeight: '700',
    color: '#0f172a',
  },
  targetGrid: {
    gap: 10,
    marginTop: 10,
  },
  targetCard: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    padding: 10,
    backgroundColor: '#f8fafc',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  marginTop: {
    marginTop: 10,
  },
  // ===================== NEW STYLES =====================
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 10,
  },
  summaryCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    flex: 1,
    minWidth: '47%',
    padding: 12,
  },
  summaryCardTop: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  summaryBadge: {
    position: 'absolute',
    top: -6,
    right: -8,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#dc2626',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  summaryBadgeText: {
    color: '#ffffff',
    fontFamily: typography.bold,
    fontSize: 11,
  },
  brandPanel: { backgroundColor: colors.accountNavy || colors.navy, borderRadius: radius.lg, padding: 14, marginBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  brandLine: { color: colors.white, fontFamily: typography.bold, fontSize: 17, lineHeight: 22 },
  // Amana keeps its ORIGINAL burgundy colour and script font — never yellow.
  brandAmana: { color: '#a12a40', fontFamily: 'AmanaScript', fontSize: 20, letterSpacing: 0.5 },
  brandEyebrow: { color: colors.gold, fontFamily: typography.bold, fontSize: 12, lineHeight: 18, letterSpacing: 0.8 },
  brandTitle: { color: colors.white, fontFamily: typography.semibold, fontSize: 20, lineHeight: 26, marginTop: 2 },
  headerBell: {
    alignItems: 'center',
    backgroundColor: colors.navySoft,
    borderRadius: 19,
    height: 38,
    justifyContent: 'center',
    width: 38,
  },
  headerBellBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#dc2626',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  headerBellBadgeText: {
    color: '#ffffff',
    fontFamily: typography.bold,
    fontSize: 11,
  },
  summaryCardLabel: {
    color: '#64748b',
    flex: 1,
    fontFamily: typography.medium,
    fontSize: 12,
    lineHeight: 17,
    marginRight: 6,
  },
  summaryCardValue: {
    color: '#0f172a',
    fontFamily: typography.bold,
    fontSize: 19,
    lineHeight: 28,
    marginTop: 4,
  },
  summaryCardHint: {
    color: colors.blue,
    fontFamily: typography.semibold,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 3,
  },
  headerLeftActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  headerExplore: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBack: {
    paddingHorizontal: 4,
    paddingVertical: 6,
  },
  backToOverview: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexDirection: 'row',
    gap: 7,
    marginBottom: 10,
    minHeight: 44,
    paddingHorizontal: 10,
  },
  backToOverviewText: {
    color: colors.blue,
    fontFamily: typography.semibold,
    fontSize: typeScale.sm,
    lineHeight: 20,
  },
  workspaceGroup: {
    marginBottom: 14,
  },  workspaceGroupHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 7,
    marginBottom: 8,
  },
  workspaceGroupTitle: {
    color: '#0f172a',
    fontFamily: typography.bold,
    fontSize: typeScale.sm,
    lineHeight: 20,
  },
  workspaceGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  workspaceCard: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#e2e8f0',
    borderRadius: 12,
    borderWidth: 1,
    gap: 6,
    justifyContent: 'center',
    minHeight: 78,
    paddingHorizontal: 8,
    paddingVertical: 12,
    width: '31.5%',
  },
  workspaceCardLabel: {
    color: '#334155',
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
    textAlign: 'center',
  },
  analyticsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 10,
  },
  analyticsCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 12,
    minWidth: '47%',
    flex: 1,
    alignItems: 'center',
  },
  analyticsCardWide: {
    alignItems: 'stretch',
    flexBasis: '100%',
    minWidth: '100%',
  },
  breakdownRow: {
    alignItems: 'center',
    borderTopColor: '#eef2f7',
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  breakdownLabel: {
    color: '#334155',
    flex: 1,
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginRight: 10,
    textTransform: 'capitalize',
  },
  breakdownValue: {
    color: '#0f172a',
    fontFamily: typography.bold,
    fontSize: typeScale.sm,
    lineHeight: 20,
  },
  analyticsValue: {
    fontSize: 19,
    lineHeight: 28,
    fontFamily: typography.bold,
    color: '#0f172a',
  },
  analyticsLabel: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
    color: '#64748b',
    marginTop: 4,
    textTransform: 'capitalize',
    textAlign: 'center',
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  smallBtn: {
    alignItems: 'center',
    backgroundColor: '#0284c7',
    borderRadius: 10,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  smallBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: typeScale.sm,
    lineHeight: 20,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderWidth: 2,
    borderColor: '#cbd5e1',
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  checkboxActive: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7',
  },
  checkmark: {
    color: '#ffffff',
    fontFamily: typography.bold,
    fontSize: typeScale.sm,
    lineHeight: 20,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bulkActions: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  statusOptions: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  activityStatRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  activityStat: {
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    padding: 8,
    alignItems: 'center',
    minWidth: 60,
  },
  expandedSection: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  inlineForm: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    gap: 8,
  },
  adPreview: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    marginTop: 10,
    padding: 12,
  },
  liveDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#22c55e',
    marginLeft: 10,
  },
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    zIndex: 1000,
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    width: '100%',
    maxWidth: 400,
    maxHeight: '80%',
  },
  textArea: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    padding: 12,
    fontSize: typeScale.sm,
    lineHeight: 20,
    color: '#0f172a',
    backgroundColor: '#ffffff',
    textAlignVertical: 'top',
    minHeight: 80,
    marginBottom: 12,
  },
  flex1: {
    flex: 1,
  },
});

export default SuperAdminDashboardScreen;
