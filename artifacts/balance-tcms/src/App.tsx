import { Switch, Route, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { LanguageProvider } from "@/lib/i18n";
import { AppShell } from "@/components/AppShell";
import { useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import React, { useEffect } from "react";

import Login from "@/pages/login";
import Dashboard from "@/pages/dashboard";
import Employees from "@/pages/employees";
import EmployeeProfile from "@/pages/employee-profile";
import TrainingPlans from "@/pages/training-plans";
import TrainingSessions from "@/pages/training-sessions";
import Exams from "@/pages/exams";
import Competencies from "@/pages/competencies";
import Certificates from "@/pages/certificates";
import CertificateView from "@/pages/certificate-view";
import Settings from "@/pages/settings";
import Verify from "@/pages/verify";
import VideoLibrary from "@/pages/video-library";
import MyVideos from "@/pages/my-videos";
import VideoCompliance from "@/pages/video-compliance";
import Sops from "@/pages/sops";
import MySops from "@/pages/my-sops";
import CompetencyMatrix from "@/pages/competency-matrix";
import GapAnalysis from "@/pages/gap-analysis";
import AuthorizedTasks from "@/pages/authorized-tasks";
import Onboarding from "@/pages/onboarding";
import Knowledge from "@/pages/knowledge";
import Corrective from "@/pages/corrective";
import Effectiveness from "@/pages/effectiveness";
import Notifications from "@/pages/notifications";
import PlatformOwner from "@/pages/platform";
import MasterDepartments from "@/pages/master-departments";
import MasterBranches from "@/pages/master-branches";
import MasterJobTitles from "@/pages/master-job-titles";
import UsersPage from "@/pages/users";
import RolesPermissionsPage from "@/pages/roles-permissions";
import AuditTrailPage from "@/pages/audit-trail";
import { LockedScreen } from "@/components/LockedScreen";
import PortalShell from "@/components/PortalShell";
import PortalDashboard from "@/pages/portal/dashboard";
import PortalVideos from "@/pages/portal/videos";
import PortalCertificates from "@/pages/portal/certificates";
import PortalNotifications from "@/pages/portal/notifications";
import PortalProfile from "@/pages/portal/profile";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    }
  }
});

function AuthGate({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useLocation();
  const { data: user, isLoading, error } = useGetMe({
    query: { retry: false, queryKey: getGetMeQueryKey() }
  });
  const [licenseStatus, setLicenseStatus] = React.useState<"unknown" | "active" | "locked">("unknown");

  useEffect(() => {
    void fetch("/api/license/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => setLicenseStatus(s?.status === "locked" ? "locked" : "active"))
      .catch(() => setLicenseStatus("active"));
  }, []);

  useEffect(() => {
    if (!isLoading && (error || !user)) {
      setLocation("/login");
    }
  }, [user, isLoading, error, setLocation]);

  // Force Employee accounts into the portal area; never let them touch admin routes.
  useEffect(() => {
    if (user && (user as any).role === "Employee" && !location.startsWith("/portal")) {
      setLocation("/portal");
    }
  }, [user, location, setLocation]);

  if (isLoading || licenseStatus === "unknown") return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  if (!user) return null;
  // While locked, only the Platform Owner reaches the app shell.
  if (licenseStatus === "locked" && user.role !== "Platform Owner") {
    return <LockedScreen />;
  }

  return <>{children}</>;
}

const NotFound = () => <div className="p-8 flex items-center justify-center text-lg text-muted-foreground">404 - Not Found</div>;

function PortalRoutes() {
  return (
    <PortalShell>
      <Switch>
        <Route path="/portal" component={PortalDashboard} />
        <Route path="/portal/videos" component={PortalVideos} />
        <Route path="/portal/certificates" component={PortalCertificates} />
        <Route path="/portal/certificates/:id" component={CertificateView} />
        <Route path="/portal/notifications" component={PortalNotifications} />
        <Route path="/portal/profile" component={PortalProfile} />
        <Route component={NotFound} />
      </Switch>
    </PortalShell>
  );
}

function ProtectedRoutes() {
  const { data: user } = useGetMe({ query: { retry: false, queryKey: getGetMeQueryKey() } });
  if ((user as any)?.role === "Employee") return <PortalRoutes />;
  return (
    <AppShell>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/employees" component={Employees} />
        <Route path="/employees/:id" component={EmployeeProfile} />
        <Route path="/training-plans" component={TrainingPlans} />
        <Route path="/training-sessions" component={TrainingSessions} />
        <Route path="/exams" component={Exams} />
        <Route path="/competencies" component={Competencies} />
        <Route path="/certificates" component={Certificates} />
        <Route path="/certificates/:id" component={CertificateView} />
        <Route path="/video-library" component={VideoLibrary} />
        <Route path="/my-videos" component={MyVideos} />
        <Route path="/video-compliance" component={VideoCompliance} />
        <Route path="/sops" component={Sops} />
        <Route path="/my-sops" component={MySops} />
        <Route path="/competency-matrix" component={CompetencyMatrix} />
        <Route path="/gap-analysis" component={GapAnalysis} />
        <Route path="/authorized-tasks" component={AuthorizedTasks} />
        <Route path="/onboarding" component={Onboarding} />
        <Route path="/knowledge" component={Knowledge} />
        <Route path="/corrective" component={Corrective} />
        <Route path="/effectiveness" component={Effectiveness} />
        <Route path="/notifications" component={Notifications} />
        <Route path="/settings" component={Settings} />
        <Route path="/master/departments" component={MasterDepartments} />
        <Route path="/master/branches" component={MasterBranches} />
        <Route path="/master/job-titles" component={MasterJobTitles} />
        <Route path="/users" component={UsersPage} />
        <Route path="/roles-permissions" component={RolesPermissionsPage} />
        <Route path="/audit-trail" component={AuditTrailPage} />
        <Route path="/platform" component={PlatformOwner} />
        <Route component={NotFound} />
      </Switch>
    </AppShell>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <TooltipProvider>
          <Switch>
            <Route path="/login" component={Login} />
            <Route path="/verify/:code" component={Verify} />
            <Route>
              <AuthGate>
                <ProtectedRoutes />
              </AuthGate>
            </Route>
          </Switch>
          <Toaster />
        </TooltipProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
}

export default App;
