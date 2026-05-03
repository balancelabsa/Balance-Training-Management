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
router.use(reportsRouter);
router.use(videosRouter);
router.use(extensionsRouter);

export default router;
