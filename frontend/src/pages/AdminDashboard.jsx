
import { useEffect, useState } from "react";

import {
  LayoutDashboard,
  Ticket,
  Users,
  Wrench,
  BarChart3,
  Settings,
  LogOut,
  RefreshCw,
  Headset,
  Menu
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import api from "../services/api";

import TicketManagement from "../components/admin/TicketManagement";
import UserManagement from "../components/admin/UserManagement";
import EmployeeApprovals from "../components/admin/EmployeeApprovals";
import DepartmentTeamManagement from "../components/admin/DepartmentTeamManagement";
import DomainSettings from "../components/admin/DomainSettings";
import Analytics from "../components/admin/Analytics";
import AppearanceSettings from "../components/shared/AppearanceSettings";
import NotificationBell from "../components/shared/NotificationBell";
import RoleSidebar from "../components/shared/RoleSidebar";
import NotificationCenter from "../components/shared/NotificationCenter";
import ProfilePanel from "../components/shared/ProfilePanel";
import AccountSecurity from "../components/shared/AccountSecurity";
import SuperAdminManagement from "../components/admin/SuperAdminManagement";
import AlertManagement from "../components/admin/AlertManagement";
import KnowledgeBase from "../components/shared/KnowledgeBase";

function CrownIcon() { return <span className="text-xl" aria-hidden="true">♛</span>; }

function PermissionDenied() {
  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-rose-500/20 bg-rose-500/5 p-8 text-center">
      <div className="text-lg font-semibold text-white">Access restricted</div>
      <p className="mt-2 text-sm text-slate-400">The Main Super Admin has not granted your account permission to access this section.</p>
    </div>
  );
}

function AdminDashboard() {
  const { user, logout } = useAuth();

  const hasPermission = (permission) =>
    Boolean(user?.is_main_super_admin) ||
    (Array.isArray(user?.admin_permissions) && user.admin_permissions.includes(permission));

  const canManageTickets = hasPermission("manage_tickets");
  const canAssignTickets = hasPermission("assign_tickets");
  const canOpenTickets = canManageTickets || canAssignTickets;
  const canManageUsers = hasPermission("manage_users");
  const canCreateAdmin = hasPermission("create_admin");
  const canOpenUsers = canManageUsers || canCreateAdmin;
  const canManageTechnicians = hasPermission("manage_technicians");
  const canManageApprovals = hasPermission("manage_approvals");
  const canManageDepartments = hasPermission("manage_departments");
  const canViewAnalytics = hasPermission("view_analytics");
  const canManageDomains = hasPermission("manage_domains");
  const canManageAdminPermissions = hasPermission("manage_admin_permissions");
  const canSendAlerts = hasPermission("send_alerts");
  const canManageKnowledgeBase = hasPermission("manage_knowledge_base");
  const canOpenSuperAdminManagement = Boolean(user?.is_main_super_admin || (user?.is_delegated_super_admin && canManageAdminPermissions));

  const [activeTab, setActiveTab] = useState("Overview");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [tickets, setTickets] = useState([]);
  const [users, setUsers] = useState([]);
  const [technicians, setTechnicians] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");


  // Fetch dashboard data
  const fetchDashboardData = async () => {
    setLoading(true);
    setError("");

    try {
      const [ticketResponse, userResponse, technicianResponse] = await Promise.all([
        canOpenTickets ? api.get("/admin/tickets") : Promise.resolve({ data: [] }),
        canOpenUsers ? api.get("/admin/users") : Promise.resolve({ data: [] }),
        canManageTechnicians ? api.get("/admin/technicians") : Promise.resolve({ data: [] }),
      ]);

      setTickets(Array.isArray(ticketResponse.data) ? ticketResponse.data : []);
      setUsers(Array.isArray(userResponse.data) ? userResponse.data : []);
      setTechnicians(Array.isArray(technicianResponse.data) ? technicianResponse.data : []);
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to load dashboard data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!user?.force_password_change) fetchDashboardData();
  }, [user?.id, user?.admin_permissions, user?.force_password_change]);

  // Ticket statistics
  const openTickets = tickets.filter(
    ticket => ticket.status === "open"
  ).length;

  const inProgressTickets = tickets.filter(
    ticket => ticket.status === "in_progress"
  ).length;

  const resolvedTickets = tickets.filter(
    ticket => ticket.status === "resolved"
  ).length;

  const stats = [
    ...(canManageTickets ? [{
      label: "Total Tickets", value: tickets.length, icon: Ticket,
      color: "text-violet-400", bg: "bg-violet-500/10"
    }, {
      label: "Open Tickets", value: openTickets, icon: Ticket,
      color: "text-amber-400", bg: "bg-amber-500/10"
    }] : []),
    ...(canManageUsers ? [{
      label: "Total Users", value: users.length, icon: Users,
      color: "text-blue-400", bg: "bg-blue-500/10"
    }] : []),
    ...(canManageTechnicians ? [{
      label: "Active Technicians", value: technicians.length, icon: Wrench,
      color: "text-emerald-400", bg: "bg-emerald-500/10"
    }] : []),
  ];

  if (user?.force_password_change) return <div className="flex min-h-screen items-center justify-center bg-[#080D19] p-5 text-white"><div className="w-full max-w-3xl rounded-2xl border border-amber-500/20 bg-[#111B2E] p-6"><AccountSecurity /></div></div>;

  return (
    <div className="flex min-h-screen bg-[#080D19] text-white">

      <RoleSidebar
        role="admin"
        active={activeTab}
        onNavigate={setActiveTab}
        user={user}
        logout={logout}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(value => !value)}
        mobileOpen={mobileSidebarOpen}
        onMobileClose={() => setMobileSidebarOpen(false)}
      />

      {/* Main content */}
      <main className="min-w-0 flex-1">

        {/* Topbar */}
        <header className="flex items-center justify-between border-b border-slate-800 bg-[#0D1424] px-5 py-5 md:px-8">

          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setMobileSidebarOpen(true)} aria-label="Open navigation" className="rounded-lg border border-slate-700 p-2 text-slate-300 hover:bg-slate-800 lg:hidden"><Menu size={19}/></button>

            <div>
              <h2 className="text-xl font-bold">
                {activeTab}
              </h2>

              <p className="text-xs text-slate-500">
                Smart IT Helpdesk / {activeTab}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">

            <button
              onClick={fetchDashboardData}
              title="Refresh dashboard"
              className="rounded-lg border border-slate-700 p-2 text-slate-400 hover:text-white"
            >
              <RefreshCw size={18} />
            </button>

            <NotificationBell tickets={tickets} role="admin" />

            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium">
                {user?.full_name}
              </p>

              <p className="text-xs text-slate-500">
                {user?.is_main_super_admin ? "Main Super Admin · Root Owner" : user?.is_delegated_super_admin ? "Delegated Super Admin" : "Administrator"}
              </p>
            </div>

          </div>
        </header>

        <div className="p-5 md:p-8">

          {error && (
            <div className="mb-6 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
              {error}
            </div>
          )}

          {/* Overview */}
          {activeTab === "Overview" && (
            loading ? (
              <div className="py-20 text-center text-slate-400">
                <RefreshCw className="mx-auto mb-3 animate-spin" />
                Loading dashboard...
              </div>
            ) : (
              <>
                <div className="mb-8">
                  <h1 className="text-2xl font-bold">
                    Welcome back, {user?.full_name}!
                  </h1>

                  <p className="mt-2 text-sm text-slate-400">
                    Here's what's happening across your IT support system.
                  </p>
                  {user?.is_main_super_admin && (
                    <div className="mt-5 flex items-start gap-3 rounded-2xl border border-amber-400/20 bg-amber-400/5 p-4">
                      <CrownIcon />
                      <div><p className="font-semibold text-amber-200">Main Super Admin · Root Owner</p><p className="mt-1 text-sm text-slate-400">You have full platform ownership. Manage delegated administrators and their permissions from Super Admin Management.</p></div>
                    </div>
                  )}
                </div>

                {/* Statistics */}
                <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                  {stats.map(stat => {
                    const Icon = stat.icon;

                    return (
                      <div
                        key={stat.label}
                        className="rounded-2xl border border-slate-800 bg-[#111B2E] p-5"
                      >
                        <div className="flex items-center justify-between">
                          <p className="text-sm text-slate-400">
                            {stat.label}
                          </p>

                          <div className={`rounded-xl p-3 ${stat.bg} ${stat.color}`}>
                            <Icon size={21} />
                          </div>
                        </div>

                        <h3 className="mt-5 text-3xl font-bold">
                          {stat.value}
                        </h3>
                      </div>
                    );
                  })}
                </div>

                {/* Ticket status and recent tickets */}
                <div className="mt-8 grid gap-5 xl:grid-cols-2">

                  <div className="rounded-2xl border border-slate-800 bg-[#111B2E] p-6">
                    <h3 className="font-semibold">
                      Ticket Status
                    </h3>

                    <div className="mt-6 space-y-5">
                      {[
                        ["Open", openTickets, "bg-amber-400"],
                        ["In Progress", inProgressTickets, "bg-blue-400"],
                        ["Resolved", resolvedTickets, "bg-emerald-400"]
                      ].map(([label, value, color]) => (
                        <div key={label}>
                          <div className="mb-2 flex justify-between text-sm">
                            <span className="text-slate-400">
                              {label}
                            </span>

                            <span>{value}</span>
                          </div>

                          <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                            <div
                              className={`h-full rounded-full ${color}`}
                              style={{
                                width: `${
                                  tickets.length
                                    ? (value / tickets.length) * 100
                                    : 0
                                }%`
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-800 bg-[#111B2E] p-6">
                    <h3 className="font-semibold">
                      Recent Tickets
                    </h3>

                    <div className="mt-5 space-y-4">
                      {tickets.slice(0, 5).map(ticket => (
                        <div
                          key={ticket.id}
                          className="flex items-center justify-between gap-3 border-b border-slate-800 pb-3"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">
                              {ticket.title}
                            </p>

                            <p className="mt-1 text-xs text-slate-500">
                              #{ticket.id} · {ticket.category}
                            </p>
                          </div>

                          <span className="shrink-0 rounded-lg bg-slate-800 px-3 py-1 text-xs">
                            {ticket.status.replace("_", " ")}
                          </span>
                        </div>
                      ))}

                      {tickets.length === 0 && (
                        <p className="text-sm text-slate-500">
                          No tickets available yet.
                        </p>
                      )}
                    </div>
                  </div>

                </div>
              </>
            )
          )}

          {/* Ticket Management */}
          {activeTab === "Tickets" && (
            canOpenTickets ? <TicketManagement /> : <PermissionDenied />
          )}

          {/* User management */}
          {activeTab === "Users" && (canOpenUsers ? <UserManagement /> : <PermissionDenied />)}

          {activeTab === "Super Admin Management" && canOpenSuperAdminManagement && (
            <SuperAdminManagement />
          )}
          {activeTab === "Super Admin Management" && !canOpenSuperAdminManagement && <PermissionDenied />}

          {/* Employee approval queue */}
          {activeTab === "Employee Approvals" && (canManageApprovals ? <EmployeeApprovals /> : <PermissionDenied />)}

          {/* Department and team configuration */}
          {activeTab === "Departments & Teams" && (canManageDepartments ? <DepartmentTeamManagement /> : <PermissionDenied />)}

          {/* Technicians */}
          {activeTab === "Technicians" && !canManageTechnicians && <PermissionDenied />}
          {activeTab === "Technicians" && canManageTechnicians && (
            <section>
              <h2 className="text-xl font-bold">
                Technician Management
              </h2>

              <p className="mb-6 mt-1 text-sm text-slate-400">
                Active technicians registered in the system.
              </p>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {technicians.map(tech => (
                  <div
                    key={tech.id}
                    className="rounded-2xl border border-slate-800 bg-[#111B2E] p-5"
                  >
                    <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-500/10 text-blue-400">
                      <Wrench />
                    </div>

                    <h3 className="font-semibold">
                      {tech.full_name}
                    </h3>

                    <p className="mt-1 text-sm text-slate-400">
                      {tech.email}
                    </p>

                    <p className="mt-3 text-xs text-emerald-400">
                      Active Technician
                    </p>
                  </div>
                ))}

                {technicians.length === 0 && (
                  <p className="text-sm text-slate-500">
                    No active technicians found.
                  </p>
                )}
              </div>
            </section>
          )}

          {/* Analytics */}
          {activeTab === "Analytics" && (canViewAnalytics ? <Analytics /> : <PermissionDenied />)}

          {activeTab === "Knowledge Base" && (canManageKnowledgeBase ? <KnowledgeBase canManage /> : <PermissionDenied />)}
          {activeTab === "Notifications" && <NotificationCenter />}
          {activeTab === "Send Alerts" && (canSendAlerts ? <AlertManagement /> : <PermissionDenied />)}
          {activeTab === "Profile" && <ProfilePanel user={user} />}
          {activeTab === "Account & Security" && <AccountSecurity />}

          {/* Settings */}
          {activeTab === "Settings" && (
            <div className="mx-auto max-w-3xl space-y-6">
              <div>
                <h2 className="text-xl font-bold">Workspace Settings</h2>
                <p className="muted-text mt-1 text-sm">Personalize the appearance of your helpdesk workspace.</p>
              </div>
              <AppearanceSettings />
              {canManageDomains && <DomainSettings />}
              <section className="surface-card rounded-2xl border p-5 sm:p-6">
                <h3 className="font-semibold">Account & security</h3>
                <p className="muted-text mt-1 text-sm">Signed in as {user?.email}. User access and approved email domains are managed from the Users and Domain Settings area.</p>
              </section>
            </div>
          )}

        </div>
      </main>
    </div>
  );
}

export default AdminDashboard;
