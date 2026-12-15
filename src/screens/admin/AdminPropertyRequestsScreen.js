import React, { useContext } from 'react';
import { AuthContext } from '../../context/AuthContext';
import PropertyRequestWorkflowSection from '../../components/admin/PropertyRequestWorkflowSection';
import { DashboardScreen } from '../../components/dashboard/DashboardKit';

const AdminPropertyRequestsScreen = () => {
  const { user } = useContext(AuthContext);
  const reviewRequests = ['super_admin', 'super_support_admin', 'state_support_admin', 'lga_support_admin']
    .includes(user?.user_type);

  return (
    <DashboardScreen>
      <PropertyRequestWorkflowSection mode={reviewRequests ? 'support' : 'state'} />
    </DashboardScreen>
  );
};

export default AdminPropertyRequestsScreen;
