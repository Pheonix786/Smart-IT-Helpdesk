import { useEffect, useState, useCallback } from "react";
import { Menu, RefreshCw, Ticket, Clock3, CheckCircle2, PlusCircle } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import TicketWorkspace from "../components/tickets/TicketWorkspace";
import AppearanceSettings from "../components/shared/AppearanceSettings";
import NotificationBell from "../components/shared/NotificationBell";
import RoleSidebar from "../components/shared/RoleSidebar";
import NotificationCenter from "../components/shared/NotificationCenter";
import ProfilePanel from "../components/shared/ProfilePanel";
import AccountSecurity from "../components/shared/AccountSecurity";
import KnowledgeBase from "../components/shared/KnowledgeBase";

function EmployeeDashboard() {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState("Overview");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchTickets = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await api.get("/tickets/my-tickets");
      setTickets(Array.isArray(response.data) ? response.data : []);
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to load your tickets. Please try again.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { if (user?.role === "employee" && !user?.force_password_change) fetchTickets(); }, [user, fetchTickets]);

  if (user?.force_password_change) return <div className="flex min-h-screen items-center justify-center bg-[#080D19] p-5 text-white"><div className="w-full max-w-3xl rounded-2xl border border-amber-500/20 bg-[#111B2E] p-6"><AccountSecurity /></div></div>;

  if (user?.role !== "employee") return <div className="flex min-h-screen items-center justify-center bg-slate-950 p-5 text-white"><div className="rounded-2xl border border-red-500/30 bg-slate-900 p-8 text-center"><h2 className="text-xl font-bold">Access Denied</h2><p className="mt-2 text-slate-400">This dashboard is available only to employees.</p><button onClick={logout} className="mt-5 rounded-xl bg-red-600 px-5 py-2">Logout</button></div></div>;

  const openCount = tickets.filter(t => t.status === "open").length;
  const progressCount = tickets.filter(t => ["in_progress", "on_hold"].includes(t.status)).length;
  const resolvedCount = tickets.filter(t => ["resolved", "closed"].includes(t.status)).length;

  return <div className="flex min-h-screen bg-[#080D19] text-white">
    <RoleSidebar role="employee" active={activeTab} onNavigate={setActiveTab} user={user} logout={logout} collapsed={sidebarCollapsed} onToggleCollapse={() => setSidebarCollapsed(v => !v)} mobileOpen={mobileSidebarOpen} onMobileClose={() => setMobileSidebarOpen(false)}/>
    <main className="min-w-0 flex-1">
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-800 bg-[#0D1424]/95 px-4 py-4 backdrop-blur md:px-7">
        <div className="flex min-w-0 items-center gap-3"><button type="button" onClick={() => setMobileSidebarOpen(true)} aria-label="Open navigation" className="rounded-lg border border-slate-700 p-2 text-slate-300 hover:bg-slate-800 lg:hidden"><Menu size={19}/></button><div className="min-w-0"><h1 className="truncate text-lg font-bold sm:text-xl">{activeTab === "Overview" ? "Employee Dashboard" : activeTab}</h1><p className="truncate text-xs text-slate-500">Smart IT Helpdesk / {activeTab}</p></div></div>
        <div className="flex items-center gap-2"><button type="button" onClick={fetchTickets} title="Refresh tickets" className="rounded-xl border border-slate-700 p-2.5 text-slate-300 hover:bg-slate-800"><RefreshCw size={17} className={loading ? "animate-spin" : ""}/></button><NotificationBell/></div>
      </header>
      <div className="mx-auto max-w-7xl space-y-7 p-4 sm:p-6 lg:p-8">
        {error && <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">{error}</p>}
        {activeTab === "Overview" && <>
          <div>
            <p className="text-sm text-cyan-400">Welcome back</p>
            <h2 className="mt-1 text-2xl font-bold">{user?.full_name}</h2>
            <p className="mt-1 text-sm text-slate-400">Here is a summary of your support requests.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#111B2E] px-3 py-2 text-xs text-slate-300">
                <span className="text-cyan-400">Department:</span> {user?.department_name || "Not assigned"}
              </span>
              <span className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#111B2E] px-3 py-2 text-xs text-slate-300">
                <span className="text-cyan-400">Team:</span> {user?.team_name || "Not assigned"}
              </span>
            </div>
          </div>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[{label:"Total tickets",value:tickets.length,icon:Ticket,style:"text-violet-300 bg-violet-500/10"},{label:"Open",value:openCount,icon:Clock3,style:"text-amber-300 bg-amber-500/10"},{label:"In progress / On hold",value:progressCount,icon:RefreshCw,style:"text-blue-300 bg-blue-500/10"},{label:"Resolved / Closed",value:resolvedCount,icon:CheckCircle2,style:"text-emerald-300 bg-emerald-500/10"}].map(card => {const Icon=card.icon;return <div key={card.label} className="rounded-2xl border border-slate-800 bg-[#111B2E] p-5"><div className="flex items-center justify-between"><p className="text-sm text-slate-400">{card.label}</p><span className={`rounded-xl p-2 ${card.style}`}><Icon size={18}/></span></div><p className="mt-3 text-3xl font-bold">{card.value}</p></div>;})}
          </section>
          <section className="rounded-2xl border border-slate-800 bg-[#111B2E] p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-semibold">Need IT assistance?</h3><p className="mt-1 text-sm text-slate-400">Create a support request or review the progress of an existing ticket.</p></div><button type="button" onClick={() => setActiveTab("Create Ticket")} className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold hover:bg-violet-500"><PlusCircle size={17}/> Create Ticket</button></div></section>
          <TicketWorkspace role="employee" tickets={tickets.slice(0, 3)} loading={loading} error="" onRefresh={fetchTickets} view="list"/>
        </>}
        {activeTab === "Create Ticket" && <TicketWorkspace role="employee" tickets={[]} loading={false} error="" onRefresh={fetchTickets} view="create"/>}
        {activeTab === "My Tickets" && <TicketWorkspace role="employee" tickets={tickets} loading={loading} error={error} onRefresh={fetchTickets} view="list"/>}
        {activeTab === "Knowledge Base" && <KnowledgeBase/>}
        {activeTab === "Notifications" && <NotificationCenter/>}
        {activeTab === "Profile" && <ProfilePanel user={user}/>}
        {activeTab === "Settings" && <section className="mx-auto max-w-3xl space-y-5"><div><h2 className="text-2xl font-bold">Settings</h2><p className="mt-1 text-sm text-slate-400">Personalize your helpdesk workspace.</p></div><AppearanceSettings/></section>}
        {activeTab === "Account & Security" && <AccountSecurity/>}
      </div>
    </main>
  </div>;
}
export default EmployeeDashboard;
