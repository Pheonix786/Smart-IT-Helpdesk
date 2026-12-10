import { useCallback, useEffect, useState } from "react";
import {
  LayoutDashboard, Ticket, PlusCircle, ClipboardList, Bell, UserRound,
  Settings, ShieldCheck, Users, Wrench, BarChart3, LogOut, PanelLeftClose,
  UserCheck, Building2, ShieldCheck as SuperAdminIcon,
  PanelLeftOpen, X, Headset, Megaphone, BookOpen
} from "lucide-react";
import api from "../../services/api";

const NAVIGATION = {
  admin: [
    { label: "Overview", icon: LayoutDashboard }, { label: "Tickets", icon: Ticket },
    { label: "Users", icon: Users },
    { label: "Employee Approvals", icon: UserCheck },
    { label: "Departments & Teams", icon: Building2 },
    { label: "Technicians", icon: Wrench },
    { label: "Analytics", icon: BarChart3 }, { label: "Knowledge Base", icon: BookOpen }, { label: "Send Alerts", icon: Megaphone }, { label: "Notifications", icon: Bell },
    { label: "Profile", icon: UserRound }, { label: "Settings", icon: Settings },
    { label: "Account & Security", icon: ShieldCheck },
  ],
  employee: [
    { label: "Overview", icon: LayoutDashboard }, { label: "Create Ticket", icon: PlusCircle },
    { label: "My Tickets", icon: ClipboardList }, { label: "Knowledge Base", icon: BookOpen }, { label: "Notifications", icon: Bell },
    { label: "Profile", icon: UserRound }, { label: "Settings", icon: Settings },
    { label: "Account & Security", icon: ShieldCheck },
  ],
  technician: [
    { label: "Overview", icon: LayoutDashboard }, { label: "Work Queue", icon: ClipboardList },
    { label: "Knowledge Base", icon: BookOpen }, { label: "Notifications", icon: Bell }, { label: "Profile", icon: UserRound },
    { label: "Settings", icon: Settings }, { label: "Account & Security", icon: ShieldCheck },
  ],
};

export default function RoleSidebar({ role, active, onNavigate, user, logout, collapsed, onToggleCollapse, mobileOpen, onMobileClose }) {
  const [unread, setUnread] = useState(0);
  const [pendingApprovals, setPendingApprovals] = useState(0);
  const isRoot = Boolean(user?.is_main_super_admin);
  const isDelegated = Boolean(user?.is_delegated_super_admin);
  const hasPermission = (permission) =>
    isRoot || (Array.isArray(user?.admin_permissions) && user.admin_permissions.includes(permission));

  const permissionByLabel = {
    "Users": "manage_users",
    "Employee Approvals": "manage_approvals",
    "Departments & Teams": "manage_departments",
    "Technicians": "manage_technicians",
    "Analytics": "view_analytics",
    "Send Alerts": "send_alerts",
    "Knowledge Base": "manage_knowledge_base",
  };

  let items = [...(NAVIGATION[role] || [])];
  if (role === "admin") {
    items = items.filter(item => {
      if (item.label === "Tickets") return hasPermission("manage_tickets") || hasPermission("assign_tickets");
      if (item.label === "Users") return hasPermission("manage_users") || hasPermission("create_admin");
      return !permissionByLabel[item.label] || hasPermission(permissionByLabel[item.label]);
    });
  }
  if (role === "admin" && (isRoot || (isDelegated && hasPermission("manage_admin_permissions")))) {
    const profileIndex = items.findIndex(item => item.label === "Profile");
    items.splice(profileIndex < 0 ? items.length : profileIndex, 0, { label: "Super Admin Management", icon: SuperAdminIcon });
  }
  const compact = collapsed && !mobileOpen;

  const refreshUnread = useCallback(async () => {
    try {
      const response = await api.get("/notifications/unread-count");
      setUnread(Number(response.data?.unread_count || 0));
    } catch { /* Keep navigation available during notification outages. */ }

    if (role === "admin" && hasPermission("manage_approvals")) {
      try {
        const response = await api.get("/admin/users/pending");
        setPendingApprovals(Array.isArray(response.data) ? response.data.length : 0);
      } catch { /* Keep navigation available if approval counts cannot load. */ }
    } else {
      setPendingApprovals(0);
    }
  }, [role, user?.is_main_super_admin, user?.is_delegated_super_admin, user?.admin_permissions]);

  useEffect(() => {
    refreshUnread();
    const timer = window.setInterval(refreshUnread, 30000);
    window.addEventListener("helpdesk:notifications-updated", refreshUnread);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("helpdesk:notifications-updated", refreshUnread);
    };
  }, [refreshUnread]);

  return <>
    {mobileOpen && <button type="button" aria-label="Close navigation" onClick={onMobileClose} className="fixed inset-0 z-40 bg-black/60 lg:hidden" />}
    <aside className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-slate-800 bg-[#0D1424] p-4 shadow-2xl transition-all duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 lg:shadow-none ${mobileOpen ? "translate-x-0" : "-translate-x-full"} ${compact ? "lg:w-[88px]" : "lg:w-64"}`}>
      <div className={`mb-8 flex items-center ${compact ? "lg:justify-center" : "gap-3"}`}>
        <div className="shrink-0 rounded-xl bg-violet-600 p-2 text-white"><Headset size={23}/></div>
        {!compact && <div className="min-w-0"><h1 className="font-bold text-white">Smart IT</h1><p className="text-xs text-slate-400">Helpdesk Platform</p></div>}
        <button type="button" onClick={onMobileClose} className="ml-auto rounded-lg p-2 text-slate-400 hover:bg-slate-800 lg:hidden" aria-label="Close sidebar"><X size={18}/></button>
      </div>
      {!compact && <p className="mb-3 px-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">Workspace</p>}
      <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto">
        {items.map(({ label, icon: Icon }) => <button key={label} type="button" title={compact ? label : undefined} onClick={() => onNavigate(label)} className={`relative flex w-full items-center rounded-xl px-3 py-3 text-left text-sm transition ${compact ? "lg:justify-center" : "gap-3"} ${active === label ? "bg-violet-600 text-white shadow-lg shadow-violet-950/30" : "text-slate-400 hover:bg-slate-800 hover:text-white"}`}>
          <Icon size={19} className="shrink-0"/>{!compact && <span className="min-w-0 flex-1">{label}</span>}
          {label === "Notifications" && unread > 0 && <span className={`flex min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white ${compact ? "absolute right-2 top-1" : ""}`}>{unread > 99 ? "99+" : unread}</span>}
          {label === "Employee Approvals" && pendingApprovals > 0 && <span className={`flex min-w-5 items-center justify-center rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-slate-950 ${compact ? "absolute right-2 top-1" : ""}`}>{pendingApprovals > 99 ? "99+" : pendingApprovals}</span>}
        </button>)}
      </nav>
      <div className="mt-4 border-t border-slate-800 pt-4">
        <div className={`flex items-center rounded-xl px-2 py-2 ${compact ? "lg:justify-center" : "gap-3"}`}>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-700 text-sm font-bold text-white">{user?.full_name?.charAt(0)?.toUpperCase() || "U"}</div>
          {!compact && <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-white">{user?.full_name || "User"}</p><p className="truncate text-xs capitalize text-slate-500">{role}</p></div>}
        </div>
        <button type="button" onClick={logout} title="Logout" className={`mt-2 flex w-full items-center rounded-xl px-3 py-3 text-sm text-red-400 transition hover:bg-red-500/10 ${compact ? "lg:justify-center" : "gap-3"}`}><LogOut size={18}/>{!compact && <span>Logout</span>}</button>
        <button type="button" onClick={onToggleCollapse} title={collapsed ? "Expand sidebar" : "Collapse sidebar"} className="mt-2 hidden w-full items-center justify-center rounded-xl border border-slate-800 px-3 py-2.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:flex">
          {collapsed ? <PanelLeftOpen size={18}/> : <><PanelLeftClose size={18}/><span className="ml-2 text-xs">Collapse sidebar</span></>}
        </button>
      </div>
    </aside>
  </>;
}
