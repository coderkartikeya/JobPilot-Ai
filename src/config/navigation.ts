import {
  BarChart3, Bell, Bookmark, Building2, FileText, GraduationCap, LayoutDashboard, ListChecks,
  MessagesSquare, ScanSearch, Search, Settings, Sparkles, type LucideIcon,
} from "lucide-react";

export type NavItem = { title: string; href: string; icon: LucideIcon; available: boolean };

/** Only items marked available are rendered, so the sidebar never links to a missing page. */
export const NAV_ITEMS: NavItem[] = [
  { title: "Overview", href: "/dashboard", icon: LayoutDashboard, available: true },
  { title: "Discover Jobs", href: "/dashboard/jobs", icon: Search, available: true },
  { title: "Recommended Jobs", href: "/dashboard/recommended", icon: Sparkles, available: true },
  { title: "Saved Jobs", href: "/dashboard/saved", icon: Bookmark, available: true },
  { title: "Resume Studio", href: "/dashboard/resume", icon: FileText, available: false },
  { title: "ATS Analyzer", href: "/dashboard/ats", icon: ScanSearch, available: false },
  { title: "Applications", href: "/dashboard/applications", icon: ListChecks, available: false },
  { title: "Interview Preparation", href: "/dashboard/interviews", icon: MessagesSquare, available: false },
  { title: "Skill Gap Analysis", href: "/dashboard/skills", icon: GraduationCap, available: false },
  { title: "Companies", href: "/dashboard/companies", icon: Building2, available: false },
  { title: "Notifications", href: "/dashboard/notifications", icon: Bell, available: false },
  { title: "Analytics", href: "/dashboard/analytics", icon: BarChart3, available: false },
  { title: "Settings", href: "/dashboard/settings", icon: Settings, available: true },
];
