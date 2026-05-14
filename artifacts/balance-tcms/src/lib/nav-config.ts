import {
  LayoutDashboard,
  Users,
  UserPlus,
  Lock,
  Grid3x3,
  BookOpen,
  CalendarDays,
  Video,
  PlayCircle,
  Library,
  FileSignature,
  FileText,
  ShieldCheck,
  Activity,
  RotateCcw,
  ClipboardCheck,
  TrendingDown,
  Bell,
  Award,
  Settings,
  ShieldAlert,
  Database,
  Building2,
  MapPin,
  Briefcase,
} from "lucide-react";

export type NavItem = { href: string; labelKey: string; icon: any };
export type NavGroup = { id: string; labelKey: string; icon: any; items: NavItem[] };

export const DASHBOARD_ITEM: NavItem = {
  href: "/",
  labelKey: "nav.dashboard",
  icon: LayoutDashboard,
};

export const NAV_GROUPS: NavGroup[] = [
  {
    id: "employees",
    labelKey: "nav.group.employees",
    icon: Users,
    items: [
      { href: "/employees", labelKey: "nav.employees", icon: Users },
      { href: "/onboarding", labelKey: "nav.onboarding", icon: UserPlus },
      { href: "/authorized-tasks", labelKey: "nav.authorizedTasks", icon: Lock },
      { href: "/competency-matrix", labelKey: "nav.matrix", icon: Grid3x3 },
    ],
  },
  {
    id: "training",
    labelKey: "nav.group.training",
    icon: BookOpen,
    items: [
      { href: "/training-plans", labelKey: "nav.trainingPlans", icon: BookOpen },
      { href: "/training-sessions", labelKey: "nav.trainingSessions", icon: CalendarDays },
      { href: "/video-library", labelKey: "nav.videoLibrary", icon: Video },
      { href: "/my-videos", labelKey: "nav.myVideos", icon: PlayCircle },
      { href: "/knowledge", labelKey: "nav.knowledge", icon: Library },
      { href: "/sops", labelKey: "nav.sops", icon: FileSignature },
      { href: "/my-sops", labelKey: "nav.mySops", icon: FileSignature },
    ],
  },
  {
    id: "assessment",
    labelKey: "nav.group.assessment",
    icon: ShieldCheck,
    items: [
      { href: "/exams", labelKey: "nav.exams", icon: FileText },
      { href: "/competencies", labelKey: "nav.competencies", icon: ShieldCheck },
      { href: "/effectiveness", labelKey: "nav.effectiveness", icon: Activity },
      { href: "/corrective", labelKey: "nav.corrective", icon: RotateCcw },
    ],
  },
  {
    id: "compliance",
    labelKey: "nav.group.compliance",
    icon: ClipboardCheck,
    items: [
      { href: "/video-compliance", labelKey: "nav.videoCompliance", icon: ClipboardCheck },
      { href: "/gap-analysis", labelKey: "nav.gapAnalysis", icon: TrendingDown },
      { href: "/notifications", labelKey: "nav.notifications", icon: Bell },
    ],
  },
  {
    id: "certificates",
    labelKey: "nav.group.certificates",
    icon: Award,
    items: [
      { href: "/certificates", labelKey: "nav.certificates", icon: Award },
    ],
  },
  {
    id: "masterData",
    labelKey: "nav.group.masterData",
    icon: Database,
    items: [
      { href: "/master/departments", labelKey: "nav.masterDepartments", icon: Building2 },
      { href: "/master/branches", labelKey: "nav.masterBranches", icon: MapPin },
      { href: "/master/job-titles", labelKey: "nav.masterJobTitles", icon: Briefcase },
    ],
  },
  {
    id: "settings",
    labelKey: "nav.group.settings",
    icon: Settings,
    items: [
      { href: "/settings", labelKey: "nav.settings", icon: Settings },
      { href: "/users", labelKey: "nav.users", icon: Users },
      { href: "/roles-permissions", labelKey: "nav.rolesPermissions", icon: ShieldCheck },
      { href: "/audit-trail", labelKey: "nav.auditTrail", icon: Activity },
    ],
  },
];

export const OWNER_GROUP: NavGroup = {
  id: "platform",
  labelKey: "nav.group.platform",
  icon: ShieldAlert,
  items: [{ href: "/platform", labelKey: "nav.platform", icon: ShieldAlert }],
};

/** Find which group + item the current path belongs to (for breadcrumb / active state). */
export function findNavLocation(
  path: string,
  isOwner = false,
): { group?: NavGroup; item?: NavItem } {
  if (path === "/" || path === "")
    return { item: DASHBOARD_ITEM };
  const groups = isOwner ? [OWNER_GROUP, ...NAV_GROUPS] : NAV_GROUPS;
  let best: { group?: NavGroup; item?: NavItem; len: number } = { len: -1 };
  for (const g of groups) {
    for (const it of g.items) {
      const matches =
        path === it.href || path.startsWith(it.href + "/");
      if (matches && it.href.length > best.len) {
        best = { group: g, item: it, len: it.href.length };
      }
    }
  }
  return { group: best.group, item: best.item };
}
