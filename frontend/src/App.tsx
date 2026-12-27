import { t } from './i18n';
import { lazy, Suspense, type ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes, useParams } from "react-router-dom";
import { AppLayout } from "./app/AppLayout";
import { ProtectedRoute } from "./app/ProtectedRoute";
import { canOpenView, viewPath, viewSegments, type ProjectView } from "./app/paths";
import { LoginPage } from "./features/auth/LoginPage";
import { ProjectsPage } from "./features/projects/ProjectsPage";
import { CompanyLayout } from "./app/CompanyLayout";
import { EstimationPage } from "./features/estimation/EstimationPage";
import { ManagementPage } from "./features/management/ManagementPage";
import { BuildingsPage } from "./features/buildings/BuildingsPage";
import { ReportsPage } from "./features/reports/ReportsPage";
import { AttendancePage } from "./features/attendance/AttendancePage";
import { ScanPage } from "./features/attendance/ScanPage";
import { AlertsPage } from "./features/alerts/AlertsPage";
import { PayrollPage } from "./features/payroll/PayrollPage";
import { PlansPage } from "./features/plans/PlansPage";
import { PrintReport } from "./features/reports/PrintReport";
import { TeamPage } from "./features/accounts/TeamPage";
import { CompaniesPage } from "./features/admin/CompaniesPage";
import { CompanyPage } from "./features/admin/CompanyPage";
import { HelpChat } from "./features/help/HelpChat";
import { useAuthStore } from "./store/authStore";
import { useProjects } from "./hooks/useProjects";
import { ErrorState, LoadingState } from "./components/ui/QueryState";

// The 3D page brings the three.js library with it, so it is loaded only when it is opened.
const ModelPage = lazy(() => import("./features/model/ModelPage"));

const projectPages: Record<ProjectView, () => ReactNode> = {
  buildings: () => <BuildingsPage />,
  model: () => <Suspense fallback={<LoadingState label={t('Loading the 3D page…')} />}><ModelPage /></Suspense>,
  estimation: () => <EstimationPage />,
  management: () => <ManagementPage />,
  reports: () => <ReportsPage />,
  plans: () => <PlansPage />,
  attendance: () => <AttendancePage />,
  alerts: () => <AlertsPage />,
};

/** /estimate, /management ... without a project id: open the first project, or show the page's empty state. */
function FirstProjectRedirect({ view }: { view: ProjectView }) {
  const projects = useProjects();
  if (projects.isPending) return <LoadingState />;
  if (projects.isError) return <ErrorState error={projects.error} onRetry={() => void projects.refetch()} />;
  const first = projects.data[0];
  return first ? <Navigate to={viewPath(view, first.id)} replace /> : <ProjectPage view={view} />;
}

const projectViews = Object.keys(viewSegments) as ProjectView[];

/** A project page, or the reports when this user can't open it. */
function ProjectPage({ view }: { view: ProjectView }) {
  const role = useAuthStore((state) => state.user?.role);
  const { projectId } = useParams();
  return canOpenView(view, role) ? <>{projectPages[view]()}</> : <Navigate to={viewPath("reports", projectId)} replace />;
}

/** The platform admin starts on the Companies page; everyone else on All projects. */
function HomePage() {
  const role = useAuthStore((state) => state.user?.role);
  return role === "ADMIN" ? <Navigate to="/admin" replace /> : <ProjectsPage />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        {/* Company pages without the sidebar: All projects (after login), Team and Payroll */}
        <Route
          element={
            <ProtectedRoute>
              <CompanyLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<HomePage />} />
          <Route path="team" element={<TeamPage />} />
          <Route path="payroll" element={<PayrollPage />} />
        </Route>
        {/* Inside a project (and the platform admin pages): with the sidebar */}
        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route path="admin" element={<CompaniesPage />} />
          <Route path="admin/companies/:companyId" element={<CompanyPage />} />
          {projectViews.map((view) => (
            <Route key={view} path={`projects/:projectId/${viewSegments[view]}`} element={<ProjectPage view={view} />} />
          ))}
          {projectViews.map((view) => (
            <Route key={`${view}-first`} path={viewSegments[view]} element={<FirstProjectRedirect view={view} />} />
          ))}
          {/* One building's stages ('site' = the site works) */}
          <Route path="projects/:projectId/management/:buildingId" element={<ProjectPage view="management" />} />
          <Route path="projects/:projectId" element={<Navigate to="management" replace />} />
        </Route>
        {/* The project report as pages to print or save as PDF */}
        <Route path="/projects/:projectId/reports/print" element={<ProtectedRoute><PrintReport /></ProtectedRoute>} />
        {/* Opened by scanning the QR code on the site */}
        <Route path="/attendance/:code" element={<ProtectedRoute><ScanPage /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <HelpChat />
    </BrowserRouter>
  );
}
