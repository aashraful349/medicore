import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { AdminLayout } from '@/layouts/AdminLayout';
import { AuthLayout } from '@/layouts/AuthLayout';
import { DoctorLayout } from '@/layouts/DoctorLayout';
import { LabReviewerLayout } from '@/layouts/LabReviewerLayout';
import { LabTechnicianLayout } from '@/layouts/LabTechnicianLayout';
import { PatientLayout } from '@/layouts/PatientLayout';
import { ReceptionistLayout } from '@/layouts/ReceptionistLayout';
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';
import { AppointmentDetailPage } from '@/pages/common/AppointmentDetailPage';
import { AppointmentsDirectoryPage } from '@/pages/common/AppointmentsDirectoryPage';
import { LiveQueuePage } from '@/pages/common/LiveQueuePage';
import { BranchDetailPage } from '@/pages/admin/BranchDetailPage';
import { BranchesDirectoryPage } from '@/pages/admin/BranchesDirectoryPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { DoctorDetailPage } from '@/pages/common/DoctorDetailPage';
import { DoctorsDirectoryPage } from '@/pages/common/DoctorsDirectoryPage';
import { PatientDetailPage } from '@/pages/common/PatientDetailPage';
import { PatientsDirectoryPage } from '@/pages/common/PatientsDirectoryPage';
import { ProfilePage } from '@/pages/common/ProfilePage';
import { SectionPlaceholderPage } from '@/pages/common/SectionPlaceholderPage';
import { NotFoundPage, UnauthorizedPage } from '@/pages/common/StatusPages';
import { DoctorDashboardPage } from '@/pages/doctor/DoctorDashboardPage';
import { DoctorSelfSchedulePage } from '@/pages/doctor/DoctorSelfSchedulePage';
import { LabReviewerDashboardPage } from '@/pages/laboratory/LabReviewerDashboardPage';
import { LabTechnicianDashboardPage } from '@/pages/laboratory/LabTechnicianDashboardPage';
import { PatientDashboardPage } from '@/pages/patient/PatientDashboardPage';
import { PatientQueueStatusPage } from '@/pages/patient/PatientQueueStatusPage';
import { PatientSelfProfilePage } from '@/pages/patient/PatientSelfProfilePage';
import { ReceptionistDashboardPage } from '@/pages/receptionist/ReceptionistDashboardPage';
import { ProtectedRoute, PublicOnlyRoute } from '@/routes/ProtectedRoute';
import { ROLE_DEFAULT_ROUTES } from '@/types/auth.types';

function RootRedirect() {
  const { user, isAuthenticated } = useAuth();
  if (isAuthenticated && user) {
    return <Navigate to={ROLE_DEFAULT_ROUTES[user.role]} replace />;
  }
  return <Navigate to="/login" replace />;
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<RootRedirect />} />

        {/* Public Auth Routes */}
        <Route element={<PublicOnlyRoute />}>
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>
        </Route>

        {/* Patient Portal */}
        <Route element={<ProtectedRoute allowedRoles={['PATIENT']} />}>
          <Route path="/patient" element={<PatientLayout />}>
            <Route path="dashboard" element={<PatientDashboardPage />} />
            <Route path="medical-profile" element={<PatientSelfProfilePage />} />
            <Route path="doctors" element={<DoctorsDirectoryPage />} />
            <Route path="doctors/:doctorId" element={<DoctorDetailPage />} />
            <Route path="appointments" element={<AppointmentsDirectoryPage />} />
            <Route path="appointments/:appointmentId" element={<AppointmentDetailPage />} />
            <Route path="queue" element={<PatientQueueStatusPage />} />
            <Route
              path="reports"
              element={<SectionPlaceholderPage title="Lab Reports" description="View and download published diagnostic reports." />}
            />
            <Route
              path="billing"
              element={<SectionPlaceholderPage title="Billing & Receipts" description="View invoices, pay online, and download receipts." />}
            />
            <Route path="profile" element={<ProfilePage />} />
          </Route>
        </Route>

        {/* Receptionist Workspace */}
        <Route element={<ProtectedRoute allowedRoles={['RECEPTIONIST']} />}>
          <Route path="/receptionist" element={<ReceptionistLayout />}>
            <Route path="dashboard" element={<ReceptionistDashboardPage />} />
            <Route path="patients" element={<PatientsDirectoryPage />} />
            <Route path="patients/:patientId" element={<PatientDetailPage />} />
            <Route path="doctors" element={<DoctorsDirectoryPage />} />
            <Route path="doctors/:doctorId" element={<DoctorDetailPage />} />
            <Route path="appointments" element={<AppointmentsDirectoryPage />} />
            <Route path="appointments/:appointmentId" element={<AppointmentDetailPage />} />
            <Route path="queue" element={<PatientQueueStatusPage />} />
            <Route path="queues" element={<LiveQueuePage />} />
            <Route
              path="billing"
              element={<SectionPlaceholderPage title="Billing & Invoices" description="Generate invoices, record partial payments, and request refunds." />}
            />
            <Route path="profile" element={<ProfilePage />} />
          </Route>
        </Route>

        {/* Doctor Workspace */}
        <Route element={<ProtectedRoute allowedRoles={['DOCTOR']} />}>
          <Route path="/doctor" element={<DoctorLayout />}>
            <Route path="dashboard" element={<DoctorDashboardPage />} />
            <Route path="schedule" element={<DoctorSelfSchedulePage />} />
            <Route path="appointments" element={<AppointmentsDirectoryPage />} />
            <Route path="appointments/:appointmentId" element={<AppointmentDetailPage />} />
            <Route path="queue" element={<LiveQueuePage />} />
            <Route path="patients" element={<PatientsDirectoryPage />} />
            <Route path="patients/:patientId" element={<PatientDetailPage />} />
            <Route
              path="diagnostics"
              element={<SectionPlaceholderPage title="Diagnostic Orders" description="Order lab tests and review published patient reports." />}
            />
            <Route path="profile" element={<ProfilePage />} />
          </Route>
        </Route>

        {/* Laboratory Technician & Reviewer Workspaces */}
        <Route element={<ProtectedRoute allowedRoles={['LAB_TECHNICIAN']} />}>
          <Route path="/laboratory" element={<LabTechnicianLayout />}>
            <Route path="technician" element={<LabTechnicianDashboardPage />} />
            <Route
              path="samples"
              element={<SectionPlaceholderPage title="Sample Queue" description="Collect samples and update processing statuses." />}
            />
            <Route
              path="drafts"
              element={<SectionPlaceholderPage title="Draft Reports" description="Enter results, attach files, and submit reports for review." />}
            />
            <Route path="profile" element={<ProfilePage />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute allowedRoles={['LAB_REVIEWER']} />}>
          <Route path="/laboratory" element={<LabReviewerLayout />}>
            <Route path="reviewer" element={<LabReviewerDashboardPage />} />
            <Route
              path="approvals"
              element={<SectionPlaceholderPage title="Pending Approvals" description="Approve, reject, or request revisions on submitted reports." />}
            />
            <Route
              path="published"
              element={<SectionPlaceholderPage title="Published Reports" description="Audit released diagnostic reports." />}
            />
            <Route path="reviewer-profile" element={<ProfilePage />} />
          </Route>
        </Route>

        {/* Administrator Workspace */}
        <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route path="dashboard" element={<AdminDashboardPage />} />
            <Route path="branches" element={<BranchesDirectoryPage />} />
            <Route path="branches/:branchId" element={<BranchDetailPage />} />
            <Route path="patients" element={<PatientsDirectoryPage />} />
            <Route path="patients/:patientId" element={<PatientDetailPage />} />
            <Route path="staff" element={<DoctorsDirectoryPage />} />
            <Route path="staff/:doctorId" element={<DoctorDetailPage />} />
            <Route
              path="analytics"
              element={<SectionPlaceholderPage title="Analytics" description="Explore branch, revenue, diagnostic, and doctor analytics." />}
            />
            <Route
              path="audit-logs"
              element={<SectionPlaceholderPage title="Audit Logs" description="Inspect immutable system audit trails." />}
            />
            <Route path="profile" element={<ProfilePage />} />
          </Route>
        </Route>

        <Route path="/unauthorized" element={<UnauthorizedPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
