import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Clock3, ListTodo, Menu, RefreshCw, Search, Ticket, TrendingUp } from "lucide-react";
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

const priorityRank = { critical: 0, high: 1, medium: 2, low: 3 };
function StatCard({ label, value, icon: Icon, accent }) {
  return <div className="rounded-2xl border border-slate-800 bg-[#111B2E] p-5"><div className="flex items-center justify-between gap-3"><p className="text-sm text-slate-400">{label}</p><span className={`rounded-xl p-2 ${accent}`}><Icon size={19}/></span></div><p className="mt-3 text-3xl font-bold text-white">{value ?? 0}</p></div>;
}

function TechnicianDashboard() {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState("Overview");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [tickets, setTickets] = useState([]);
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const fetchDashboard = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [ticketResponse, statsResponse] = await Promise.all([api.get("/tickets/assigned-to-me"), api.get("/tickets/technician/dashboard")]);
      setTickets(Array.isArray(ticketResponse.data) ? ticketResponse.data : []);
      setStats(statsResponse.data || {});
    } catch (err) { setError(err.response?.data?.detail || "Unable to load your technician work queue."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { if (!user?.force_password_change) fetchDashboard(); }, [fetchDashboard, user?.force_password_change]);

  const counts = useMemo(() => ({
    total: tickets.length,
    open: tickets.filter(t => t.status === "open").length,
    inProgress: tickets.filter(t => t.status === "in_progress").length,
    onHold: tickets.filter(t => t.status === "on_hold").length,
    resolved: tickets.filter(t => ["resolved", "closed"].includes(t.status)).length,
  }), [tickets]);
  const visibleTickets = useMemo(() => {
    const query = search.trim().toLowerCase();
    return [...tickets].filter(ticket => statusFilter === "all" || ticket.status === statusFilter)
      .filter(ticket => !query || [ticket.title, ticket.description, ticket.category, String(ticket.id)].some(value => String(value || "").toLowerCase().includes(query)))
      .sort((a,b) => { const rank=(priorityRank[a.priority] ?? 9)-(priorityRank[b.priority] ?? 9); return rank || new Date(b.created_at || 0)-new Date(a.created_at || 0); });
  }, [tickets, search, statusFilter]);

  if (user?.force_password_change) return <div className="flex min-h-screen items-center justify-center bg-[#080D19] p-5 text-white"><div className="w-full max-w-3xl rounded-2xl border border-amber-500/20 bg-[#111B2E] p-6"><AccountSecurity /></div></div>;

  return <div className="flex min-h-screen bg-[#080D19] text-white">
    <RoleSidebar role="technician" active={activeTab} onNavigate={setActiveTab} user={user} logout={logout} collapsed={sidebarCollapsed} onToggleCollapse={() => setSidebarCollapsed(v => !v)} mobileOpen={mobileSidebarOpen} onMobileClose={() => setMobileSidebarOpen(false)}/>
    <main className="min-w-0 flex-1">
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-800 bg-[#0D1424]/95 px-4 py-4 backdrop-blur md:px-7">
        <div className="flex min-w-0 items-center gap-3"><button type="button" onClick={() => setMobileSidebarOpen(true)} aria-label="Open navigation" className="rounded-lg border border-slate-700 p-2 text-slate-300 hover:bg-slate-800 lg:hidden"><Menu size={19}/></button><div className="min-w-0"><h1 className="truncate text-lg font-bold sm:text-xl">{activeTab === "Overview" ? "Technician Workbench" : activeTab}</h1><p className="truncate text-xs text-slate-500">Smart IT Helpdesk / {activeTab}</p></div></div>
        <div className="flex items-center gap-2"><button type="button" onClick={fetchDashboard} title="Refresh queue" className="rounded-xl border border-slate-700 p-2.5 text-slate-300 hover:bg-slate-800"><RefreshCw size={17} className={loading ? "animate-spin" : ""}/></button><NotificationBell/></div>
      </header>
      <div className="mx-auto max-w-7xl space-y-7 p-4 sm:p-6 lg:p-8">
        {error && <div className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300"><AlertCircle size={18}/>{error}<button onClick={fetchDashboard} className="ml-auto underline">Retry</button></div>}
        {activeTab === "Overview" && <>
          <div>
            <p className="text-sm font-medium text-cyan-400">Welcome back</p>
            <h2 className="mt-1 text-2xl font-bold">{user?.full_name || "Technician"}</h2>
            <p className="mt-1 text-sm text-slate-400">Here is your current workload and ticket status.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#111B2E] px-3 py-2 text-xs text-slate-300">
                <span className="text-cyan-400">Department:</span> {user?.department_name || "Not assigned"}
              </span>
              <span className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#111B2E] px-3 py-2 text-xs text-slate-300">
                <span className="text-cyan-400">Team:</span> {user?.team_name || "Not assigned"}
              </span>
            </div>
          </div>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5"><StatCard label="Total assigned" value={stats.total_tickets ?? counts.total} icon={Ticket} accent="bg-violet-500/10 text-violet-300"/><StatCard label="New / Open" value={stats.open_tickets ?? counts.open} icon={ListTodo} accent="bg-blue-500/10 text-blue-300"/><StatCard label="In progress" value={stats.in_progress_tickets ?? counts.inProgress} icon={TrendingUp} accent="bg-cyan-500/10 text-cyan-300"/><StatCard label="On hold" value={counts.onHold} icon={Clock3} accent="bg-amber-500/10 text-amber-300"/><StatCard label="Resolved / Closed" value={counts.resolved || stats.resolved_tickets || 0} icon={CheckCircle2} accent="bg-emerald-500/10 text-emerald-300"/></section>
          <section className="rounded-2xl border border-slate-800 bg-[#111B2E] p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-semibold">Your work queue</h3><p className="mt-1 text-sm text-slate-400">Critical and high-priority tickets are shown first in the queue.</p></div><button type="button" onClick={() => setActiveTab("Work Queue")} className="rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold hover:bg-violet-500">Open Work Queue</button></div></section>
          <div className="rounded-2xl border border-slate-800 bg-[#111B2E] p-5"><h3 className="font-semibold">Recent assigned tickets</h3><div className="mt-4 space-y-3">{tickets.slice(0,5).map(ticket => <div key={ticket.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3"><div><p className="text-sm font-medium">{ticket.title}</p><p className="mt-1 text-xs text-slate-500">Ticket #{ticket.id} · {ticket.category}</p></div><span className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs capitalize text-slate-300">{ticket.status?.replaceAll("_"," ")}</span></div>)}{!loading && tickets.length===0 && <p className="py-4 text-sm text-slate-500">No tickets assigned yet.</p>}</div></div>
        </>}
        {activeTab === "Work Queue" && <>
          <section className="rounded-2xl border border-slate-800 bg-[#111B2E] p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-semibold">My Work Queue</h2><p className="mt-1 text-sm text-slate-400">Search, filter, update status, discuss issues and monitor SLA.</p></div><button type="button" onClick={fetchDashboard} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800 disabled:opacity-50"><RefreshCw size={16} className={loading ? "animate-spin" : ""}/> Refresh queue</button></div>
            <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_220px]"><div className="relative"><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by ticket title, ID, category..." className="w-full rounded-xl border border-slate-700 bg-slate-900 py-3 pl-10 pr-4 text-sm text-white outline-none focus:border-violet-500"/></div><select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white outline-none focus:border-violet-500"><option value="all">All statuses</option><option value="open">Open</option><option value="in_progress">In progress</option><option value="on_hold">On hold</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select></div>
            {!loading && tickets.length>0 && <p className="mt-3 text-xs text-slate-500">Showing {visibleTickets.length} of {tickets.length} assigned tickets</p>}
          </section>
          <TicketWorkspace role="technician" tickets={visibleTickets} loading={loading} error="" onRefresh={fetchDashboard} view="list"/>
        </>}
        {activeTab === "Knowledge Base" && <KnowledgeBase/>}
        {activeTab === "Notifications" && <NotificationCenter/>}
        {activeTab === "Profile" && <ProfilePanel user={user}/>}
        {activeTab === "Settings" && <section className="mx-auto max-w-3xl space-y-5"><div><h2 className="text-2xl font-bold">Settings</h2><p className="mt-1 text-sm text-slate-400">Personalize your technician workspace.</p></div><AppearanceSettings/></section>}
        {activeTab === "Account & Security" && <AccountSecurity/>}
      </div>
    </main>
  </div>;
}
export default TechnicianDashboard;
