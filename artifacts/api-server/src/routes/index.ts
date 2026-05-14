import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import dashboardRouter from "./dashboard";
import departmentsRouter from "./departments";
import branchesRouter from "./branches";
import jobTitlesRouter from "./jobTitles";
import employeesRouter from "./employees";
import trainingPlansRouter from "./trainingPlans";
import trainingSessionsRouter from "./trainingSessions";
import examsRouter from "./exams";
import competenciesRouter from "./competencies";
import certificatesRouter, { publicCertificatesRouter } from "./certificates";
import notificationsRouter from "./notifications";
import auditRouter from "./audit";
import settingsRouter from "./settings";
import usersRouter from "./users";
import rolePermissionsRouter from "./rolePermissions";
import reportsRouter from "./reports";
import videosRouter from "./videos";
import extensionsRouter from "./extensions";
import brandingRouter from "./branding";
import platformRouter from "./platform";
import { attachUser, requireAuth } from "../middlewares/auth";
import { gateLockedSystem } from "../middlewares/license";

const router: IRouter = Router();

router.use(healthRouter);
router.use(attachUser);
// License gate runs after attachUser so we can recognise the Platform Owner
router.use(gateLockedSystem);
router.use(authRouter);

// Public certificate verification — anyone can call
router.use(publicCertificatesRouter);

// Branding GET is public (logo on login/verify pages); PATCH/upload guarded inside the router
router.use(brandingRouter);

// Platform owner area + public license status — auth-gated inside the router
router.use(platformRouter);

// Everything below requires auth
router.use(requireAuth);

// RBAC: Employee role may only reach the Employee Portal endpoints (and a small
// allow-list of self-service routes). Block all admin endpoints with 403.
router.use((req, res, next) => {
  if (req.user?.role !== "Employee") return next();
  const p = req.path;
  // Tight allow-list: portal endpoints + the specific self-service routes the
  // portal needs. Each route still enforces its own per-row ownership checks.
  const allowed =
    p.startsWith("/portal/") ||
    p === "/auth/me" ||
    p === "/auth/logout" ||
    p === "/notifications" ||
    /^\/notifications\/\d+\/read$/.test(p) ||
    /^\/certificates\/\d+$/.test(p) ||
    p === "/video-assignments/me" ||
    /^\/video-assignments\/\d+\/(open|start-exam|submit-exam)$/.test(p) ||
    /^\/training-videos\/\d+$/.test(p) ||
    p.startsWith("/uploads/");
  if (!allowed) {
    res.status(403).json({ error: "Forbidden: employee accounts are restricted to the portal." });
    return;
  }
  next();
});

router.use(certificatesRouter);
router.use(dashboardRouter);
router.use(departmentsRouter);
router.use(branchesRouter);
router.use(jobTitlesRouter);
router.use(employeesRouter);
router.use(trainingPlansRouter);
router.use(trainingSessionsRouter);
router.use(examsRouter);
router.use(competenciesRouter);
router.use(notificationsRouter);
router.use(auditRouter);
router.use(settingsRouter);
router.use(usersRouter);
router.use(rolePermissionsRouter);
router.use(reportsRouter);
router.use(videosRouter);
router.use(extensionsRouter);

export default router;
