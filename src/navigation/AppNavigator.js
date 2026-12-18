import TransportWorkspaceScreen from '../screens/service-admin/TransportWorkspaceScreen';
import PropertyProtectionScreen from '../screens/shared/PropertyProtectionScreen';
import WhatsAppSupportScreen from '../screens/shared/WhatsAppSupportScreen';
import AdminConductScreen from '../screens/shared/AdminConductScreen';
import SupportLanguageScreen from '../screens/shared/SupportLanguageScreen';
import { translateUi as ui } from '../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../i18n/useInterfaceLanguage';
import useUnreadActivity from '../hooks/useUnreadActivity';
import React, { useContext, useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, Linking, Platform, TouchableOpacity, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import AppText from '../components/common/AppText';
import { NavigationContainer } from '@react-navigation/native';
import { navigationRef } from './navigationRef';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import Toast from 'react-native-toast-message';
import { AuthContext } from '../context/AuthContext';
import { colors, typography, typeScale } from '../theme';
import {
  getPendingPayment,
  isLikelyPaymentReturnUrl,
  recoverPayment,
} from '../services/paymentRecoveryService';

import WelcomeScreen from '../screens/auth/WelcomeScreen';
import VerifyStaffScreen from '../screens/shared/VerifyStaffScreen';
import StaffIdentityManagementScreen, { StaffIdentityEntryScreen } from '../screens/admin/StaffIdentityManagementScreen';
import AssistedRegistrationScreen from '../screens/admin/AssistedRegistrationScreen';
import RegistrationPaymentScreen from '../screens/auth/RegistrationPaymentScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';
import ForgotPasswordScreen from '../screens/auth/ForgotPasswordScreen';
import ResetPasswordScreen from '../screens/auth/ResetPasswordScreen';
import VerifyEmailScreen from '../screens/auth/VerifyEmailScreen';
import VerifyPhoneScreen from '../screens/auth/VerifyPhoneScreen';
import AcceptLawyerInviteScreen from '../screens/auth/AcceptLawyerInviteScreen';
import AcceptAgentInviteScreen from '../screens/auth/AcceptAgentInviteScreen';

import HomeScreen from '../screens/home/HomeScreen';
import PropertyListScreen from '../screens/home/PropertyListScreen';
import PropertyDetailScreen from '../screens/home/PropertyDetailScreen';
import PropertyAlertRequestScreen from '../screens/home/PropertyAlertRequestScreen';
import LocationInfoScreen from '../screens/home/LocationInfoScreen';

import DashboardScreen from '../screens/dashboard/DashboardScreen';
import ProfileScreen from '../screens/dashboard/ProfileScreen';
import SavedPropertiesScreen from '../screens/dashboard/SavedPropertiesScreen';
import MyPropertiesScreen from '../screens/dashboard/MyPropertiesScreen';
import AddPropertyScreen from '../screens/dashboard/AddPropertyScreen';
import SubscribeScreen from '../screens/dashboard/SubscribeScreen';
import NotificationsScreen from '../screens/dashboard/NotificationsScreen';
import PaymentHistoryScreen from '../screens/dashboard/PaymentHistoryScreen';

import ApplicationsScreen from '../screens/applications/ApplicationsScreen';
import ApplicationDetailScreen from '../screens/applications/ApplicationDetailScreen';
import TenancyAgreementsScreen from '../screens/tenancy/TenancyAgreementsScreen';
import TenancyAgreementDetailScreen from '../screens/tenancy/TenancyAgreementDetailScreen';
import RequestRentHelpScreen from '../screens/shared/RequestRentHelpScreen';
import PayRentOnBehalfScreen from '../screens/shared/PayRentOnBehalfScreen';
import MessagesScreen from '../screens/messages/MessagesScreen';

import LawyerDashboardScreen from '../screens/lawyer/LawyerDashboardScreen';
import DisputeDetailsScreen from '../screens/lawyer/DisputeDetailsScreen';
import LawyersDirectoryScreen from '../screens/legal/LawyersDirectoryScreen';
import InternalLawyerDirectoryScreen from '../screens/legal/InternalLawyerDirectoryScreen';
import LegalSupportScreen from '../screens/legal/LegalSupportScreen';

import VerifyCaseScreen from '../screens/shared/VerifyCaseScreen';
import NativeToolsScreen from '../screens/shared/NativeToolsScreen';
import ServiceTrackingCentreScreen from '../screens/services/ServiceTrackingCentreScreen';
import FumigationLiveTrackingScreen from '../screens/services/FumigationLiveTrackingScreen';
import TransportationLiveTrackingScreen from '../screens/services/TransportationLiveTrackingScreen';

import AdminDashboardScreen from '../screens/admin/AdminDashboardScreen';
import AdminPropertyRequestsScreen from '../screens/admin/AdminPropertyRequestsScreen';
import AdminUsersScreen from '../screens/admin/AdminUsersScreen';
import AdminPropertiesScreen from '../screens/admin/AdminPropertiesScreen';
import AdminApplicationsScreen from '../screens/admin/AdminApplicationsScreen';
import AdminVerificationsScreen from '../screens/admin/AdminVerificationsScreen';
import AdminComplianceScreen from '../screens/admin/AdminComplianceScreen';
import AdminAppealsScreen from '../screens/admin/AdminAppealsScreen';
import AdminMonitorScreen from '../screens/admin/AdminMonitorScreen';
import AdminAgentAssignmentsScreen from '../screens/admin/AdminAgentAssignmentsScreen';

import AgentDashboardScreen from '../screens/agent/AgentDashboardScreen';
import AgentEarningsScreen from '../screens/agent/AgentEarningsScreen';
import AgentWithdrawalsScreen from '../screens/agent/AgentWithdrawalsScreen';

// ========== Rent Savings (Tenant) ==========
import RentSavingsDashboardScreen from '../screens/rent-savings/RentSavingsDashboardScreen';
import SavingsGoalCreateScreen from '../screens/rent-savings/SavingsGoalCreateScreen';
import SavingsGoalListScreen from '../screens/rent-savings/SavingsGoalListScreen';
import SavingsGoalDetailScreen from '../screens/rent-savings/SavingsGoalDetailScreen';
import RentCalculatorScreen from '../screens/rent-savings/RentCalculatorScreen';

// ========== Financial Admin ==========
import FinancialAdminDashboardScreen from '../screens/financial-admin/FinancialAdminDashboardScreen';
import FinancialRevenueReportScreen from '../screens/financial-admin/FinancialRevenueReportScreen';
import FinancialTransactionsScreen from '../screens/financial-admin/FinancialTransactionsScreen';
import FinancialWithdrawalsScreen from '../screens/financial-admin/FinancialWithdrawalsScreen';
import FinancialCommissionsScreen from '../screens/financial-admin/FinancialCommissionsScreen';
import FinancialControlsScreen from '../screens/financial-admin/FinancialControlsScreen';
import LgaFinancialAdminDashboardScreen from '../screens/financial-admin/LgaFinancialAdminDashboardScreen';
import ZonalFinancialAdminDashboardScreen from '../screens/financial-admin/ZonalFinancialAdminDashboardScreen';

// ========== State Admin ==========
import StateAdminDashboardScreen from '../screens/state-admin/StateAdminDashboardScreen';
import StateAdminMigrationsScreen from '../screens/state-admin/StateAdminMigrationsScreen';

// ========== Service Operations Admin ==========
import ServiceBookingsScreen from '../screens/service-admin/ServiceBookingsScreen';
import ServiceOperationsDashboardScreen from '../screens/service-admin/ServiceOperationsDashboardScreen';
import SupportTicketsScreen from '../screens/service-admin/SupportTicketsScreen';
import SupportTicketDetailScreen from '../screens/service-admin/SupportTicketDetailScreen';
import FumigationComplianceScreen from '../screens/service-admin/FumigationComplianceScreen';

// ========== Admin (additional screens) ==========
import AdminPropertyDetailScreen from '../screens/admin/AdminPropertyDetailScreen';
import AdminUserDetailScreen from '../screens/admin/AdminUserDetailScreen';
import AdminLawyerInvitesScreen from '../screens/admin/AdminLawyerInvitesScreen';

// ========== Transportation ==========
import TransportationBookingScreen from '../screens/transportation/TransportationBookingScreen';
import TransportationBookingDetailScreen from '../screens/transportation/TransportationBookingDetailScreen';
import TransportationPaymentScreen from '../screens/transportation/TransportationPaymentScreen';
import TransportationBookingsScreen from '../screens/transportation/TransportationBookingsScreen';

// ========== Fumigation / Cleaning ==========
import FumigationCleaningBookingScreen from '../screens/fumigation/FumigationCleaningBookingScreen';
import FumigationCleaningBookingDetailScreen from '../screens/fumigation/FumigationCleaningBookingDetailScreen';
import FumigationCleaningPaymentScreen from '../screens/fumigation/FumigationCleaningPaymentScreen';
import FumigationCleaningBookingsScreen from '../screens/fumigation/FumigationCleaningBookingsScreen';

// ========== Verification Status ==========
import VerificationStatusScreen from '../screens/shared/VerificationStatusScreen';
import CareersScreen from '../screens/shared/CareersScreen';
import InterviewScreen from '../screens/shared/InterviewScreen';
import RecruitmentApplicationScreen from '../screens/shared/RecruitmentApplicationScreen';
import RecruitmentAdminScreen from '../screens/shared/RecruitmentAdminScreen';
import PublicInfoScreen from '../screens/shared/PublicInfoScreen';
import SettingsScreen from '../screens/settings/SettingsScreen';
import TourTarget from '../components/tour/TourTarget';
import {
  DashboardSearchBar,
  DashboardSearchProvider,
} from '../components/dashboard/DashboardSearch';

import PlatformRatingsScreen from '../screens/shared/PlatformRatingsScreen';
import ContactWidgetScreen from '../screens/shared/ContactWidgetScreen';
import WhatsAppBotScreen from '../screens/shared/WhatsAppBotScreen';
import DesktopOnlyScreen from '../screens/shared/DesktopOnlyScreen';
import MyDisputesScreen from '../screens/shared/MyDisputesScreen';
import MyAppealsScreen from '../screens/shared/MyAppealsScreen';
import AppealCreateScreen from '../screens/shared/AppealCreateScreen';
import StateMigrationScreen from '../screens/shared/StateMigrationScreen';
import RefundRequestsScreen from '../screens/shared/RefundRequestsScreen';
import RefundRequestScreen from '../screens/shared/RefundRequestScreen';
import SurveyScreen from '../screens/shared/SurveyScreen';
import ModerationHubScreen from '../screens/shared/ModerationHubScreen';
import StateAdminFinanceScreen from '../screens/shared/StateAdminFinanceScreen';
import FinanceStateAdminScreen from '../screens/shared/FinanceStateAdminScreen';
import RentSavingsAdminScreen from '../screens/shared/RentSavingsAdminScreen';
import RentSavingsSetupFeesScreen from '../screens/shared/RentSavingsSetupFeesScreen';
import RentCalculatorFeesAdminScreen from '../screens/shared/RentCalculatorFeesAdminScreen';
import TourAnalyticsScreen from '../screens/shared/TourAnalyticsScreen';
import AgentCommissionAdminScreen from '../screens/shared/AgentCommissionAdminScreen';
import AdminAccountsScreen from '../screens/shared/AdminAccountsScreen';
import SurveyAnalyticsScreen from '../screens/shared/SurveyAnalyticsScreen';
import MarketingScreen from '../screens/shared/MarketingScreen';
import DiasporaDeskScreen from '../screens/shared/DiasporaDeskScreen';
import SeoToolsScreen from '../screens/shared/SeoToolsScreen';
import PrivacyDataScreen from '../screens/shared/PrivacyDataScreen';
import DevicesAndSessionsScreen from '../screens/shared/DevicesAndSessionsScreen';
import MarketingAgentScreen from '../screens/shared/MarketingAgentScreen';
import ZonalAdminScreen from '../screens/shared/ZonalAdminScreen';
import ZonalListScreen from '../screens/shared/ZonalListScreen';
import PublicSurveyScreen from '../screens/shared/PublicSurveyScreen';
import ContentModerationHub from '../screens/shared/ContentModerationHub';
import VoiceMonitorScreen from '../screens/shared/VoiceMonitorScreen';
import CourtBundleScreen from '../screens/shared/CourtBundleScreen';
import MarketingBuilderScreen from '../screens/shared/MarketingBuilderScreen';
import WhatsappMarketingScreen from '../screens/shared/WhatsappMarketingScreen';
import EmailTemplateEditorScreen from '../screens/shared/EmailTemplateEditorScreen';
import MyDamageReportsScreen from '../screens/shared/MyDamageReportsScreen';
import SubscribedPropertiesScreen from '../screens/shared/SubscribedPropertiesScreen';
import SupportScreen from '../screens/shared/SupportScreen';
import AboutUsScreen from '../screens/shared/AboutUsScreen';
import FumigationCleaningCatalogScreen from '../screens/fumigation/FumigationCleaningCatalogScreen';
import AdminInspectionsScreen from '../screens/admin/AdminInspectionsScreen';
import AdminEvidenceVerificationsScreen from '../screens/admin/AdminEvidenceVerificationsScreen';
import AdminLedgerScreen from '../screens/admin/AdminLedgerScreen';
import AdminTransportationDashboardScreen from '../screens/admin/AdminTransportationDashboardScreen';
import AdminTransportationStateDashboardScreen from '../screens/admin/AdminTransportationStateDashboardScreen';
import AdminFumigationDashboardScreen from '../screens/admin/AdminFumigationDashboardScreen';
import AdminFumigationStateDashboardScreen from '../screens/admin/AdminFumigationStateDashboardScreen';
import AdminPoolScreen from '../screens/service-admin/AdminPoolScreen';
import ActivityFeedScreen from '../screens/service-admin/ActivityFeedScreen';
import SuperAdminDashboardScreen from '../screens/admin/SuperAdminDashboardScreen';
import SecurityDevicesScreen from '../screens/admin/SecurityDevicesScreen';
import SuperAdminSeoDashboardScreen from '../screens/admin/SuperAdminSeoDashboardScreen';
import SuperAdminSupportGovernanceScreen from '../screens/admin/SuperAdminSupportGovernanceScreen';
import SuperAdminTransportationDashboardScreen from '../screens/admin/SuperAdminTransportationDashboardScreen';
import SuperAdminFumigationDashboardScreen from '../screens/admin/SuperAdminFumigationDashboardScreen';
import SuperFinancialAdminDashboardScreen from '../screens/admin/SuperFinancialAdminDashboardScreen';
import StateLawyerDashboardScreen from '../screens/lawyer/StateLawyerDashboardScreen';
import ZonalLawyerDashboardScreen from '../screens/lawyer/ZonalLawyerDashboardScreen';
import SuperLawyerDashboardScreen from '../screens/lawyer/SuperLawyerDashboardScreen';
const Stack = (Platform.OS === 'web' ? createStackNavigator : createNativeStackNavigator)();
const Tab = createBottomTabNavigator();

// Scoped dashboard search for main/role dashboards that do not render
// DashboardKit's DashboardScreen (which brings its own provider + bar).
// Cards on the wrapped screen register with this provider; the bar only
// ever searches this dashboard. If the screen does bring its own inner
// provider, cards register there instead and this outer bar stays hidden
// (fewer than two registered items), so there is never a duplicate bar.
const withDashboardSearch = (Screen, { safeTop = false } = {}) => {
  const WrappedDashboardScreen = (props) => (
    <DashboardSearchProvider>
      <DashboardSearchBar inset safeTop={safeTop} />
      <Screen {...props} />
    </DashboardSearchProvider>
  );
  return WrappedDashboardScreen;
};

const DashboardTabScreen = withDashboardSearch(DashboardScreen, { safeTop: true });
const AgentDashboardSearchScreen = withDashboardSearch(AgentDashboardScreen);
const LawyerDashboardSearchScreen = withDashboardSearch(LawyerDashboardScreen);
const StateLawyerDashboardSearchScreen = withDashboardSearch(StateLawyerDashboardScreen);
const ZonalLawyerDashboardSearchScreen = withDashboardSearch(ZonalLawyerDashboardScreen);
const SuperLawyerDashboardSearchScreen = withDashboardSearch(SuperLawyerDashboardScreen);
const AdminDashboardSearchScreen = withDashboardSearch(AdminDashboardScreen);
const SuperAdminDashboardSearchScreen = withDashboardSearch(SuperAdminDashboardScreen);
const SuperAdminTransportationDashboardSearchScreen = withDashboardSearch(SuperAdminTransportationDashboardScreen);
const SuperAdminFumigationDashboardSearchScreen = withDashboardSearch(SuperAdminFumigationDashboardScreen);
const FinancialAdminDashboardSearchScreen = withDashboardSearch(FinancialAdminDashboardScreen);
const LgaFinancialAdminDashboardSearchScreen = withDashboardSearch(LgaFinancialAdminDashboardScreen);
const ZonalFinancialAdminDashboardSearchScreen = withDashboardSearch(ZonalFinancialAdminDashboardScreen);
const SuperFinancialAdminDashboardSearchScreen = withDashboardSearch(SuperFinancialAdminDashboardScreen);
const StateAdminDashboardSearchScreen = withDashboardSearch(StateAdminDashboardScreen);
const ServiceOperationsDashboardSearchScreen = withDashboardSearch(ServiceOperationsDashboardScreen);
const RecruitmentAdminSearchScreen = withDashboardSearch(RecruitmentAdminScreen);
const MarketingAgentDashboardSearchScreen = withDashboardSearch(MarketingAgentScreen);
const ZonalDashboardSearchScreen = withDashboardSearch(ZonalAdminScreen);

const screenOptions = {
  headerTitleAlign: 'center',
  headerShadowVisible: false,
  headerStyle: {
    backgroundColor: colors.white,
  },
  headerTintColor: colors.navy,
  headerTitleStyle: {
    fontFamily: typography.semibold,
    fontSize: typeScale.md,
    lineHeight: 26,
  },
  contentStyle: {
    backgroundColor: colors.surface,
  },
};

const linkingConfig = {
  prefixes: ['rentalhub://', 'https://rentalhub.com.ng', 'https://www.rentalhub.com.ng'],
  config: {
    screens: {
      Welcome: 'welcome',
      VerifyStaff: 'verify-staff',
      VerifyStaffDetail: 'verify-staff/:staffId',
      MyStaffIdentity: 'my-staff-identity',
      StaffIdentityManagement: 'staff-identity-management',
      Home: '',
      Login: 'login',
      Register: {
        path: 'register',
        parse: {
          referral: String,
          referral_code: String,
        },
      },
      ForgotPassword: 'forgot-password',
      Profile: 'profile',
      DevicesAndSessions: 'profile/devices',
      PropertyList: 'properties',
      PropertyDetail: 'properties/:id',
      PropertyAlertRequest: 'property-request',
      AcceptLawyerInvite: 'lawyer/accept-invite',
      AcceptAgentInvite: 'agent/accept-invite',
      RequestRentHelp: 'rent-help',
      PayRentOnBehalf: 'pay-for-rent/:token',
      NativeTools: 'tools',
      Applications: 'applications',
      SavedProperties: 'saved-properties',
      Subscribe: 'subscribe',
      PaymentHistory: 'payment-history',
      Messages: 'messages',
      MyProperties: 'my-properties',
      AddProperty: 'add-property',
      AgentDashboard: 'agent/dashboard',
      AgentEarnings: 'agent/earnings',
      AgentWithdrawals: 'agent/withdrawals',
      LawyerDashboard: 'lawyer',
      StateLawyerDashboard: 'lawyer/state',
      SuperLawyerDashboard: 'lawyer/super',
      AdminDashboard: 'admin',
      AdminUsers: 'admin/users',
      AdminProperties: 'admin/properties',
      AdminApplications: 'admin/applications',
      AdminVerifications: 'admin/verifications',
      AdminCompliance: 'admin/compliance',
      AdminAppeals: 'admin/appeals',
      AdminMonitor: 'admin/monitor',
      AdminInspections: 'admin/inspections',
      AdminEvidenceVerifications: 'admin/evidence-verifications',
      AdminLedger: 'admin/ledger',
      AdminAgentAssignments: 'admin/agents',
      AdminTransportationDashboard: 'admin/transportation',
      AdminFumigationDashboard: 'admin/fumigation-cleaning',
      AdminTransportationStateDashboard: 'admin/transportation/state',
      AdminFumigationStateDashboard: 'admin/fumigation-cleaning/state',
      SuperAdminDashboard: 'super-admin',
      SuperAdminSeo: 'admin/seo',
      SuperAdminSeoNested: 'super-admin/seo',
      SuperAdminSupportGovernance: 'super-admin/support-governance',
      SecurityDevices: 'super-admin/security-devices',
      SuperAdminTransportationDashboard: 'super-admin/transportation',
      SuperAdminFumigationDashboard: 'super-admin/fumigation-cleaning',
      RentSavingsDashboard: 'rent-savings',
      SavingsGoalCreate: 'rent-savings/goals/create',
      SavingsGoalList: 'rent-savings/goals',
      SavingsGoalDetail: 'rent-savings/goals/:goalId',
      RentCalculator: 'rent-calculator',
      PublicSurvey: 'survey',
      FinancialAdminDashboard: 'admin/financial-dashboard',
      SuperFinancialAdminDashboard: 'admin/super-financial-dashboard',
      FinancialRevenueReport: 'admin/financial/revenue',
      FinancialTransactions: 'admin/financial/transactions',
      FinancialWithdrawals: 'admin/withdrawals',
      FinancialCommissions: 'admin/financial/commissions',
      FinancialControls: 'admin/financial/controls',
      StateAdminDashboard: 'admin/state-dashboard',
      StateAdminMigrations: 'admin/state/migrations',
      AdminPropertyDetail: 'admin/properties/:id',
      AdminUserDetail: 'admin/users/:id',
      AdminApplicationDetail: 'admin/applications/:id',
      AdminLawyerInvites: 'admin/lawyer-invites',
      TransportationBooking: 'transportation/book',
      TransportationBookings: 'transportation/bookings',
      TransportationBookingDetail: 'transportation/bookings/:bookingId',
      TransportationPayment: 'transportation/payment/:bookingId',
      FumigationCleaningBooking: 'fumigation-cleaning/booking',
      FumigationCleaningBookings: 'fumigation-cleaning/bookings',
      FumigationCleaningBookingDetail: 'fumigation-cleaning/bookings/:bookingId',
      FumigationCleaningPayment: 'fumigation-cleaning/payment/:bookingId',
      Support: 'support',
      MyDisputes: 'my-disputes',
      PropertyProtection: 'property-protection',
      MyDamageReports: 'my-damage-reports',
      SubscribedProperties: 'subscribed-properties',
      VerificationStatus: 'verification-status',
      FumigationCleaningCatalog: 'fumigation-cleaning/catalog',
      Careers: 'careers',
      RecruitmentAdmin: 'admin/recruitment',
      ResetPassword: 'reset-password/:token',
      VerifyEmail: 'verify-email',
      VerifyEmailToken: 'verify-email/:token',
      VerifyEmailAuthToken: 'auth/verify-email/:token',
      VerifyPhone: 'verify-phone',
      VerifyCaseAlias: 'verify',
      DisputeDetails: 'dispute/:disputeId',
      Faq: 'faq',
      HowItWorks: 'how-it-works',
      Pricing: 'pricing',
      LandlordGuide: 'landlord-guide',
      Privacy: 'privacy',
      Terms: 'terms',
      NigeriaPage: 'nigeria',
      AboutUs: 'about',
      LocationInfo: {
        path: 'nigeria/:stateSlug',
        parse: {
          stateSlug: String,
          citySlug: String,
          areaSlug: String,
        },
      },
      LocationInfoLga: {
        path: 'nigeria/:stateSlug/:lgaSlug',
        parse: {
          stateSlug: String,
          lgaSlug: String,
        },
      },
      AreaInfo: {
        path: 'areas/:stateSlug/:citySlug/:areaSlug',
        parse: {
          stateSlug: String,
          citySlug: String,
          areaSlug: String,
        },
      },
      Cases: 'cases',
      Assistance: 'assistance',
      LawyersDirectory: 'lawyers',
      LegalSupport: 'legal-support',
    },
  },
};

const TAB_TOUR_TARGETS = {
  HomeTab: 'tab_explore',
  DashboardTab: 'tab_dashboard',
  Applications: 'tab_applications',
  Messages: 'tab_messages',
};

const tabIcon = (routeName, focused, color, size) => {
  let iconName = 'ellipse-outline';
  if (routeName === 'HomeTab') iconName = focused ? 'compass' : 'compass-outline';
  if (routeName === 'DashboardTab') iconName = focused ? 'grid' : 'grid-outline';
  if (routeName === 'ProfileTab') iconName = focused ? 'person-circle' : 'person-circle-outline';
  if (routeName === 'Applications') iconName = focused ? 'document-text' : 'document-text-outline';
  if (routeName === 'Messages') iconName = focused ? 'mail' : 'mail-outline';
  const icon = <Icon name={iconName} size={size} color={color} />;
  const targetId = TAB_TOUR_TARGETS[routeName];
  // Tour targets belong on the tab buttons themselves. Wrapping the whole
  // screen in a TourTarget remounted screens on every tour-context update and
  // could drive an infinite layout loop.
  return targetId ? <TourTarget id={targetId}>{icon}</TourTarget> : icon;
};

const commonVerificationScreens = () => (
  <>
    <Stack.Screen name="VerificationStatus" component={VerificationStatusScreen} options={{ title: ui("Verification Status") }} />
    <Stack.Screen name="VerifyEmail" component={VerifyEmailScreen} options={{ title: ui("Verify Email") }} />
    <Stack.Screen name="VerifyEmailToken" component={VerifyEmailScreen} options={{ title: ui("Verify Email") }} />
    <Stack.Screen name="VerifyEmailAuthToken" component={VerifyEmailScreen} options={{ title: ui("Verify Email") }} />
    <Stack.Screen name="VerifyPhone" component={VerifyPhoneScreen} options={{ title: ui("Verify Phone") }} />
  </>
);

const commonAppealScreens = () => (
  <>
    <Stack.Screen name="MyAppeals" component={MyAppealsScreen} options={{ title: ui("My Appeals") }} />
    <Stack.Screen name="AppealCreate" component={AppealCreateScreen} options={{ title: ui("Submit Appeal") }} />
  </>
);

const commonTenancyScreens = () => (
  <>
    <Stack.Screen name="RefundRequests" component={RefundRequestsScreen} options={{ title: ui("Refund Requests") }} />
    <Stack.Screen name="RefundRequest" component={RefundRequestScreen} options={{ title: ui("Request Refund") }} />
    <Stack.Screen name="RequestRentHelp" component={RequestRentHelpScreen} options={{ title: ui("Ask for rent help") }} />
    <Stack.Screen name="PayRentOnBehalf" component={PayRentOnBehalfScreen} options={{ title: ui("Pay someone's rent") }} />
    <Stack.Screen name="DisputeDetails" component={DisputeDetailsScreen} options={{ title: ui("Dispute Trace") }} />
  </>
);

const commonInfoScreens = () => (
  <>
    <Stack.Screen name="ServiceTrackingCentre" component={ServiceTrackingCentreScreen} options={{title:ui("Service tracking")}} />
    <Stack.Screen name="FumigationLiveTracking" component={FumigationLiveTrackingScreen} options={{title:ui("Service tracking")}} />
    <Stack.Screen name="TransportationLiveTracking" component={TransportationLiveTrackingScreen} options={{title:ui("Service tracking")}} />
    <Stack.Screen name="PropertyProtection" component={PropertyProtectionScreen} options={{title:ui("Property Protection")}}/>
    <Stack.Screen name="AdminConduct" component={AdminConductScreen} options={{title:"Code of Conduct"}}/>
    <Stack.Screen name="WhatsAppSupport" component={WhatsAppSupportScreen} options={{title:"WhatsApp human support"}}/>
    <Stack.Screen name="SupportLanguage" component={SupportLanguageScreen} options={{title:"Support language desk"}}/>
    <Stack.Screen name="AssistedRegistration" component={AssistedRegistrationScreen} options={{title:ui("Assisted registration")}} />
    <Stack.Screen name="PublicInfo" component={PublicInfoScreen} options={{ title: ui("Information") }} />
    <Stack.Screen name="LocationInfoLga" component={LocationInfoScreen} options={{ title: ui("Location") }} />
    <Stack.Screen name="AreaInfo" component={LocationInfoScreen} options={{ title: ui("Location") }} />
    <Stack.Screen name="VerifyCaseAlias" component={VerifyCaseScreen} options={{ title: ui("Verify Case") }} />
    <Stack.Screen name="VerifyStaff" component={VerifyStaffScreen} options={{ title: "Verify Amana Staff" }} />
    <Stack.Screen name="VerifyStaffDetail" component={VerifyStaffScreen} options={{ title: "Verify Amana Staff" }} />
    <Stack.Screen name="MyStaffIdentity" component={StaffIdentityEntryScreen} options={{ title: "Staff Identity" }} />
    <Stack.Screen name="Cases" component={LawyersDirectoryScreen} options={{ title: ui("Resolved cases") }} />
    <Stack.Screen name="Assistance" component={LegalSupportScreen} options={{ title: ui("Assistance") }} />
    <Stack.Screen name="LawyersDirectory" component={LegalSupportScreen} options={{ title: ui("Assistance") }} />
    <Stack.Screen name="LegalSupport" component={LegalSupportScreen} options={{ title: ui("Assistance") }} />
    <Stack.Screen name="PlatformRatings" component={PlatformRatingsScreen} options={{ title: ui("Ratings") }} />
    <Stack.Screen name="WhatsAppBot" component={WhatsAppBotScreen} options={{ title: ui("WhatsApp Assistant") }} />
    <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: ui("Settings") }} />
    <Stack.Screen name="ContactWidget" component={ContactWidgetScreen} options={{ title: ui("Support") }} />
  </>
);

const DesktopOnlyRoot = ({ roleLabel }) => { useInterfaceLanguage(); return (<Stack.Navigator screenOptions={screenOptions}>
    <Stack.Screen
      name="DesktopOnly"
      component={DesktopOnlyScreen}
      initialParams={{ roleLabel }}
      options={{ headerShown: false }}
    />
  </Stack.Navigator>); };

const GuestStack = () => { useInterfaceLanguage(); return (<Stack.Navigator initialRouteName="Welcome" screenOptions={screenOptions}>
    <Stack.Screen name="Welcome" component={WelcomeScreen} options={{ headerShown: false }} />
    <Stack.Screen name="Home" component={HomeScreen} options={{ headerShown: false }} />
    <Stack.Screen name="PropertyList" component={PropertyListScreen} options={{ title: ui("Browse Properties") }} />
    <Stack.Screen name="PropertyDetail" component={PropertyDetailScreen} options={{ title: ui("Property Details") }} />
    <Stack.Screen name="RentCalculator" component={RentCalculatorScreen} options={{ title: ui("Rent Calculator") }} />
    <Stack.Screen name="PublicSurvey" component={PublicSurveyScreen} options={{ title: ui("Take the Survey") }} />
    <Stack.Screen name="PropertyAlertRequest" component={PropertyAlertRequestScreen} options={{ title: ui("Submit Request") }} />
    <Stack.Screen name="LocationInfo" component={LocationInfoScreen} options={{ title: ui("Location") }} />
    <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
    <Stack.Screen name="Register" component={RegisterScreen} options={{ headerShown: false }} />
    <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} options={{ title: ui("Forgot Password") }} />
    <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} options={{ title: ui("Reset Password") }} />
    {commonVerificationScreens()}
    {commonAppealScreens()}
    {commonTenancyScreens()}
    <Stack.Screen name="AcceptLawyerInvite" component={AcceptLawyerInviteScreen} options={{ title: ui("Lawyer Invite") }} />
    <Stack.Screen name="AcceptAgentInvite" component={AcceptAgentInviteScreen} options={{ title: ui("Agent Invite") }} />
    {commonInfoScreens()}
    <Stack.Screen name="Careers" component={CareersScreen} options={{ title: ui("Careers") }} />
    <Stack.Screen name="RecruitmentApplication" component={RecruitmentApplicationScreen} options={{ title: ui("Application") }} />
    <Stack.Screen name="Interview" component={InterviewScreen} options={{ title: ui("Interview") }} />
    <Stack.Screen name="NativeTools" component={NativeToolsScreen} options={{ title: ui("More Tools") }} />
    <Stack.Screen name="TransportationBooking" component={TransportationBookingScreen} options={{ title: ui("Transportation") }} />
    <Stack.Screen name="TransportationBookings" component={TransportationBookingsScreen} options={{ title: ui("Transport Bookings") }} />
    <Stack.Screen name="TransportationBookingDetail" component={TransportationBookingDetailScreen} options={{ title: ui("Booking Details") }} />
    <Stack.Screen name="TransportationPayment" component={TransportationPaymentScreen} options={{ title: ui("Transport Payment") }} />
    <Stack.Screen name="FumigationCleaningBooking" component={FumigationCleaningBookingScreen} options={{ title: ui("Fumigation & Cleaning") }} />
    <Stack.Screen name="FumigationCleaningBookings" component={FumigationCleaningBookingsScreen} options={{ title: ui("My Bookings") }} />
    <Stack.Screen name="FumigationCleaningBookingDetail" component={FumigationCleaningBookingDetailScreen} options={{ title: ui("Booking Details") }} />
    <Stack.Screen name="FumigationCleaningPayment" component={FumigationCleaningPaymentScreen} options={{ title: ui("Payment") }} />

    <Stack.Screen name="Faq" component={PublicInfoScreen} initialParams={{ page: 'faq' }} options={{ title: ui("FAQ") }} />
    <Stack.Screen name="HowItWorks" component={PublicInfoScreen} initialParams={{ page: 'how' }} options={{ title: ui("How It Works") }} />
    <Stack.Screen name="Pricing" component={PublicInfoScreen} initialParams={{ page: 'pricing' }} options={{ title: ui("Pricing") }} />
    <Stack.Screen name="LandlordGuide" component={PublicInfoScreen} initialParams={{ page: 'landlordGuide' }} options={{ title: ui("Landlord Guide") }} />
    <Stack.Screen name="Privacy" component={PublicInfoScreen} initialParams={{ page: 'privacy' }} options={{ title: ui("Privacy") }} />
    <Stack.Screen name="Terms" component={PublicInfoScreen} initialParams={{ page: 'terms' }} options={{ title: ui("Terms") }} />
    <Stack.Screen name="NigeriaPage" component={PublicInfoScreen} initialParams={{ page: 'nigeria' }} options={{ title: ui("Nigeria") }} />
    <Stack.Screen name="AboutUs" component={AboutUsScreen} options={{ title: ui("About Amana RentalHub") }} />
    <Stack.Screen name="Support" component={SupportScreen} options={{ title: ui("Support") }} />
    <Stack.Screen name="FumigationCleaningCatalog" component={FumigationCleaningCatalogScreen} options={{ title: ui("Service Catalog") }} />
  </Stack.Navigator>); };

const WebAdminRoot = () => {  return (<Stack.Navigator screenOptions={screenOptions}>
    <Stack.Screen name="NativeTools" component={NativeToolsScreen} options={{ title: "Admin Tools" }} />
    {commonInfoScreens()}
  </Stack.Navigator>); };

const ServiceAdminRoot = ({ canReviewPropertyRequests }) => {  return (<Stack.Navigator screenOptions={screenOptions}>
    <Stack.Screen name="ServiceOperationsDashboard" component={ServiceOperationsDashboardSearchScreen} options={{ title: "Service Operations" }} />
    {canReviewPropertyRequests && <Stack.Screen name="AdminPropertyRequests" component={AdminPropertyRequestsScreen} options={{ title: 'Property Requests' }} />}
    <Stack.Screen name="TransportWorkspace" component={TransportWorkspaceScreen} options={{ title: "Transport Workspace" }} />
    <Stack.Screen name="ServiceBookings" component={ServiceBookingsScreen} options={{ title: "Bookings" }} />
    <Stack.Screen name="FumigationCompliance" component={FumigationComplianceScreen} options={{ title: "Safety Compliance" }} />
    <Stack.Screen name="SupportTickets" component={SupportTicketsScreen} options={{ title: "Support Tickets" }} />
    <Stack.Screen name="SupportTicketDetail" component={SupportTicketDetailScreen} options={{ title: "Ticket Conversation" }} />
    <Stack.Screen name="AdminTransportationStateDashboard" component={AdminTransportationStateDashboardScreen} options={{ title: "State Transport" }} />
    <Stack.Screen name="AdminFumigationStateDashboard" component={AdminFumigationStateDashboardScreen} options={{ title: "State Fumigation" }} />
    <Stack.Screen name="AdminSupportDashboard" component={ServiceOperationsDashboardSearchScreen} options={{ title: "Customer Support" }} />
    <Stack.Screen name="InternalLawyerDirectory" component={InternalLawyerDirectoryScreen} options={{ title: "Lawyer Directory" }} />
    <Stack.Screen name="AdminPool" component={AdminPoolScreen} options={{ title: "Admin Pool" }} />
    <Stack.Screen name="ActivityFeed" component={ActivityFeedScreen} options={{ title: "Activity Feed" }} />
    <Stack.Screen name="AllActivity" component={ActivityFeedScreen} options={{ title: "All Activity" }} initialParams={{ all: true }} />
    <Stack.Screen name="Messages" component={MessagesScreen} />
    <Stack.Screen name="Notifications" component={NotificationsScreen} />
    <Stack.Screen name="Profile" component={ProfileScreen} />
    <Stack.Screen name="DevicesAndSessions" component={DevicesAndSessionsScreen} options={{ title: ui("Devices & sessions") }} />
    <Stack.Screen name="PrivacyData" component={PrivacyDataScreen} options={{ title: "My Personal Data" }} />
    <Stack.Screen name="RecruitmentAdmin" component={RecruitmentAdminSearchScreen} options={{ title: "Recruitment Admin" }} />
    <Stack.Screen name="NativeTools" component={NativeToolsScreen} options={{ title: "More Tools" }} />
    <Stack.Screen name="PropertyList" component={PropertyListScreen} options={{ title: ui("Browse Properties") }} />
    <Stack.Screen name="PropertyDetail" component={PropertyDetailScreen} options={{ title: ui("Property Details") }} />
    <Stack.Screen name="PropertyAlertRequest" component={PropertyAlertRequestScreen} options={{ title: ui("Submit Request") }} />
    <Stack.Screen name="LocationInfo" component={LocationInfoScreen} options={{ title: ui("Location") }} />
    {commonInfoScreens()}
  </Stack.Navigator>); };

const MainTabs = () => { useInterfaceLanguage(); const { unreadMessages } = useUnreadActivity(); const insets = useSafeAreaInsets(); return (<Tab.Navigator
    initialRouteName="DashboardTab"
    screenOptions={({ route }) => ({
      tabBarIcon: ({ focused, color, size }) => tabIcon(route.name, focused, color, size),
      tabBarActiveTintColor: colors.blue,
      tabBarInactiveTintColor: colors.muted,
      tabBarLabelStyle: {
        fontFamily: typography.semibold,
        fontSize: typeScale.xs,
        lineHeight: 18,
        marginBottom: 0,
      },
      tabBarIconStyle: {
        marginTop: 0,
      },
      tabBarItemStyle: {
        minHeight: 48,
      },
      tabBarStyle: {
        backgroundColor: colors.white,
        borderTopColor: colors.border,
        // Safe-area aware: content sits in a 56dp row above the home
        // indicator / gesture bar instead of a fixed platform height.
        height: 56 + insets.bottom,
        paddingBottom: insets.bottom,
        paddingTop: 6,
      },
      headerShown: false,
    })}
  >
    <Tab.Screen name="HomeTab" component={HomeScreen} options={{ title: ui("Explore") }} />
    <Tab.Screen name="DashboardTab" component={DashboardTabScreen} options={{ title: ui("My Hub"), tabBarLabel: ui("My Hub"), tabBarAccessibilityLabel: ui("My Hub") }} />
    <Tab.Screen name="Applications" component={ApplicationsScreen} options={{ title: ui("Applications") }} />
    <Tab.Screen name="Messages" component={MessagesScreen} options={{ title: ui("Messages"), tabBarBadge: unreadMessages > 0 ? (unreadMessages > 99 ? '99+' : unreadMessages) : undefined, tabBarAccessibilityLabel: unreadMessages > 0 ? `${ui("Messages")}, ${unreadMessages}` : ui("Messages") }} />
    <Tab.Screen name="ProfileTab" component={ProfileScreen} options={{ title: ui("Profile"), tabBarAccessibilityLabel: ui("Profile") }} />
  </Tab.Navigator>); };

const TenantRoot = () => { useInterfaceLanguage(); return (<Stack.Navigator screenOptions={screenOptions}>
    <Stack.Screen name="MainTabs" component={MainTabs} options={{ headerShown: false }} />
    <Stack.Screen name="Survey" component={SurveyScreen} options={{ title: ui("Survey") }} />
    <Stack.Screen name="PropertyList" component={PropertyListScreen} options={{ title: ui("Browse Properties") }} />
    <Stack.Screen name="PropertyDetail" component={PropertyDetailScreen} options={{ title: ui("Property Details") }} />
    <Stack.Screen name="PropertyAlertRequest" component={PropertyAlertRequestScreen} options={{ title: ui("Submit Request") }} />
    <Stack.Screen name="LocationInfo" component={LocationInfoScreen} options={{ title: ui("Location") }} />
    <Stack.Screen name="ApplicationDetail" component={ApplicationDetailScreen} options={{ headerShown: false }} />
    <Stack.Screen name="TenancyAgreements" component={TenancyAgreementsScreen} options={{ title: ui("Tenancy Agreements") }} />
    <Stack.Screen name="TenancyAgreementDetail" component={TenancyAgreementDetailScreen} options={{ headerShown: false }} />
    <Stack.Screen name="Profile" component={ProfileScreen} />
    <Stack.Screen name="DevicesAndSessions" component={DevicesAndSessionsScreen} options={{ title: ui("Devices & sessions") }} />
    <Stack.Screen name="PrivacyData" component={PrivacyDataScreen} options={{ title: ui("My Personal Data") }} />
    <Stack.Screen name="SavedProperties" component={SavedPropertiesScreen} options={{ title: ui("Saved Properties") }} />
    <Stack.Screen name="Subscribe" component={SubscribeScreen} />
    <Stack.Screen name="PaymentHistory" component={PaymentHistoryScreen} options={{ title: ui("Payment History") }} />
    <Stack.Screen name="Notifications" component={NotificationsScreen} />
    {commonVerificationScreens()}
    {commonAppealScreens()}
    {commonTenancyScreens()}
    <Stack.Screen name="RentSavingsDashboard" component={RentSavingsDashboardScreen} options={{ title: ui("Rent Savings") }} />
    <Stack.Screen name="SavingsGoalCreate" component={SavingsGoalCreateScreen} options={{ title: ui("Create Plan") }} />
    <Stack.Screen name="SavingsGoalList" component={SavingsGoalListScreen} options={{ title: ui("My Plans") }} />
    <Stack.Screen name="SavingsGoalDetail" component={SavingsGoalDetailScreen} options={{ title: ui("Plan Details") }} />
    <Stack.Screen name="RentCalculator" component={RentCalculatorScreen} options={{ title: ui("Rent Calculator") }} />
    <Stack.Screen name="TransportationBooking" component={TransportationBookingScreen} options={{ title: ui("Transportation") }} />
    <Stack.Screen name="TransportationBookings" component={TransportationBookingsScreen} options={{ title: ui("My Transport Bookings") }} />
    <Stack.Screen name="TransportationBookingDetail" component={TransportationBookingDetailScreen} options={{ title: ui("Booking Details") }} />
    <Stack.Screen name="TransportationPayment" component={TransportationPaymentScreen} options={{ title: ui("Transport Payment") }} />
    <Stack.Screen name="FumigationCleaningBooking" component={FumigationCleaningBookingScreen} options={{ title: ui("Fumigation & Cleaning") }} />
    <Stack.Screen name="FumigationCleaningBookings" component={FumigationCleaningBookingsScreen} options={{ title: ui("My Bookings") }} />
    <Stack.Screen name="FumigationCleaningBookingDetail" component={FumigationCleaningBookingDetailScreen} options={{ title: ui("Booking Details") }} />
    <Stack.Screen name="FumigationCleaningPayment" component={FumigationCleaningPaymentScreen} options={{ title: ui("Payment") }} />

    <Stack.Screen name="Faq" component={PublicInfoScreen} initialParams={{ page: 'faq' }} options={{ title: ui("FAQ") }} />
    <Stack.Screen name="HowItWorks" component={PublicInfoScreen} initialParams={{ page: 'how' }} options={{ title: ui("How It Works") }} />
    <Stack.Screen name="Pricing" component={PublicInfoScreen} initialParams={{ page: 'pricing' }} options={{ title: ui("Pricing") }} />
    <Stack.Screen name="LandlordGuide" component={PublicInfoScreen} initialParams={{ page: 'landlordGuide' }} options={{ title: ui("Landlord Guide") }} />
    <Stack.Screen name="Privacy" component={PublicInfoScreen} initialParams={{ page: 'privacy' }} options={{ title: ui("Privacy") }} />
    <Stack.Screen name="Terms" component={PublicInfoScreen} initialParams={{ page: 'terms' }} options={{ title: ui("Terms") }} />
    <Stack.Screen name="NigeriaPage" component={PublicInfoScreen} initialParams={{ page: 'nigeria' }} options={{ title: ui("Nigeria") }} />
    <Stack.Screen name="AboutUs" component={AboutUsScreen} options={{ title: ui("About Amana RentalHub") }} />
    <Stack.Screen name="Support" component={SupportScreen} options={{ title: ui("Support") }} />
    <Stack.Screen name="FumigationCleaningCatalog" component={FumigationCleaningCatalogScreen} options={{ title: ui("Service Catalog") }} />
    <Stack.Screen name="NativeTools" component={NativeToolsScreen} options={{ title: ui("More Tools") }} />
    {commonInfoScreens()}
    <Stack.Screen name="MyDisputes" component={MyDisputesScreen} options={{ title: ui("My Disputes") }} />
    <Stack.Screen name="MyDamageReports" component={MyDamageReportsScreen} options={{ title: ui("Property Reports") }} />
    <Stack.Screen name="SubscribedProperties" component={SubscribedPropertiesScreen} options={{ title: ui("My Subscriptions") }} />
    <Stack.Screen name="Careers" component={CareersScreen} options={{ title: ui("Careers") }} />
    <Stack.Screen name="RecruitmentAdmin" component={RecruitmentAdminSearchScreen} options={{ title: ui("Recruitment Admin") }} />
    <Stack.Screen name="Interview" component={InterviewScreen} options={{ title: ui("Interview") }} />
    <Stack.Screen name="RecruitmentApplication" component={RecruitmentApplicationScreen} options={{ title: ui("Application") }} />
  </Stack.Navigator>); };

const LandlordRoot = () => { useInterfaceLanguage(); return (<Stack.Navigator screenOptions={screenOptions}>
    <Stack.Screen name="MainTabs" component={MainTabs} options={{ headerShown: false }} />
    <Stack.Screen name="Survey" component={SurveyScreen} options={{ title: ui("Survey") }} />
    <Stack.Screen name="PropertyList" component={PropertyListScreen} options={{ title: ui("Browse Properties") }} />
    <Stack.Screen name="PropertyDetail" component={PropertyDetailScreen} options={{ title: ui("Property Details") }} />
    <Stack.Screen name="PropertyAlertRequest" component={PropertyAlertRequestScreen} options={{ title: ui("Submit Request") }} />
    <Stack.Screen name="LocationInfo" component={LocationInfoScreen} options={{ title: ui("Location") }} />
    <Stack.Screen name="ApplicationDetail" component={ApplicationDetailScreen} options={{ headerShown: false }} />
    <Stack.Screen name="TenancyAgreements" component={TenancyAgreementsScreen} options={{ title: ui("Tenancy Agreements") }} />
    <Stack.Screen name="TenancyAgreementDetail" component={TenancyAgreementDetailScreen} options={{ headerShown: false }} />
    <Stack.Screen name="Profile" component={ProfileScreen} />
    <Stack.Screen name="DevicesAndSessions" component={DevicesAndSessionsScreen} options={{ title: ui("Devices & sessions") }} />
    <Stack.Screen name="PrivacyData" component={PrivacyDataScreen} options={{ title: ui("My Personal Data") }} />
    <Stack.Screen name="MyProperties" component={MyPropertiesScreen} options={{ title: ui("My Properties") }} />
    <Stack.Screen name="AddProperty" component={AddPropertyScreen} options={{ title: ui("Add Property") }} />
    <Stack.Screen name="PaymentHistory" component={PaymentHistoryScreen} options={{ title: ui("Payment History") }} />
    <Stack.Screen name="Notifications" component={NotificationsScreen} />
    {commonVerificationScreens()}
    {commonAppealScreens()}
    {commonTenancyScreens()}
    <Stack.Screen name="TransportationBooking" component={TransportationBookingScreen} options={{ title: ui("Transportation") }} />
    <Stack.Screen name="TransportationBookings" component={TransportationBookingsScreen} options={{ title: ui("My Transport Bookings") }} />
    <Stack.Screen name="TransportationBookingDetail" component={TransportationBookingDetailScreen} options={{ title: ui("Booking Details") }} />
    <Stack.Screen name="TransportationPayment" component={TransportationPaymentScreen} options={{ title: ui("Transport Payment") }} />
    <Stack.Screen name="FumigationCleaningBooking" component={FumigationCleaningBookingScreen} options={{ title: ui("Fumigation & Cleaning") }} />
    <Stack.Screen name="FumigationCleaningBookings" component={FumigationCleaningBookingsScreen} options={{ title: ui("My Bookings") }} />
    <Stack.Screen name="FumigationCleaningBookingDetail" component={FumigationCleaningBookingDetailScreen} options={{ title: ui("Booking Details") }} />
    <Stack.Screen name="FumigationCleaningPayment" component={FumigationCleaningPaymentScreen} options={{ title: ui("Payment") }} />

    <Stack.Screen name="Faq" component={PublicInfoScreen} initialParams={{ page: 'faq' }} options={{ title: ui("FAQ") }} />
    <Stack.Screen name="HowItWorks" component={PublicInfoScreen} initialParams={{ page: 'how' }} options={{ title: ui("How It Works") }} />
    <Stack.Screen name="Pricing" component={PublicInfoScreen} initialParams={{ page: 'pricing' }} options={{ title: ui("Pricing") }} />
    <Stack.Screen name="LandlordGuide" component={PublicInfoScreen} initialParams={{ page: 'landlordGuide' }} options={{ title: ui("Landlord Guide") }} />
    <Stack.Screen name="Privacy" component={PublicInfoScreen} initialParams={{ page: 'privacy' }} options={{ title: ui("Privacy") }} />
    <Stack.Screen name="Terms" component={PublicInfoScreen} initialParams={{ page: 'terms' }} options={{ title: ui("Terms") }} />
    <Stack.Screen name="NigeriaPage" component={PublicInfoScreen} initialParams={{ page: 'nigeria' }} options={{ title: ui("Nigeria") }} />
    <Stack.Screen name="AboutUs" component={AboutUsScreen} options={{ title: ui("About Amana RentalHub") }} />
    <Stack.Screen name="Support" component={SupportScreen} options={{ title: ui("Support") }} />
    <Stack.Screen name="FumigationCleaningCatalog" component={FumigationCleaningCatalogScreen} options={{ title: ui("Service Catalog") }} />
    <Stack.Screen name="NativeTools" component={NativeToolsScreen} options={{ title: ui("More Tools") }} />
    {commonInfoScreens()}
    <Stack.Screen name="MyDisputes" component={MyDisputesScreen} options={{ title: ui("My Disputes") }} />
    <Stack.Screen name="MyDamageReports" component={MyDamageReportsScreen} options={{ title: ui("Property Reports") }} />
    <Stack.Screen name="SubscribedProperties" component={SubscribedPropertiesScreen} options={{ title: ui("My Subscriptions") }} />
    <Stack.Screen name="Careers" component={CareersScreen} options={{ title: ui("Careers") }} />
    <Stack.Screen name="RecruitmentAdmin" component={RecruitmentAdminSearchScreen} options={{ title: ui("Recruitment Admin") }} />
    <Stack.Screen name="Interview" component={InterviewScreen} options={{ title: ui("Interview") }} />
    <Stack.Screen name="RecruitmentApplication" component={RecruitmentApplicationScreen} options={{ title: ui("Application") }} />
  </Stack.Navigator>); };

const AgentRoot = () => { useInterfaceLanguage(); return (<Stack.Navigator screenOptions={screenOptions}>
    <Stack.Screen name="AgentDashboard" component={AgentDashboardSearchScreen} options={{ title: ui("Agent Dashboard") }} />
    <Stack.Screen name="AgentEarnings" component={AgentEarningsScreen} options={{ title: ui("Commission Dashboard") }} />
    <Stack.Screen name="AgentWithdrawals" component={AgentWithdrawalsScreen} options={{ title: ui("Withdrawal Requests") }} />
    <Stack.Screen name="StateMigration" component={StateMigrationScreen} options={{ title: ui("State Migration") }} />
    <Stack.Screen name="MyProperties" component={MyPropertiesScreen} options={{ title: ui("Managed Properties") }} />
    <Stack.Screen name="AddProperty" component={AddPropertyScreen} options={{ title: ui("Add Property") }} />
    <Stack.Screen name="PropertyList" component={PropertyListScreen} options={{ title: ui("Browse Properties") }} />
    <Stack.Screen name="PropertyDetail" component={PropertyDetailScreen} options={{ title: ui("Property Details") }} />
    <Stack.Screen name="LocationInfo" component={LocationInfoScreen} options={{ title: ui("Location") }} />
    <Stack.Screen name="Messages" component={MessagesScreen} />
    <Stack.Screen name="PaymentHistory" component={PaymentHistoryScreen} options={{ title: ui("Payment History") }} />
    <Stack.Screen name="Profile" component={ProfileScreen} />
    <Stack.Screen name="DevicesAndSessions" component={DevicesAndSessionsScreen} options={{ title: ui("Devices & sessions") }} />
    <Stack.Screen name="PrivacyData" component={PrivacyDataScreen} options={{ title: ui("My Personal Data") }} />
    <Stack.Screen name="Notifications" component={NotificationsScreen} />
    {commonVerificationScreens()}
    {commonAppealScreens()}
    {commonTenancyScreens()}
    <Stack.Screen name="TransportationBooking" component={TransportationBookingScreen} options={{ title: ui("Transportation") }} />
    <Stack.Screen name="TransportationBookings" component={TransportationBookingsScreen} options={{ title: ui("My Transport Bookings") }} />
    <Stack.Screen name="TransportationBookingDetail" component={TransportationBookingDetailScreen} options={{ title: ui("Booking Details") }} />
    <Stack.Screen name="TransportationPayment" component={TransportationPaymentScreen} options={{ title: ui("Transport Payment") }} />
    <Stack.Screen name="FumigationCleaningBooking" component={FumigationCleaningBookingScreen} options={{ title: ui("Fumigation & Cleaning") }} />
    <Stack.Screen name="FumigationCleaningBookings" component={FumigationCleaningBookingsScreen} options={{ title: ui("My Bookings") }} />
    <Stack.Screen name="FumigationCleaningBookingDetail" component={FumigationCleaningBookingDetailScreen} options={{ title: ui("Booking Details") }} />
    <Stack.Screen name="FumigationCleaningPayment" component={FumigationCleaningPaymentScreen} options={{ title: ui("Payment") }} />

    <Stack.Screen name="Faq" component={PublicInfoScreen} initialParams={{ page: 'faq' }} options={{ title: ui("FAQ") }} />
    <Stack.Screen name="HowItWorks" component={PublicInfoScreen} initialParams={{ page: 'how' }} options={{ title: ui("How It Works") }} />
    <Stack.Screen name="Pricing" component={PublicInfoScreen} initialParams={{ page: 'pricing' }} options={{ title: ui("Pricing") }} />
    <Stack.Screen name="LandlordGuide" component={PublicInfoScreen} initialParams={{ page: 'landlordGuide' }} options={{ title: ui("Landlord Guide") }} />
    <Stack.Screen name="Privacy" component={PublicInfoScreen} initialParams={{ page: 'privacy' }} options={{ title: ui("Privacy") }} />
    <Stack.Screen name="Terms" component={PublicInfoScreen} initialParams={{ page: 'terms' }} options={{ title: ui("Terms") }} />
    <Stack.Screen name="NigeriaPage" component={PublicInfoScreen} initialParams={{ page: 'nigeria' }} options={{ title: ui("Nigeria") }} />
    <Stack.Screen name="AboutUs" component={AboutUsScreen} options={{ title: ui("About Amana RentalHub") }} />
    <Stack.Screen name="Support" component={SupportScreen} options={{ title: ui("Support") }} />
    <Stack.Screen name="FumigationCleaningCatalog" component={FumigationCleaningCatalogScreen} options={{ title: ui("Service Catalog") }} />
    <Stack.Screen name="NativeTools" component={NativeToolsScreen} options={{ title: ui("More Tools") }} />
    {commonInfoScreens()}
    <Stack.Screen name="MyDisputes" component={MyDisputesScreen} options={{ title: ui("My Disputes") }} />
    <Stack.Screen name="MyDamageReports" component={MyDamageReportsScreen} options={{ title: ui("Property Reports") }} />
    <Stack.Screen name="SubscribedProperties" component={SubscribedPropertiesScreen} options={{ title: ui("My Subscriptions") }} />
    <Stack.Screen name="Careers" component={CareersScreen} options={{ title: ui("Careers") }} />
    <Stack.Screen name="RecruitmentAdmin" component={RecruitmentAdminSearchScreen} options={{ title: ui("Recruitment Admin") }} />
    <Stack.Screen name="Interview" component={InterviewScreen} options={{ title: ui("Interview") }} />
    <Stack.Screen name="RecruitmentApplication" component={RecruitmentApplicationScreen} options={{ title: ui("Application") }} />
  </Stack.Navigator>); };

const LawyerRoot = ({ initialRouteName = 'LawyerDashboard' }) => { useInterfaceLanguage(); return (<Stack.Navigator initialRouteName={initialRouteName} screenOptions={screenOptions}>
    <Stack.Screen name="LawyerDashboard" component={LawyerDashboardSearchScreen} options={{ title: ui("Lawyer Dashboard") }} />
    <Stack.Screen name="PropertyList" component={PropertyListScreen} options={{ title: ui("Browse Properties") }} />
    <Stack.Screen name="PropertyDetail" component={PropertyDetailScreen} options={{ title: ui("Property Details") }} />
    <Stack.Screen name="PropertyAlertRequest" component={PropertyAlertRequestScreen} options={{ title: ui("Submit Request") }} />
    <Stack.Screen name="LocationInfo" component={LocationInfoScreen} options={{ title: ui("Location") }} />
    <Stack.Screen name="StateMigration" component={StateMigrationScreen} options={{ title: ui("State Migration") }} />
    <Stack.Screen name="CourtBundle" component={CourtBundleScreen} options={{ title: ui("Court Bundle") }} />
    <Stack.Screen name="VerifyCase" component={VerifyCaseScreen} options={{ title: ui("Verify Case") }} />
    <Stack.Screen name="StateLawyerDashboard" component={StateLawyerDashboardSearchScreen} options={{ title: ui("State Lawyer") }} />
    <Stack.Screen name="ZonalLawyerDashboard" component={ZonalLawyerDashboardSearchScreen} options={{ title: ui("Zonal Lawyer") }} />
    <Stack.Screen name="SuperLawyerDashboard" component={SuperLawyerDashboardSearchScreen} options={{ title: ui("Super Lawyer") }} />
    <Stack.Screen name="Messages" component={MessagesScreen} />
    <Stack.Screen name="Profile" component={ProfileScreen} />
    <Stack.Screen name="DevicesAndSessions" component={DevicesAndSessionsScreen} options={{ title: ui("Devices & sessions") }} />
    <Stack.Screen name="PrivacyData" component={PrivacyDataScreen} options={{ title: ui("My Personal Data") }} />
    <Stack.Screen name="Notifications" component={NotificationsScreen} />
    {commonVerificationScreens()}
    {commonAppealScreens()}
    {commonTenancyScreens()}
    <Stack.Screen name="TransportationBooking" component={TransportationBookingScreen} options={{ title: ui("Transportation") }} />
    <Stack.Screen name="TransportationBookings" component={TransportationBookingsScreen} options={{ title: ui("My Transport Bookings") }} />
    <Stack.Screen name="TransportationBookingDetail" component={TransportationBookingDetailScreen} options={{ title: ui("Booking Details") }} />
    <Stack.Screen name="TransportationPayment" component={TransportationPaymentScreen} options={{ title: ui("Transport Payment") }} />
    <Stack.Screen name="FumigationCleaningBooking" component={FumigationCleaningBookingScreen} options={{ title: ui("Fumigation & Cleaning") }} />
    <Stack.Screen name="FumigationCleaningBookings" component={FumigationCleaningBookingsScreen} options={{ title: ui("My Bookings") }} />
    <Stack.Screen name="FumigationCleaningBookingDetail" component={FumigationCleaningBookingDetailScreen} options={{ title: ui("Booking Details") }} />
    <Stack.Screen name="FumigationCleaningPayment" component={FumigationCleaningPaymentScreen} options={{ title: ui("Payment") }} />

    <Stack.Screen name="Faq" component={PublicInfoScreen} initialParams={{ page: 'faq' }} options={{ title: ui("FAQ") }} />
    <Stack.Screen name="HowItWorks" component={PublicInfoScreen} initialParams={{ page: 'how' }} options={{ title: ui("How It Works") }} />
    <Stack.Screen name="Pricing" component={PublicInfoScreen} initialParams={{ page: 'pricing' }} options={{ title: ui("Pricing") }} />
    <Stack.Screen name="LandlordGuide" component={PublicInfoScreen} initialParams={{ page: 'landlordGuide' }} options={{ title: ui("Landlord Guide") }} />
    <Stack.Screen name="Privacy" component={PublicInfoScreen} initialParams={{ page: 'privacy' }} options={{ title: ui("Privacy") }} />
    <Stack.Screen name="Terms" component={PublicInfoScreen} initialParams={{ page: 'terms' }} options={{ title: ui("Terms") }} />
    <Stack.Screen name="NigeriaPage" component={PublicInfoScreen} initialParams={{ page: 'nigeria' }} options={{ title: ui("Nigeria") }} />
    <Stack.Screen name="AboutUs" component={AboutUsScreen} options={{ title: ui("About Amana RentalHub") }} />
    <Stack.Screen name="Support" component={SupportScreen} options={{ title: ui("Support") }} />
    <Stack.Screen name="FumigationCleaningCatalog" component={FumigationCleaningCatalogScreen} options={{ title: ui("Service Catalog") }} />
    <Stack.Screen name="NativeTools" component={NativeToolsScreen} options={{ title: ui("More Tools") }} />
    {commonInfoScreens()}
    <Stack.Screen name="MyDisputes" component={MyDisputesScreen} options={{ title: ui("My Disputes") }} />
    <Stack.Screen name="MyDamageReports" component={MyDamageReportsScreen} options={{ title: ui("Property Reports") }} />
    <Stack.Screen name="SubscribedProperties" component={SubscribedPropertiesScreen} options={{ title: ui("My Subscriptions") }} />
    <Stack.Screen name="Careers" component={CareersScreen} options={{ title: ui("Careers") }} />
    <Stack.Screen name="RecruitmentAdmin" component={RecruitmentAdminSearchScreen} options={{ title: ui("Recruitment Admin") }} />
    <Stack.Screen name="Interview" component={InterviewScreen} options={{ title: ui("Interview") }} />
    <Stack.Screen name="RecruitmentApplication" component={RecruitmentApplicationScreen} options={{ title: ui("Application") }} />
  </Stack.Navigator>); };

const AdminRoot = () => {  return (<Stack.Navigator screenOptions={screenOptions}>
    <Stack.Screen name="AdminDashboard" component={AdminDashboardSearchScreen} options={{ title: "Admin Dashboard" }} />
    <Stack.Screen name="AdminPropertyRequests" component={AdminPropertyRequestsScreen} options={{ title: 'Property Requests' }} />
    <Stack.Screen name="Home" component={HomeScreen} options={{ headerShown: false }} />
    <Stack.Screen name="PropertyAlertRequest" component={PropertyAlertRequestScreen} options={{ title: "Submit Request" }} />
    <Stack.Screen name="AdminUsers" component={AdminUsersScreen} options={{ title: "Users" }} />
    <Stack.Screen name="AgentCommissionAdmin" component={AgentCommissionAdminScreen} options={{ title: "Agent Commissions" }} />
    <Stack.Screen name="AdminProperties" component={AdminPropertiesScreen} options={{ title: "Properties" }} />
    <Stack.Screen name="AdminApplications" component={AdminApplicationsScreen} options={{ title: "Applications" }} />
    <Stack.Screen name="AdminVerifications" component={AdminVerificationsScreen} options={{ title: "Verifications" }} />
    <Stack.Screen name="AdminCompliance" component={AdminComplianceScreen} options={{ title: "Compliance" }} />
    <Stack.Screen name="AdminAgentAssignments" component={AdminAgentAssignmentsScreen} options={{ title: "Agent Assignments" }} />
    <Stack.Screen name="AdminLawyerInvites" component={AdminLawyerInvitesScreen} options={{ title: "Lawyer Invites" }} />
    <Stack.Screen name="AdminPropertyDetail" component={AdminPropertyDetailScreen} options={{ title: "Property Details" }} />
    <Stack.Screen name="AdminUserDetail" component={AdminUserDetailScreen} options={{ title: "User Details" }} />
    <Stack.Screen name="PropertyList" component={PropertyListScreen} options={{ title: "Browse Properties" }} />
    <Stack.Screen name="AdminApplicationDetail" component={ApplicationDetailScreen} options={{ title: "Application Details" }} />
    <Stack.Screen name="AdminInspections" component={AdminInspectionsScreen} options={{ title: "Inspections" }} />
    <Stack.Screen name="AdminEvidenceVerifications" component={AdminEvidenceVerificationsScreen} options={{ title: "Evidence Verifications" }} />
    <Stack.Screen name="AdminLedger" component={AdminLedgerScreen} options={{ title: "Ledger" }} />
    <Stack.Screen name="AdminTransportationDashboard" component={AdminTransportationDashboardScreen} options={{ title: "Transport Ops" }} />
    <Stack.Screen name="AdminFumigationDashboard" component={AdminFumigationDashboardScreen} options={{ title: "Fumigation Ops" }} />
    <Stack.Screen name="TransportWorkspace" component={TransportWorkspaceScreen} options={{ title: "Transport Workspace" }} />
    <Stack.Screen name="ServiceBookings" component={ServiceBookingsScreen} options={{ title: "Service Bookings" }} />
    <Stack.Screen name="FumigationCompliance" component={FumigationComplianceScreen} options={{ title: "Safety Compliance" }} />
    <Stack.Screen name="PropertyDetail" component={PropertyDetailScreen} options={{ title: "Property Details" }} />
    <Stack.Screen name="LocationInfo" component={LocationInfoScreen} options={{ title: "Location" }} />
    <Stack.Screen name="Messages" component={MessagesScreen} />
    <Stack.Screen name="PaymentHistory" component={PaymentHistoryScreen} options={{ title: "Payment History" }} />
    <Stack.Screen name="Profile" component={ProfileScreen} />
    <Stack.Screen name="DevicesAndSessions" component={DevicesAndSessionsScreen} options={{ title: ui("Devices & sessions") }} />
    <Stack.Screen name="PrivacyData" component={PrivacyDataScreen} options={{ title: "My Personal Data" }} />
    <Stack.Screen name="Notifications" component={NotificationsScreen} />
    {commonVerificationScreens()}
    {commonAppealScreens()}
    {commonTenancyScreens()}
    <Stack.Screen name="NativeTools" component={NativeToolsScreen} options={{ title: "More Tools" }} />
    {commonInfoScreens()}
    <Stack.Screen name="MyDisputes" component={MyDisputesScreen} options={{ title: "My Disputes" }} />
    <Stack.Screen name="MyDamageReports" component={MyDamageReportsScreen} options={{ title: "Property Reports" }} />
    <Stack.Screen name="SubscribedProperties" component={SubscribedPropertiesScreen} options={{ title: "My Subscriptions" }} />
    <Stack.Screen name="Careers" component={CareersScreen} options={{ title: "Careers" }} />
    <Stack.Screen name="RecruitmentAdmin" component={RecruitmentAdminSearchScreen} options={{ title: "Recruitment Admin" }} />
    <Stack.Screen name="Interview" component={InterviewScreen} options={{ title: "Interview" }} />
    <Stack.Screen name="RecruitmentApplication" component={RecruitmentApplicationScreen} options={{ title: "Application" }} />
  </Stack.Navigator>); };

const SuperAdminRoot = ({ initialRouteName = 'SuperAdminDashboard' }) => {  return (<Stack.Navigator initialRouteName={initialRouteName} screenOptions={screenOptions}>
    <Stack.Screen name="AdminPropertyRequests" component={AdminPropertyRequestsScreen} options={{ title: 'Property Requests' }} />
    <Stack.Screen name="StaffIdentityManagement" component={StaffIdentityManagementScreen} options={{ title: "Staff Identity Management" }} />
    <Stack.Screen name="SuperAdminDashboard" component={SuperAdminDashboardSearchScreen} options={{ title: "Super Admin" }} />
    <Stack.Screen name="Home" component={HomeScreen} options={{ title: "Explore homes" }} />
    <Stack.Screen name="ModerationHub" component={ModerationHubScreen} options={{ title: "Moderation" }} />
    <Stack.Screen name="FinanceStateAdmins" component={FinanceStateAdminScreen} options={{ title: "State Admin Management" }} />
    <Stack.Screen name="RentSavingsAdmin" component={RentSavingsAdminScreen} options={{ title: "Rent Savings Withdrawals" }} />
    <Stack.Screen name="RentSavingsSetupFees" component={RentSavingsSetupFeesScreen} options={{ title: "Rent Savings Setup Fees" }} />
    <Stack.Screen name="RentCalculatorFeesAdmin" component={RentCalculatorFeesAdminScreen} options={{ title: "Rent Calculator Fees" }} />
    <Stack.Screen name="TourAnalytics" component={TourAnalyticsScreen} options={{ title: "Tour Analytics" }} />
    <Stack.Screen name="AgentCommissionAdmin" component={AgentCommissionAdminScreen} options={{ title: "Agent Commissions" }} />
    <Stack.Screen name="AdminAccounts" component={AdminAccountsScreen} options={{ title: "Admin Accounts" }} />
    <Stack.Screen name="SeoTools" component={SeoToolsScreen} options={{ title: "SEO Tools" }} />
    <Stack.Screen name="ContentModeration" component={ContentModerationHub} options={{ title: "Content Moderation" }} />
    <Stack.Screen name="VoiceMonitor" component={VoiceMonitorScreen} options={{ title: "Voice Monitor" }} />
    <Stack.Screen name="CourtBundle" component={CourtBundleScreen} options={{ title: "Court Bundle" }} />
    <Stack.Screen name="SurveyAnalytics" component={SurveyAnalyticsScreen} options={{ title: "Survey Analytics" }} />
    <Stack.Screen name="MarketingOps" component={MarketingScreen} options={{ title: "Email & SMS Marketing" }} />
    <Stack.Screen name="MarketingBuilder" component={MarketingBuilderScreen} options={{ title: "Campaign Builder" }} />
    <Stack.Screen name="WhatsappMarketing" component={WhatsappMarketingScreen} options={{ title: "WhatsApp Marketing" }} />
    <Stack.Screen name="EmailTemplateEditor" component={EmailTemplateEditorScreen} options={{ title: "Email HTML Editor" }} />
    <Stack.Screen name="DiasporaDesk" component={DiasporaDeskScreen} options={{ title: "Diaspora Desk" }} />
    <Stack.Screen name="AdminDashboard" component={AdminDashboardSearchScreen} options={{ title: "Admin Dashboard" }} />
    <Stack.Screen name="AdminUsers" component={AdminUsersScreen} options={{ title: "Users" }} />
    <Stack.Screen name="AdminProperties" component={AdminPropertiesScreen} options={{ title: "Properties" }} />
    <Stack.Screen name="AdminApplications" component={AdminApplicationsScreen} options={{ title: "Applications" }} />
    <Stack.Screen name="AdminVerifications" component={AdminVerificationsScreen} options={{ title: "Verifications" }} />
    <Stack.Screen name="AdminCompliance" component={AdminComplianceScreen} options={{ title: "Compliance" }} />
    <Stack.Screen name="AdminAppeals" component={AdminAppealsScreen} options={{ title: "Appeals" }} />
    <Stack.Screen name="AdminMonitor" component={AdminMonitorScreen} options={{ title: "Activity Monitor" }} />
    <Stack.Screen name="AdminInspections" component={AdminInspectionsScreen} options={{ title: "Inspections" }} />
    <Stack.Screen name="AdminEvidenceVerifications" component={AdminEvidenceVerificationsScreen} options={{ title: "Evidence Verifications" }} />
    <Stack.Screen name="AdminLedger" component={AdminLedgerScreen} options={{ title: "Ledger" }} />
    <Stack.Screen name="AdminApplicationDetail" component={ApplicationDetailScreen} options={{ title: "Application Details" }} />
    <Stack.Screen name="SuperAdminSeo" component={SuperAdminSeoDashboardScreen} options={{ title: "SEO Dashboard" }} />
    <Stack.Screen name="SuperAdminSeoNested" component={SuperAdminSeoDashboardScreen} options={{ title: "SEO Dashboard" }} />
    <Stack.Screen name="SuperAdminSupportGovernance" component={SuperAdminSupportGovernanceScreen} options={{ title: "Support Governance" }} />
    <Stack.Screen name="SupportTickets" component={SupportTicketsScreen} options={{ title: "Support Tickets" }} />
    <Stack.Screen name="SupportTicketDetail" component={SupportTicketDetailScreen} options={{ title: "Ticket Conversation" }} />
    <Stack.Screen name="SecurityDevices" component={SecurityDevicesScreen} options={{ title: "Security Devices" }} />
    <Stack.Screen name="SuperAdminTransportationDashboard" component={SuperAdminTransportationDashboardSearchScreen} options={{ title: "Transport Oversight" }} />
    <Stack.Screen name="SuperAdminFumigationDashboard" component={SuperAdminFumigationDashboardSearchScreen} options={{ title: "Fumigation Oversight" }} />
    <Stack.Screen name="TransportWorkspace" component={TransportWorkspaceScreen} options={{ title: "Transport Workspace" }} />
    <Stack.Screen name="ServiceBookings" component={ServiceBookingsScreen} options={{ title: "Service Bookings" }} />
    <Stack.Screen name="FumigationCompliance" component={FumigationComplianceScreen} options={{ title: "Safety Compliance" }} />
    <Stack.Screen name="SuperFinancialAdminDashboard" component={SuperFinancialAdminDashboardSearchScreen} options={{ title: "Super Financial" }} />
    <Stack.Screen name="FinancialRevenueReport" component={FinancialRevenueReportScreen} options={{ title: "Revenue Reports" }} />
    <Stack.Screen name="FinancialTransactions" component={FinancialTransactionsScreen} options={{ title: "Transactions" }} />
    <Stack.Screen name="FinancialWithdrawals" component={FinancialWithdrawalsScreen} options={{ title: "Withdrawals" }} />
    <Stack.Screen name="FinancialCommissions" component={FinancialCommissionsScreen} options={{ title: "Commissions" }} />
    <Stack.Screen name="FinancialControls" component={FinancialControlsScreen} options={{ title: "Financial Controls" }} />
    <Stack.Screen name="AdminAgentAssignments" component={AdminAgentAssignmentsScreen} options={{ title: "Agent Assignments" }} />
    <Stack.Screen name="AdminLawyerInvites" component={AdminLawyerInvitesScreen} options={{ title: "Lawyer Invites" }} />
    <Stack.Screen name="AdminPropertyDetail" component={AdminPropertyDetailScreen} options={{ title: "Property Details" }} />
    <Stack.Screen name="AdminUserDetail" component={AdminUserDetailScreen} options={{ title: "User Details" }} />
    <Stack.Screen name="PropertyList" component={PropertyListScreen} options={{ title: "Browse Properties" }} />
    <Stack.Screen name="PropertyDetail" component={PropertyDetailScreen} options={{ title: "Property Details" }} />
    <Stack.Screen name="LocationInfo" component={LocationInfoScreen} options={{ title: "Location" }} />
    <Stack.Screen name="VerifyCase" component={VerifyCaseScreen} options={{ title: "Verify Case" }} />
    <Stack.Screen name="Messages" component={MessagesScreen} />
    <Stack.Screen name="PaymentHistory" component={PaymentHistoryScreen} options={{ title: "Payment History" }} />
    <Stack.Screen name="Profile" component={ProfileScreen} />
    <Stack.Screen name="DevicesAndSessions" component={DevicesAndSessionsScreen} options={{ title: ui("Devices & sessions") }} />
    <Stack.Screen name="PrivacyData" component={PrivacyDataScreen} options={{ title: "My Personal Data" }} />
    <Stack.Screen name="Notifications" component={NotificationsScreen} />
    {commonVerificationScreens()}
    {commonAppealScreens()}
    {commonTenancyScreens()}
    <Stack.Screen name="TransportationBooking" component={TransportationBookingScreen} options={{ title: "Transportation" }} />
    <Stack.Screen name="TransportationBookings" component={TransportationBookingsScreen} options={{ title: "Bookings" }} />
    <Stack.Screen name="TransportationBookingDetail" component={TransportationBookingDetailScreen} options={{ title: "Booking Details" }} />
    <Stack.Screen name="TransportationPayment" component={TransportationPaymentScreen} options={{ title: "Transport Payment" }} />
    <Stack.Screen name="FumigationCleaningBooking" component={FumigationCleaningBookingScreen} options={{ title: "Fumigation & Cleaning" }} />
    <Stack.Screen name="FumigationCleaningBookings" component={FumigationCleaningBookingsScreen} options={{ title: "Bookings" }} />
    <Stack.Screen name="FumigationCleaningBookingDetail" component={FumigationCleaningBookingDetailScreen} options={{ title: "Booking Details" }} />
    <Stack.Screen name="FumigationCleaningPayment" component={FumigationCleaningPaymentScreen} options={{ title: "Payment" }} />

    <Stack.Screen name="Faq" component={PublicInfoScreen} initialParams={{ page: 'faq' }} options={{ title: "FAQ" }} />
    <Stack.Screen name="HowItWorks" component={PublicInfoScreen} initialParams={{ page: 'how' }} options={{ title: "How It Works" }} />
    <Stack.Screen name="Pricing" component={PublicInfoScreen} initialParams={{ page: 'pricing' }} options={{ title: "Pricing" }} />
    <Stack.Screen name="LandlordGuide" component={PublicInfoScreen} initialParams={{ page: 'landlordGuide' }} options={{ title: "Landlord Guide" }} />
    <Stack.Screen name="Privacy" component={PublicInfoScreen} initialParams={{ page: 'privacy' }} options={{ title: "Privacy" }} />
    <Stack.Screen name="Terms" component={PublicInfoScreen} initialParams={{ page: 'terms' }} options={{ title: "Terms" }} />
    <Stack.Screen name="NigeriaPage" component={PublicInfoScreen} initialParams={{ page: 'nigeria' }} options={{ title: "Nigeria" }} />
    <Stack.Screen name="AboutUs" component={AboutUsScreen} options={{ title: "About Amana RentalHub" }} />
    <Stack.Screen name="Support" component={SupportScreen} options={{ title: "Support" }} />
    <Stack.Screen name="FumigationCleaningCatalog" component={FumigationCleaningCatalogScreen} options={{ title: "Service Catalog" }} />
    <Stack.Screen name="NativeTools" component={NativeToolsScreen} options={{ title: "More Tools" }} />
    {commonInfoScreens()}
    <Stack.Screen name="MyDisputes" component={MyDisputesScreen} options={{ title: "My Disputes" }} />
    <Stack.Screen name="MyDamageReports" component={MyDamageReportsScreen} options={{ title: "Property Reports" }} />
    <Stack.Screen name="SubscribedProperties" component={SubscribedPropertiesScreen} options={{ title: "My Subscriptions" }} />
    <Stack.Screen name="Careers" component={CareersScreen} options={{ title: "Careers" }} />
    <Stack.Screen name="RecruitmentAdmin" component={RecruitmentAdminSearchScreen} options={{ title: "Recruitment Admin" }} />
    <Stack.Screen name="Interview" component={InterviewScreen} options={{ title: "Interview" }} />
    <Stack.Screen name="RecruitmentApplication" component={RecruitmentApplicationScreen} options={{ title: "Application" }} />
  </Stack.Navigator>); };

const FinancialAdminRoot = ({ initialRouteName = 'FinancialAdminDashboard' }) => {  return (<Stack.Navigator initialRouteName={initialRouteName} screenOptions={screenOptions}>
    <Stack.Screen name="FinancialAdminDashboard" component={FinancialAdminDashboardSearchScreen} options={{ title: "Financial Admin" }} />
    <Stack.Screen name="FinanceStateAdmins" component={FinanceStateAdminScreen} options={{ title: "State Admin Management" }} />
    <Stack.Screen name="LgaFinancialAdminDashboard" component={LgaFinancialAdminDashboardSearchScreen} options={{ title: "LGA Financial Admin" }} />
    <Stack.Screen name="ZonalFinancialAdminDashboard" component={ZonalFinancialAdminDashboardSearchScreen} options={{ title: "Zonal Financial Admin" }} />
    <Stack.Screen name="FinancialRevenueReport" component={FinancialRevenueReportScreen} options={{ title: "Revenue Reports" }} />
    <Stack.Screen name="FinancialTransactions" component={FinancialTransactionsScreen} options={{ title: "Transactions" }} />
    <Stack.Screen name="FinancialWithdrawals" component={FinancialWithdrawalsScreen} options={{ title: "Withdrawals" }} />
    <Stack.Screen name="FinancialCommissions" component={FinancialCommissionsScreen} options={{ title: "Commissions" }} />
    <Stack.Screen name="FinancialControls" component={FinancialControlsScreen} options={{ title: "Financial Controls" }} />
    <Stack.Screen name="PropertyList" component={PropertyListScreen} options={{ title: "Browse Properties" }} />
    <Stack.Screen name="SuperFinancialAdminDashboard" component={SuperFinancialAdminDashboardSearchScreen} options={{ title: "Super Financial" }} />
    <Stack.Screen name="PropertyDetail" component={PropertyDetailScreen} options={{ title: "Property Details" }} />
    <Stack.Screen name="LocationInfo" component={LocationInfoScreen} options={{ title: "Location" }} />
    <Stack.Screen name="Messages" component={MessagesScreen} />
    <Stack.Screen name="PaymentHistory" component={PaymentHistoryScreen} options={{ title: "Payment History" }} />
    <Stack.Screen name="Profile" component={ProfileScreen} />
    <Stack.Screen name="DevicesAndSessions" component={DevicesAndSessionsScreen} options={{ title: ui("Devices & sessions") }} />
    <Stack.Screen name="PrivacyData" component={PrivacyDataScreen} options={{ title: "My Personal Data" }} />
    <Stack.Screen name="Notifications" component={NotificationsScreen} />
    {commonVerificationScreens()}
    {commonAppealScreens()}
    {commonTenancyScreens()}
    <Stack.Screen name="TransportationBooking" component={TransportationBookingScreen} options={{ title: "Transportation" }} />
    <Stack.Screen name="TransportationBookings" component={TransportationBookingsScreen} options={{ title: "Bookings" }} />
    <Stack.Screen name="TransportationBookingDetail" component={TransportationBookingDetailScreen} options={{ title: "Booking Details" }} />
    <Stack.Screen name="TransportationPayment" component={TransportationPaymentScreen} options={{ title: "Transport Payment" }} />
    <Stack.Screen name="FumigationCleaningBooking" component={FumigationCleaningBookingScreen} options={{ title: "Fumigation & Cleaning" }} />
    <Stack.Screen name="FumigationCleaningBookings" component={FumigationCleaningBookingsScreen} options={{ title: "Bookings" }} />
    <Stack.Screen name="FumigationCleaningBookingDetail" component={FumigationCleaningBookingDetailScreen} options={{ title: "Booking Details" }} />
    <Stack.Screen name="FumigationCleaningPayment" component={FumigationCleaningPaymentScreen} options={{ title: "Payment" }} />

    <Stack.Screen name="Faq" component={PublicInfoScreen} initialParams={{ page: 'faq' }} options={{ title: "FAQ" }} />
    <Stack.Screen name="HowItWorks" component={PublicInfoScreen} initialParams={{ page: 'how' }} options={{ title: "How It Works" }} />
    <Stack.Screen name="Pricing" component={PublicInfoScreen} initialParams={{ page: 'pricing' }} options={{ title: "Pricing" }} />
    <Stack.Screen name="LandlordGuide" component={PublicInfoScreen} initialParams={{ page: 'landlordGuide' }} options={{ title: "Landlord Guide" }} />
    <Stack.Screen name="Privacy" component={PublicInfoScreen} initialParams={{ page: 'privacy' }} options={{ title: "Privacy" }} />
    <Stack.Screen name="Terms" component={PublicInfoScreen} initialParams={{ page: 'terms' }} options={{ title: "Terms" }} />
    <Stack.Screen name="NigeriaPage" component={PublicInfoScreen} initialParams={{ page: 'nigeria' }} options={{ title: "Nigeria" }} />
    <Stack.Screen name="AboutUs" component={AboutUsScreen} options={{ title: "About Amana RentalHub" }} />
    <Stack.Screen name="Support" component={SupportScreen} options={{ title: "Support" }} />
    <Stack.Screen name="FumigationCleaningCatalog" component={FumigationCleaningCatalogScreen} options={{ title: "Service Catalog" }} />
    <Stack.Screen name="NativeTools" component={NativeToolsScreen} options={{ title: "More Tools" }} />
    {commonInfoScreens()}
    <Stack.Screen name="MyDisputes" component={MyDisputesScreen} options={{ title: "My Disputes" }} />
    <Stack.Screen name="MyDamageReports" component={MyDamageReportsScreen} options={{ title: "Property Reports" }} />
    <Stack.Screen name="SubscribedProperties" component={SubscribedPropertiesScreen} options={{ title: "My Subscriptions" }} />
    <Stack.Screen name="Careers" component={CareersScreen} options={{ title: "Careers" }} />
    <Stack.Screen name="RecruitmentAdmin" component={RecruitmentAdminSearchScreen} options={{ title: "Recruitment Admin" }} />
    <Stack.Screen name="Interview" component={InterviewScreen} options={{ title: "Interview" }} />
    <Stack.Screen name="RecruitmentApplication" component={RecruitmentApplicationScreen} options={{ title: "Application" }} />
  </Stack.Navigator>); };

const StateAdminRoot = () => {  return (<Stack.Navigator screenOptions={screenOptions}>
    <Stack.Screen name="StateAdminDashboard" component={StateAdminDashboardSearchScreen} options={{ title: "State Admin" }} />
    <Stack.Screen name="AdminPropertyRequests" component={AdminPropertyRequestsScreen} options={{ title: 'Property Requests' }} />
    <Stack.Screen name="StateAdminFinance" component={StateAdminFinanceScreen} options={{ title: "Commissions & Withdrawals" }} />
    <Stack.Screen name="StateAdminMigrations" component={StateAdminMigrationsScreen} options={{ title: "Property Approvals" }} />
    <Stack.Screen name="AdminPropertyDetail" component={AdminPropertyDetailScreen} options={{ title: "Property Details" }} />
    {/* State admins had a narrower mobile surface than the web (which exposes users,
        transactions, oversight and calculator fees). Registered here so the dashboard
        board can reach them. */}
    <Stack.Screen name="AdminUsers" component={AdminUsersScreen} options={{ title: "Users" }} />
    <Stack.Screen name="AdminUserDetail" component={AdminUserDetailScreen} options={{ title: "User" }} />
    <Stack.Screen name="FinancialTransactions" component={FinancialTransactionsScreen} options={{ title: "Transactions" }} />
    <Stack.Screen name="AdminCompliance" component={AdminComplianceScreen} options={{ title: "Oversight" }} />
    <Stack.Screen name="RentCalculatorFeesAdmin" component={RentCalculatorFeesAdminScreen} options={{ title: "Calculator Fees" }} />
    <Stack.Screen name="AdminAppeals" component={AdminAppealsScreen} options={{ title: "Appeals" }} />
    <Stack.Screen name="RecruitmentAdmin" component={RecruitmentAdminSearchScreen} options={{ title: "Recruitment Admin" }} />
    <Stack.Screen name="AdminTransportationStateDashboard" component={AdminTransportationStateDashboardScreen} options={{ title: "State Transport" }} />
    <Stack.Screen name="AdminFumigationStateDashboard" component={AdminFumigationStateDashboardScreen} options={{ title: "State Fumigation" }} />
    <Stack.Screen name="TransportWorkspace" component={TransportWorkspaceScreen} options={{ title: "Transport Workspace" }} />
    <Stack.Screen name="ServiceBookings" component={ServiceBookingsScreen} options={{ title: "Service Bookings" }} />
    <Stack.Screen name="FumigationCompliance" component={FumigationComplianceScreen} options={{ title: "Safety Compliance" }} />
    <Stack.Screen name="PropertyList" component={PropertyListScreen} options={{ title: "Browse Properties" }} />
    <Stack.Screen name="PropertyDetail" component={PropertyDetailScreen} options={{ title: "Property Details" }} />
    <Stack.Screen name="LocationInfo" component={LocationInfoScreen} options={{ title: "Location" }} />
    <Stack.Screen name="VerifyCase" component={VerifyCaseScreen} options={{ title: "Verify Case" }} />
    <Stack.Screen name="Messages" component={MessagesScreen} />
    <Stack.Screen name="PaymentHistory" component={PaymentHistoryScreen} options={{ title: "Payment History" }} />
    <Stack.Screen name="Profile" component={ProfileScreen} />
    <Stack.Screen name="DevicesAndSessions" component={DevicesAndSessionsScreen} options={{ title: ui("Devices & sessions") }} />
    <Stack.Screen name="PrivacyData" component={PrivacyDataScreen} options={{ title: "My Personal Data" }} />
    <Stack.Screen name="Notifications" component={NotificationsScreen} />
    {commonVerificationScreens()}
    {commonAppealScreens()}
    {commonTenancyScreens()}
    <Stack.Screen name="TransportationBooking" component={TransportationBookingScreen} options={{ title: "Transportation" }} />
    <Stack.Screen name="TransportationBookings" component={TransportationBookingsScreen} options={{ title: "Bookings" }} />
    <Stack.Screen name="TransportationBookingDetail" component={TransportationBookingDetailScreen} options={{ title: "Booking Details" }} />
    <Stack.Screen name="TransportationPayment" component={TransportationPaymentScreen} options={{ title: "Transport Payment" }} />
    <Stack.Screen name="FumigationCleaningBooking" component={FumigationCleaningBookingScreen} options={{ title: "Fumigation & Cleaning" }} />
    <Stack.Screen name="FumigationCleaningBookings" component={FumigationCleaningBookingsScreen} options={{ title: "Bookings" }} />
    <Stack.Screen name="FumigationCleaningBookingDetail" component={FumigationCleaningBookingDetailScreen} options={{ title: "Booking Details" }} />
    <Stack.Screen name="FumigationCleaningPayment" component={FumigationCleaningPaymentScreen} options={{ title: "Payment" }} />

    <Stack.Screen name="Faq" component={PublicInfoScreen} initialParams={{ page: 'faq' }} options={{ title: "FAQ" }} />
    <Stack.Screen name="HowItWorks" component={PublicInfoScreen} initialParams={{ page: 'how' }} options={{ title: "How It Works" }} />
    <Stack.Screen name="Pricing" component={PublicInfoScreen} initialParams={{ page: 'pricing' }} options={{ title: "Pricing" }} />
    <Stack.Screen name="LandlordGuide" component={PublicInfoScreen} initialParams={{ page: 'landlordGuide' }} options={{ title: "Landlord Guide" }} />
    <Stack.Screen name="Privacy" component={PublicInfoScreen} initialParams={{ page: 'privacy' }} options={{ title: "Privacy" }} />
    <Stack.Screen name="Terms" component={PublicInfoScreen} initialParams={{ page: 'terms' }} options={{ title: "Terms" }} />
    <Stack.Screen name="NigeriaPage" component={PublicInfoScreen} initialParams={{ page: 'nigeria' }} options={{ title: "Nigeria" }} />
    <Stack.Screen name="AboutUs" component={AboutUsScreen} options={{ title: "About Amana RentalHub" }} />
    <Stack.Screen name="Support" component={SupportScreen} options={{ title: "Support" }} />
    <Stack.Screen name="FumigationCleaningCatalog" component={FumigationCleaningCatalogScreen} options={{ title: "Service Catalog" }} />
    <Stack.Screen name="NativeTools" component={NativeToolsScreen} options={{ title: "More Tools" }} />
    {commonInfoScreens()}
  </Stack.Navigator>); };

const RecruitmentAdminRoot = () => {  return (<Stack.Navigator screenOptions={screenOptions}>
    <Stack.Screen name="RecruitmentAdmin" component={RecruitmentAdminSearchScreen} options={{ title: "Recruitment Admin" }} />
    <Stack.Screen name="Profile" component={ProfileScreen} />
    <Stack.Screen name="DevicesAndSessions" component={DevicesAndSessionsScreen} options={{ title: ui("Devices & sessions") }} />
    <Stack.Screen name="PrivacyData" component={PrivacyDataScreen} options={{ title: "My Personal Data" }} />
    <Stack.Screen name="Messages" component={MessagesScreen} />
    <Stack.Screen name="Notifications" component={NotificationsScreen} />
    <Stack.Screen name="Careers" component={CareersScreen} options={{ title: "Careers" }} />
    <Stack.Screen name="Interview" component={InterviewScreen} options={{ title: "Interview" }} />
    <Stack.Screen name="RecruitmentApplication" component={RecruitmentApplicationScreen} options={{ title: "Application" }} />
    {commonVerificationScreens()}
    {commonAppealScreens()}
    {commonTenancyScreens()}
    {commonInfoScreens()}
  </Stack.Navigator>); };

const MarketingAgentRoot = () => { useInterfaceLanguage(); return (<Stack.Navigator screenOptions={screenOptions}>
    <Stack.Screen name="MarketingAgentDashboard" component={MarketingAgentDashboardSearchScreen} options={{ title: ui("Marketing Dashboard") }} />
    {/* Field capture: the backend attributes the response to the signed-in
        marketing agent, so this is how the role actually earns. */}
    <Stack.Screen name="PublicSurvey" component={PublicSurveyScreen} options={{ title: ui("Conduct Survey") }} />
    <Stack.Screen name="PropertyList" component={PropertyListScreen} options={{ title: ui("Property Market") }} />
    <Stack.Screen name="PropertyDetail" component={PropertyDetailScreen} options={{ title: ui("Property Details") }} />
    <Stack.Screen name="PropertyAlertRequest" component={PropertyAlertRequestScreen} options={{ title: ui("Submit Request") }} />
    <Stack.Screen name="LocationInfo" component={LocationInfoScreen} options={{ title: ui("Location") }} />
    <Stack.Screen name="Messages" component={MessagesScreen} />
    <Stack.Screen name="Notifications" component={NotificationsScreen} />
    <Stack.Screen name="Support" component={SupportScreen} options={{ title: ui("Support") }} />
    <Stack.Screen name="Profile" component={ProfileScreen} />
    <Stack.Screen name="DevicesAndSessions" component={DevicesAndSessionsScreen} options={{ title: ui("Devices & sessions") }} />
    <Stack.Screen name="PrivacyData" component={PrivacyDataScreen} options={{ title: ui("My Personal Data") }} />
    {commonVerificationScreens()}
    {commonAppealScreens()}
    {commonInfoScreens()}
  </Stack.Navigator>); };

const ZonalAdminRoot = () => {  return (<Stack.Navigator screenOptions={screenOptions}>
    <Stack.Screen name="ZonalDashboard" component={ZonalDashboardSearchScreen} options={{ title: "Zone Overview" }} />
    <Stack.Screen name="ZonalList" component={ZonalListScreen} options={{ title: "Zone Records" }} />
    <Stack.Screen name="Messages" component={MessagesScreen} />
    <Stack.Screen name="Notifications" component={NotificationsScreen} />
    <Stack.Screen name="Profile" component={ProfileScreen} />
    <Stack.Screen name="DevicesAndSessions" component={DevicesAndSessionsScreen} options={{ title: ui("Devices & sessions") }} />
    <Stack.Screen name="PrivacyData" component={PrivacyDataScreen} options={{ title: "My Personal Data" }} />
    <Stack.Screen name="PropertyList" component={PropertyListScreen} options={{ title: ui("Browse Properties") }} />
    <Stack.Screen name="PropertyDetail" component={PropertyDetailScreen} options={{ title: ui("Property Details") }} />
    <Stack.Screen name="PropertyAlertRequest" component={PropertyAlertRequestScreen} options={{ title: ui("Submit Request") }} />
    <Stack.Screen name="LocationInfo" component={LocationInfoScreen} options={{ title: ui("Location") }} />
    {commonVerificationScreens()}
    {commonAppealScreens()}
    {commonInfoScreens()}
  </Stack.Navigator>); };

// Audit item 6: an unrecognised user_type must never silently land on
// another role's dashboard (previously TenantRoot, which then fired landlord
// stats calls). Show a safe holding screen with Profile (where MFA/account
// issues are resolved) and sign-out instead.
const UnknownRoleScreen = ({ navigation }) => {
  useInterfaceLanguage();
  const { logout } = useContext(AuthContext);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: colors.surface || colors.white }}>
      <AppText accessibilityRole="header" style={{ fontFamily: typography.bold, fontSize: typeScale.xl, color: colors.ink, textAlign: 'center', marginBottom: 12 }}>
        {ui('We could not load your dashboard')}
      </AppText>
      <AppText style={{ color: colors.muted, textAlign: 'center', marginBottom: 24 }}>
        {ui('Your account type is not recognised yet. Please check your profile, or sign out and sign in again. If this continues, contact support.')}
      </AppText>
      <TouchableOpacity
        accessibilityRole="button"
        onPress={() => navigation.navigate('Profile')}
        style={{ backgroundColor: colors.blue, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 24, marginBottom: 12 }}>
        <AppText style={{ color: colors.white, fontFamily: typography.semibold }}>{ui('Open profile')}</AppText>
      </TouchableOpacity>
      <TouchableOpacity
        accessibilityRole="button"
        onPress={() => logout()}
        style={{ borderColor: colors.border, borderWidth: 1, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 24 }}>
        <AppText style={{ color: colors.ink, fontFamily: typography.semibold }}>{ui('Sign out')}</AppText>
      </TouchableOpacity>
    </View>
  );
};

const UnknownRoleRoot = () => { useInterfaceLanguage(); return (<Stack.Navigator screenOptions={screenOptions}>
    <Stack.Screen name="UnknownRole" component={UnknownRoleScreen} options={{ headerShown: false }} />
    <Stack.Screen name="Profile" component={ProfileScreen} />
    <Stack.Screen name="DevicesAndSessions" component={DevicesAndSessionsScreen} options={{ title: ui("Devices & sessions") }} />
    <Stack.Screen name="Notifications" component={NotificationsScreen} />
    <Stack.Screen name="PrivacyData" component={PrivacyDataScreen} options={{ title: "My Personal Data" }} />
    {commonVerificationScreens()}
    {commonInfoScreens()}
  </Stack.Navigator>); };

const RoleRouter = ({ userType }) => {
  useInterfaceLanguage();
  const normalizedUserType = String(userType || '').trim().toLowerCase();

  switch (normalizedUserType) {
    case 'tenant':
    case 'user':
      return <TenantRoot />;
    case 'landlord':
      return <LandlordRoot />;
    case 'agent':
      return <AgentRoot />;
    case 'lawyer':
      return <LawyerRoot />;
    case 'state_lawyer':
      return <LawyerRoot initialRouteName="StateLawyerDashboard" />;
    case 'zonal_lawyer':
      return <LawyerRoot initialRouteName="ZonalLawyerDashboard" />;
    case 'super_lawyer':
      return <LawyerRoot initialRouteName="SuperLawyerDashboard" />;
    case 'admin':
    case 'lga_admin':
      return <AdminRoot />;
    case 'super_admin':
      return <SuperAdminRoot />;
    case 'super_transportation_admin':
      return <SuperAdminRoot initialRouteName="SuperAdminTransportationDashboard" />;
    case 'super_fumigation_admin':
      return <SuperAdminRoot initialRouteName="SuperAdminFumigationDashboard" />;
    case 'financial_admin':
      return <FinancialAdminRoot />;
    case 'lga_financial_admin':
      return <FinancialAdminRoot initialRouteName="LgaFinancialAdminDashboard" />;
    case 'super_financial_admin':
      return <FinancialAdminRoot initialRouteName="SuperFinancialAdminDashboard" />;
    case 'zonal_financial_admin':
      return <FinancialAdminRoot initialRouteName="ZonalFinancialAdminDashboard" />;
    case 'state_admin':
    case 'state_financial_admin':
      return <StateAdminRoot />;
    case 'lga_support_admin':
    case 'state_support_admin':
    case 'super_support_admin':
      return <ServiceAdminRoot canReviewPropertyRequests />;
    case 'zonal_support_admin':
    case 'transportation_admin':
    case 'lga_transportation_admin':
    case 'state_transportation_admin':
    case 'zonal_transportation_admin':
    case 'fumigation_admin':
    case 'lga_fumigation_admin':
    case 'state_fumigation_admin':
    case 'zonal_fumigation_admin':
      return <ServiceAdminRoot />;
    case 'recruitment_admin':
      return <RecruitmentAdminRoot />;
    case 'marketing_agent':
      return <MarketingAgentRoot />;
    case 'zonal_admin':
      return <ZonalAdminRoot />;
    default:
      return <UnknownRoleRoot />;
  }
};


// Restored navigation must never strand the user on a dead screen: unknown
// routes (removed in an update, or from another role's navigator) discard
// the whole saved state, and detail/payment/token/survey tops that need
// live params are popped back to the dashboard underneath.
const KNOWN_ROUTE_NAMES = new Set(
  'AboutUs AcceptAgentInvite AcceptLawyerInvite ActivityFeed AddProperty AdminAccounts AdminAgentAssignments AdminAppeals AdminApplicationDetail AdminApplications AdminCompliance AdminConduct AdminDashboard AdminEvidenceVerifications AdminFumigationDashboard AdminFumigationStateDashboard AdminInspections AdminLawyerInvites AdminLedger AdminMonitor AdminPool AdminProperties AdminPropertyDetail AdminPropertyRequests AdminSupportDashboard AdminTransportationDashboard AdminTransportationStateDashboard AdminUserDetail AdminUsers AdminVerifications AgentCommissionAdmin AgentDashboard AgentEarnings AgentWithdrawals AllActivity AppealCreate ApplicationDetail Applications AreaInfo Assistance AssistedRegistration Careers Cases ContactWidget ContentModeration CourtBundle DashboardTab DevicesAndSessions DiasporaDesk DisputeDetails EmailTemplateEditor Faq FinanceStateAdmins FinancialAdminDashboard FinancialCommissions FinancialControls FinancialRevenueReport FinancialTransactions FinancialWithdrawals ForgotPassword FumigationCleaningBooking FumigationCleaningBookingDetail FumigationCleaningBookings FumigationCleaningCatalog FumigationCleaningPayment FumigationCompliance FumigationLiveTracking Home HomeTab HowItWorks InternalLawyerDirectory Interview LandlordGuide LawyerDashboard LawyersDirectory LegalSupport LgaFinancialAdminDashboard LocationInfo LocationInfoLga Login MainTabs MarketingAgentDashboard MarketingBuilder MarketingOps Messages ModerationHub MyAppeals MyDamageReports MyDisputes MyProperties MyStaffIdentity NativeTools NigeriaPage Notifications PayRentOnBehalf PaymentHistory PlatformRatings Pricing Privacy PrivacyData Profile ProfileTab PropertyAlertRequest PropertyDetail PropertyList PropertyProtection PublicInfo PublicSurvey RecruitmentAdmin RecruitmentApplication RefundRequest RefundRequests Register RegistrationPayment RentCalculator RentCalculatorFeesAdmin RentSavingsAdmin RentSavingsDashboard RentSavingsSetupFees RequestRentHelp ResetPassword SavedProperties SavingsGoalCreate SavingsGoalDetail SavingsGoalList SecurityDevices SeoTools ServiceBookings ServiceOperationsDashboard ServiceTrackingCentre Settings StaffIdentityManagement StateAdminDashboard StateAdminFinance StateAdminMigrations StateLawyerDashboard StateMigration Subscribe SubscribedProperties SuperAdminDashboard SuperAdminFumigationDashboard SuperAdminSeo SuperAdminSeoNested SuperAdminSupportGovernance SuperAdminTransportationDashboard SuperFinancialAdminDashboard SuperLawyerDashboard Support SupportLanguage SupportTicketDetail SupportTickets Survey SurveyAnalytics TenancyAgreementDetail TenancyAgreements Terms TourAnalytics TransportWorkspace TransportationBooking TransportationBookingDetail TransportationBookings TransportationLiveTracking TransportationPayment UnknownRole VerificationStatus VerifyCase VerifyCaseAlias VerifyEmail VerifyEmailAuthToken VerifyEmailToken VerifyPhone VerifyStaff VerifyStaffDetail VoiceMonitor Welcome WhatsAppBot WhatsAppSupport WhatsappMarketing ZonalDashboard ZonalFinancialAdminDashboard ZonalLawyerDashboard ZonalList'.split(' ')
);
// The compulsory Survey screen reloads its state from the server (plus
// the on-device answers draft), so a restored Survey top safely resumes
// the gate where the user stopped; popping it to the dashboard was a
// gate bypass after process death. PublicSurvey still pops.
const RISKY_RESTORED_TOP = /(Detail|Payment|Token|Checkout|Verify)/;
const sanitizeRestoredNavState = (state) => {
  if (!state || !Array.isArray(state.routes) || !state.routes.length) return undefined;
  const routes = [];
  for (const route of state.routes) {
    if (!route || !KNOWN_ROUTE_NAMES.has(route.name)) return undefined;
    const nextRoute = { ...route };
    if (route.state) {
      const nested = sanitizeRestoredNavState(route.state);
      if (nested) nextRoute.state = nested;
      else delete nextRoute.state;
      // Tenant/landlord cold start lands on Dashboard, never Explore, even
      // when the saved tab was Explore.
      if (route.name === 'MainTabs' && nextRoute.state) {
        const tabRoutes = nextRoute.state.routes || [];
        const focused = tabRoutes[nextRoute.state.index ?? tabRoutes.length - 1];
        if (focused?.name === 'HomeTab') {
          const dashboardIndex = tabRoutes.findIndex((tab) => tab.name === 'DashboardTab');
          if (dashboardIndex >= 0) nextRoute.state = { ...nextRoute.state, index: dashboardIndex };
        }
      }
    }
    routes.push(nextRoute);
  }
  while (
    routes.length > 1 &&
    (RISKY_RESTORED_TOP.test(routes[routes.length - 1].name) ||
      routes[routes.length - 1].name === 'PublicSurvey')
  ) {
    routes.pop();
  }
  const index = Math.min(
    Math.max(0, Number.isInteger(state.index) ? state.index : routes.length - 1),
    routes.length - 1
  );
  return { ...state, routes, index };
};

const NAV_STATE_VERSION = 1;
const NAV_STATE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const navStateKey = (user) =>
  user?.id && user?.user_type
    ? `rentalhub.navState.v1:${encodeURIComponent(String(user.id))}:${encodeURIComponent(String(user.user_type).trim().toLowerCase())}`
    : null;

const AppNavigator = () => {
  useInterfaceLanguage();
  const { isAuthenticated, user } = useContext(AuthContext);
  // Audit item 6: restore the last navigation state for THIS user + role
  // only. `navStateReady` holds the splash until the (fast, local) read
  // finishes so the container never mounts twice with different states.
  const persistNavState =
    isAuthenticated && !user?.registration_payment_required
      ? navStateKey(user)
      : null;
  const [initialNavState, setInitialNavState] = useState(undefined);
  const [navStateReady, setNavStateReady] = useState(() => !persistNavState);
  const navSaveTimerRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    setNavStateReady(false);
    setInitialNavState(undefined);
    if (!persistNavState) {
      setNavStateReady(true);
      return undefined;
    }
    (async () => {
      try {
        // A deep/payment-return link must win over a restored stack.
        // Time-boxed: navStateReady holds a full-screen splash, so a
        // stalled storage/link read must not hang the app on it.
        const [raw, initialUrl] = await Promise.race([
          Promise.all([
            AsyncStorage.getItem(persistNavState),
            Linking.getInitialURL().catch(() => null),
          ]),
          new Promise((resolve) => setTimeout(() => resolve([null, null]), 3000)),
        ]);
        if (!cancelled && raw && !initialUrl) {
          const parsed = JSON.parse(raw);
          const fresh =
            parsed?.version === NAV_STATE_VERSION &&
            parsed?.state &&
            Date.now() - Number(parsed.savedAt || 0) < NAV_STATE_MAX_AGE_MS;
          if (fresh) setInitialNavState(sanitizeRestoredNavState(parsed.state));
        }
      } catch {
        // Corrupt/unreadable saved state: start from the role dashboard.
      } finally {
        if (!cancelled) setNavStateReady(true);
      }
    })();
    return () => { cancelled = true; };
  }, [persistNavState]);

  const handleNavStateChange = (state) => {
    if (!persistNavState || !state) return;
    if (navSaveTimerRef.current) clearTimeout(navSaveTimerRef.current);
    navSaveTimerRef.current = setTimeout(() => {
      try {
        // JSON round-trip drops functions/non-serializable params.
        const raw = JSON.stringify({
          version: NAV_STATE_VERSION,
          savedAt: Date.now(),
          state: JSON.parse(JSON.stringify(state)),
        });
        if (raw.length <= 256 * 1024) {
          AsyncStorage.setItem(persistNavState, raw).catch(() => {});
        }
      } catch {
        // Persistence is best-effort; navigation itself is unaffected.
      }
    }, 400);
  };

  useEffect(() => {
    let recovering = false;

    const openDestination = (destination) => {
      if (!destination?.name || !navigationRef.isReady()) return;
      navigationRef.navigate(destination.name, destination.params);
    };

    const recoverFromUrl = async (url) => {
      if (!url || !isLikelyPaymentReturnUrl(url) || recovering) return;
      recovering = true;
      try {
        const result = await recoverPayment({ url });
        if (result.handled && result.success) {
          Toast.show({ type: 'success', text1: ui("Payment verified") });
          openDestination(result.destination);
        }
      } catch {
        // Recovery is best-effort; payment screens still expose refresh/retry paths.
      } finally {
        recovering = false;
      }
    };

    const recoverPendingOnResume = async () => {
      if (recovering) return;
      const pending = await getPendingPayment();
      if (!pending?.reference) return;

      recovering = true;
      try {
        const result = await recoverPayment({ reference: pending.reference, fallbackFlow: pending.flow });
        if (result.handled && result.success) {
          Toast.show({ type: 'success', text1: ui("Payment verified") });
          openDestination(result.destination);
        }
      } catch {
        // Keep the pending payment for a later retry.
      } finally {
        recovering = false;
      }
    };

    Linking.getInitialURL().then(recoverFromUrl).catch(() => {});
    const linkingSubscription = Linking.addEventListener('url', ({ url }) => recoverFromUrl(url));
    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        recoverPendingOnResume();
      }
    });

    return () => {
      linkingSubscription?.remove?.();
      appStateSubscription?.remove?.();
    };
  }, []);

  useEffect(() => {
    const onBackPress = () => {
      if (navigationRef.isReady() && navigationRef.canGoBack()) {
        navigationRef.goBack();
        return true;
      }
      return false;
    };
    const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => subscription.remove();
  }, []);

  if (!navStateReady) {
    // Plain navy continuity only: AppContent already showed the one
    // splash, so nav-state restoration must not mount a second one.
    return <View style={{ flex: 1, backgroundColor: colors.navy }} />;
  }

  return (
    <NavigationContainer
      // Keying on user + role forces a brand-new navigator on sign-in,
      // sign-out, impersonation and role change, so no stale stack from
      // another account/role can remain on screen or be restored.
      key={persistNavState || (isAuthenticated ? 'authenticated' : 'guest')}
      ref={navigationRef}
      linking={linkingConfig}
      initialState={initialNavState}
      onStateChange={handleNavStateChange}
      fallback={<View style={{ flex: 1, backgroundColor: colors.navy }} />}>
      {isAuthenticated ? user?.registration_payment_required ? <Stack.Navigator screenOptions={{headerShown:false}}><Stack.Screen name="RegistrationPayment" component={RegistrationPaymentScreen}/></Stack.Navigator> : <RoleRouter userType={user?.user_type} /> : <GuestStack />}
    </NavigationContainer>
  );
};

export default AppNavigator;
