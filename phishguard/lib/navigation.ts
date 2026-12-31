import {
  BookOpen,
  FileText,
  Flag,
  Globe,
  Home,
  LayoutDashboard,
  ListChecks,
  ChartColumn,
  Mail,
  MessagesSquare,
  MessageCircle,
  Puzzle,
  ScanLine,
  Settings,
  ShieldCheck,
  Wrench,
  Download,
} from "lucide-react";
export const routes = [
  { path: "/", name: "Home", icon: Home, group: "Workspace" },
  { path: "/dashboard", name: "Dashboard", icon: LayoutDashboard, group: "Workspace" },
  { path: "/report", name: "Report a scam", icon: Flag, group: "Workspace" },
  { path: "/link", name: "URL scanner", icon: Globe, group: "Scanners" },
  { path: "/batch", name: "Batch URL scan", icon: ListChecks, group: "Scanners" },
  { path: "/email", name: "Email scanner", icon: Mail, group: "Scanners" },
  { path: "/doc", name: "Document scanner", icon: FileText, group: "Scanners" },
  { path: "/scanner", name: "Combined scan", icon: ScanLine, group: "Scanners" },
  { path: "/tools", name: "All tools", icon: Wrench, group: "Scanners" },
  { path: "/models", name: "Detection models", icon: ChartColumn, group: "Resources" },
  { path: "/awareness", name: "Awareness", icon: BookOpen, group: "Resources" },
  { path: "/chat", name: "Community", icon: MessageCircle, group: "Resources" },
  { path: "/extension", name: "Extension", icon: Puzzle, group: "Resources" },
  { path: "/install", name: "Installation", icon: Download, group: "Resources" },
  { path: "/admin", name: "Admin panel", icon: ShieldCheck, group: "Administration" },
  { path: "/admin-chat", name: "Conversations", icon: MessagesSquare, group: "Administration" },
  { path: "/settings", name: "Settings", icon: Settings, group: "Account" },
];
export const adminUid = "9z0COxpJEbXJsjElS3ZlUdGNcC22";
export function visibleRoutes(isAdmin: boolean) {
  return routes.filter((r) => isAdmin || r.group !== "Administration");
}
export const homeNav = routes.filter((r) =>
  ["/", "/dashboard", "/awareness", "/extension"].includes(r.path),
);
