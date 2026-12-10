import { useEffect, useMemo, useState } from "react";
import {
  Search,
  RefreshCw,
  Ticket,
  UserRound,
  CheckCircle2,
  AlertCircle,
  Clock,
  UserPlus,
  Users,
  Activity,
  Sparkles,
  BrainCircuit,
  BriefcaseBusiness,
  X
} from "lucide-react";

import api from "../../services/api";
import SLAStatus from "../tickets/SLAStatus";

const ACTIVE_STATUSES = new Set(["open", "in_progress", "on_hold"]);

function TicketManagement() {
  const [tickets, setTickets] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [selectedTechnicians, setSelectedTechnicians] = useState({});
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [assignmentFilter, setAssignmentFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [assigningId, setAssigningId] = useState(null);
  const [suggestingId, setSuggestingId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [smartRecommendations, setSmartRecommendations] = useState({});
  const [routingId, setRoutingId] = useState(null);
  const [selectedDescription, setSelectedDescription] = useState(null);

  const fetchData = async () => {
    setLoading(true);
    setError("");
    try {
      const [ticketResponse, technicianResponse] = await Promise.all([
        api.get("/admin/tickets"),
        api.get("/admin/technicians")
      ]);

      const ticketData = Array.isArray(ticketResponse.data) ? ticketResponse.data : [];
      const technicianData = Array.isArray(technicianResponse.data) ? technicianResponse.data : [];

      setTickets(ticketData);
      setTechnicians(technicianData);

      const assignments = {};
      ticketData.forEach(ticket => {
        if (ticket.assigned_to) assignments[ticket.id] = String(ticket.assigned_to);
      });
      setSelectedTechnicians(assignments);
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to load ticket and technician data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Workload is calculated from current ticket records; active = open, in progress or on hold.
  const workload = useMemo(() => technicians.map(technician => {
    const assigned = tickets.filter(ticket => ticket.assigned_to === technician.id);
    const active = assigned.filter(ticket => ACTIVE_STATUSES.has(ticket.status));
    const inProgress = assigned.filter(ticket => ticket.status === "in_progress");
    const resolved = assigned.filter(ticket => ["resolved", "closed"].includes(ticket.status));

    return {
      ...technician,
      total: assigned.length,
      active: active.length,
      inProgress: inProgress.length,
      resolved: resolved.length
    };
  }).sort((a, b) => a.active - b.active || a.total - b.total || a.id - b.id), [technicians, tickets]);

  const leastLoadedTechnician = workload[0] || null;

  const filteredTickets = useMemo(() => {
    const priorityRank = { critical: 0, high: 1, medium: 2, low: 3 };

    return tickets.filter(ticket => {
      const searchable = [
        ticket.id, ticket.title, ticket.description, ticket.category,
        ticket.priority, ticket.status, ticket.assigned_to,
        ticket.creator?.full_name, ticket.creator?.email
      ].join(" ").toLowerCase();

      const matchesSearch = searchable.includes(search.toLowerCase());
      const matchesStatus = statusFilter === "all" || ticket.status === statusFilter;
      const matchesPriority = priorityFilter === "all" || ticket.priority === priorityFilter;
      const matchesAssignment =
        assignmentFilter === "all" ||
        (assignmentFilter === "unassigned" && !ticket.assigned_to) ||
        (assignmentFilter === "assigned" && Boolean(ticket.assigned_to));

      return matchesSearch && matchesStatus && matchesPriority && matchesAssignment;
    }).sort((a, b) => {
      // Keep urgent tickets at the top; within a priority, show unassigned tickets first.
      const priorityDifference =
        (priorityRank[a.priority] ?? 99) - (priorityRank[b.priority] ?? 99);
      if (priorityDifference !== 0) return priorityDifference;
      if (Boolean(a.assigned_to) !== Boolean(b.assigned_to)) {
        return a.assigned_to ? 1 : -1;
      }
      return new Date(a.created_at || 0) - new Date(b.created_at || 0);
    });
  }, [tickets, search, statusFilter, priorityFilter, assignmentFilter]);

  const suggestTechnician = ticketId => {
    if (!leastLoadedTechnician) {
      setError("No active technicians are available for assignment.");
      return;
    }
    setSelectedTechnicians(previous => ({
      ...previous,
      [ticketId]: String(leastLoadedTechnician.id)
    }));
    setSuggestingId(ticketId);
    setError("");
    setSuccess(`Suggested ${leastLoadedTechnician.full_name} based on the lowest active workload. Review and click Assign.`);
  };


const fetchSmartRecommendations = async ticketId => {
  setRoutingId(ticketId);
  setError("");
  setSuccess("");
  try {
    const response = await api.get(`/admin/tickets/${ticketId}/recommendations`);
    const recommendations = response.data?.recommendations || [];
    setSmartRecommendations(previous => ({
      ...previous,
      [ticketId]: recommendations
    }));
    if (recommendations.length === 0) {
      setSuccess("No active technicians are currently available.");
    }
  } catch (err) {
    setError(err.response?.data?.detail || "Unable to generate smart technician recommendations.");
  } finally {
    setRoutingId(null);
  }
};

const chooseSmartRecommendation = (ticketId, technicianId, technicianName) => {
  setSelectedTechnicians(previous => ({
    ...previous,
    [ticketId]: String(technicianId)
  }));
  setSuccess(`${technicianName} selected. Review the assignment and click Assign.`);
  setError("");
};

  const assignTicket = async ticketId => {
    const technicianId = selectedTechnicians[ticketId];
    if (!technicianId) {
      setError("Please select a technician before assigning.");
      return;
    }

    setAssigningId(ticketId);
    setError("");
    setSuccess("");
    try {
      const response = await api.patch(`/admin/tickets/${ticketId}/assign`, {
        technician_id: Number(technicianId)
      });
      setTickets(previous => previous.map(ticket =>
        ticket.id === ticketId ? response.data : ticket
      ));
      const assignedTech = technicians.find(tech => tech.id === Number(technicianId));
      setSuccess(`Ticket #${ticketId} assigned to ${assignedTech?.full_name || "technician"} successfully.`);
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to assign ticket.");
    } finally {
      setAssigningId(null);
      setSuggestingId(null);
    }
  };

  const getTechnicianName = id =>
    technicians.find(technician => technician.id === id)?.full_name || "Unknown technician";

  const statusStyle = {
    open: "border-amber-500/20 bg-amber-500/10 text-amber-300",
    in_progress: "border-blue-500/20 bg-blue-500/10 text-blue-300",
    on_hold: "border-orange-500/20 bg-orange-500/10 text-orange-300",
    resolved: "border-emerald-500/20 bg-emerald-500/10 text-emerald-300",
    closed: "border-slate-600 bg-slate-700/40 text-slate-300"
  };

  const priorityStyle = {
    low: "text-slate-400",
    medium: "text-blue-300",
    high: "text-orange-300",
    critical: "text-red-300"
  };

  const summary = [
    { label: "All tickets", value: tickets.length, icon: Ticket, tone: "text-violet-300" },
    { label: "Unassigned", value: tickets.filter(t => !t.assigned_to).length, icon: UserPlus, tone: "text-amber-300" },
    { label: "In progress", value: tickets.filter(t => t.status === "in_progress").length, icon: Activity, tone: "text-blue-300" },
    { label: "Resolved / closed", value: tickets.filter(t => ["resolved", "closed"].includes(t.status)).length, icon: CheckCircle2, tone: "text-emerald-300" }
  ];

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center gap-3 text-slate-400">
        <RefreshCw className="animate-spin" size={20} />
        Loading ticket management...
      </div>
    );
  }

  return (
    <div className="space-y-7 text-white">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-medium text-violet-300">ADMIN CONTROL CENTER</p>
          <h2 className="mt-1 text-2xl font-bold">Ticket Assignment & Workload</h2>
          <p className="mt-2 text-sm text-slate-400">
            Track incoming requests, balance technician workloads and monitor SLA deadlines.
          </p>
        </div>
        <button onClick={fetchData} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 px-4 py-3 text-sm hover:bg-slate-800">
          <RefreshCw size={17} /> Refresh data
        </button>
      </header>

      {selectedDescription && (
        <div
          className="fixed inset-0 z-[140] flex items-center justify-center bg-slate-950/85 p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-ticket-description-title"
          onMouseDown={event => {
            if (event.target === event.currentTarget) setSelectedDescription(null);
          }}
        >
          <section className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-violet-500/30 bg-[#111B2E] shadow-2xl">
            <header className="flex items-center justify-between gap-3 border-b border-slate-700 px-4 py-4 sm:px-5">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-violet-300">Ticket #{selectedDescription.ticketId}</p>
                <h3 id="admin-ticket-description-title" className="mt-1 truncate font-semibold text-white">{selectedDescription.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDescription(null)}
                aria-label="Close full description"
                className="shrink-0 rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X size={19}/>
              </button>
            </header>
            <div className="overflow-y-auto px-4 py-5 sm:px-6">
              <div className="whitespace-pre-wrap break-words text-sm leading-7 text-slate-200">{selectedDescription.description}</div>
            </div>
            <footer className="border-t border-slate-700 p-3 sm:px-5">
              <button
                type="button"
                onClick={() => setSelectedDescription(null)}
                className="w-full rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-500"
              >
                Close
              </button>
            </footer>
          </section>
        </div>
      )}

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
          <AlertCircle size={18} className="mt-0.5 shrink-0" /> {error}
        </div>
      )}
      {success && (
        <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300">
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" /> {success}
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summary.map(item => {
          const Icon = item.icon;
          return (
            <article key={item.label} className="rounded-2xl border border-slate-800 bg-[#111B2E] p-5">
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-400">{item.label}</span>
                <Icon size={20} className={item.tone} />
              </div>
              <p className="mt-3 text-3xl font-bold tabular-nums">{item.value}</p>
            </article>
          );
        })}
      </section>

      <section className="space-y-4 rounded-2xl border border-slate-800 bg-[#111B2E] p-5">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <div className="flex items-center gap-2">
              <Users className="text-violet-300" size={20} />
              <h3 className="text-lg font-semibold">Technician workload</h3>
            </div>
            <p className="mt-1 text-sm text-slate-400">
              Active load counts open, in-progress and on-hold tickets. Suggestions use the lowest active load.
            </p>
          </div>
          {leastLoadedTechnician && (
            <span className="text-xs text-emerald-300">
              Lowest current load: {leastLoadedTechnician.full_name} ({leastLoadedTechnician.active} active)
            </span>
          )}
        </div>

        {workload.length === 0 ? (
          <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-5 text-sm text-amber-300">
            No active technicians are available. Add or activate a technician before assigning tickets.
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {workload.map(tech => {
              const maxLoad = Math.max(1, ...workload.map(item => item.active));
              const percentage = Math.round((tech.active / maxLoad) * 100);
              return (
                <article key={tech.id} className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="rounded-xl bg-violet-500/10 p-2.5 text-violet-300"><UserRound size={19} /></div>
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{tech.full_name}</p>
                        <p className="truncate text-xs text-slate-500">{tech.email}</p>
                      </div>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs ${tech.is_active ? "bg-emerald-500/10 text-emerald-300" : "bg-slate-700 text-slate-400"}`}>
                      {tech.is_active ? "Active" : "Inactive"}
                    </span>
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-2">
                    <div><p className="text-xl font-bold">{tech.active}</p><p className="text-[11px] text-slate-500">Active load</p></div>
                    <div><p className="text-xl font-bold">{tech.inProgress}</p><p className="text-[11px] text-slate-500">In progress</p></div>
                    <div><p className="text-xl font-bold">{tech.resolved}</p><p className="text-[11px] text-slate-500">Resolved</p></div>
                  </div>
                  <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-800">
                    <div className="h-full rounded-full bg-violet-500 transition-all" style={{ width: `${percentage}%` }} />
                  </div>
                  <p className="mt-2 text-xs text-slate-500">{tech.total} total assigned tickets</p>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div>
          <h3 className="text-lg font-semibold">Ticket queue</h3>
          <p className="mt-1 text-sm text-slate-400">Assign unassigned tickets or reassign existing work when needed.</p>
        </div>

        <div className="grid gap-3 xl:grid-cols-[minmax(220px,1fr)_repeat(3,minmax(150px,190px))]">
          <div className="flex items-center gap-3 rounded-xl border border-slate-700 bg-[#111B2E] px-4">
            <Search size={18} className="shrink-0 text-slate-500" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search ticket, category, ID..." className="w-full bg-transparent py-3 text-sm outline-none" />
          </div>
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="rounded-xl border border-slate-700 bg-[#111B2E] px-4 py-3 text-sm text-white">
            <option value="all">All statuses</option><option value="open">Open</option><option value="in_progress">In progress</option><option value="on_hold">On hold</option><option value="resolved">Resolved</option><option value="closed">Closed</option>
          </select>
          <select value={priorityFilter} onChange={e => setPriorityFilter(e.target.value)} className="rounded-xl border border-slate-700 bg-[#111B2E] px-4 py-3 text-sm text-white">
            <option value="all">All priorities</option><option value="critical">Critical</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option>
          </select>
          <select value={assignmentFilter} onChange={e => setAssignmentFilter(e.target.value)} className="rounded-xl border border-slate-700 bg-[#111B2E] px-4 py-3 text-sm text-white">
            <option value="all">All assignments</option><option value="unassigned">Unassigned only</option><option value="assigned">Assigned only</option>
          </select>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#111B2E]">
          <div className="flex items-center justify-between border-b border-slate-800 p-5">
            <div>
              <h4 className="font-semibold">All support tickets</h4>
              <p className="mt-1 text-xs text-slate-500">{filteredTickets.length} ticket(s) match the current filters</p>
            </div>
            <BriefcaseBusiness className="text-violet-300" size={20} />
          </div>

          {filteredTickets.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">No tickets match your search or filters.</div>
          ) : (
            <div className="divide-y divide-slate-800">
              {filteredTickets.map(ticket => {
                const selectedId = selectedTechnicians[ticket.id] || "";
                const selectedTech = workload.find(tech => tech.id === Number(selectedId));
                const isUnassigned = !ticket.assigned_to;
                return (
                  <article key={ticket.id} className="grid gap-5 p-5 2xl:grid-cols-[minmax(220px,1.2fr)_minmax(170px,.7fr)_minmax(230px,1fr)_minmax(250px,1fr)] 2xl:items-center">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h5 className="font-semibold">{ticket.title}</h5>
                        <span className="text-xs text-slate-500">#{ticket.id}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedDescription({
                          title: ticket.title,
                          ticketId: ticket.id,
                          description: ticket.description || "No description provided."
                        })}
                        className="mt-1 block w-full rounded-md text-left text-sm text-slate-400 transition hover:text-white focus:outline-none focus:ring-2 focus:ring-violet-500/70"
                        aria-label={`View full description for ticket ${ticket.id}`}
                        title="Click to view full description"
                      >
                        <span className="line-clamp-2 whitespace-pre-wrap break-words">{ticket.description || "No description provided."}</span>
                        <span className="mt-1 inline-block text-xs font-medium text-violet-300">View full description</span>
                      </button>
                      <p className="mt-2 text-xs capitalize text-slate-500">{ticket.category}</p>

                      <div className="mt-3 rounded-lg border border-slate-700/70 bg-slate-900/60 p-3">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                          Raised by
                        </p>
                        <p className="mt-1 flex items-center gap-2 text-sm font-medium text-slate-200">
                          <UserRound size={14} className="shrink-0 text-violet-300" />
                          {ticket.creator?.full_name || `Employee #${ticket.created_by}`}
                        </p>
                        {ticket.creator?.email && (
                          <p className="mt-1 break-all text-xs text-slate-400">
                            {ticket.creator.email}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <span className={`text-sm font-semibold capitalize ${priorityStyle[ticket.priority] || "text-slate-300"}`}>{ticket.priority}</span>
                      <span className={`rounded-lg border px-2.5 py-1 text-xs capitalize ${statusStyle[ticket.status] || statusStyle.open}`}>{ticket.status?.replaceAll("_", " ")}</span>
                    </div>

                    <div className="min-w-0">
                      <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">SLA monitoring</p>
                      <SLAStatus ticket={ticket} />
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs text-slate-500">
                        Currently assigned: <span className={ticket.assigned_to ? "text-slate-200" : "text-amber-300"}>{ticket.assigned_to ? getTechnicianName(ticket.assigned_to) : "Unassigned"}</span>
                      </p>
                      <select
                        value={selectedId}
                        onChange={event => setSelectedTechnicians(previous => ({ ...previous, [ticket.id]: event.target.value }))}
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white outline-none focus:border-violet-500"
                      >
                        <option value="">Select technician</option>
                        {technicians.filter(tech => tech.is_active).map(tech => (
                          <option key={tech.id} value={tech.id}>{tech.full_name} · {workload.find(item => item.id === tech.id)?.active ?? 0} active</option>
                        ))}
                      </select>
                      {selectedTech && (
                        <p className="text-xs text-slate-500">Selected workload: {selectedTech.active} active / {selectedTech.total} total</p>
                      )}
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => fetchSmartRecommendations(ticket.id)}
                          disabled={routingId === ticket.id || technicians.length === 0}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/30 px-3 py-2 text-xs text-cyan-300 hover:bg-cyan-500/10 disabled:opacity-40"
                        >
                          {routingId === ticket.id ? <RefreshCw size={14} className="animate-spin" /> : <BrainCircuit size={14} />}
                          Smart recommend
                        </button>
                        <button
                          type="button"
                          onClick={() => suggestTechnician(ticket.id)}
                          disabled={!leastLoadedTechnician || suggestingId === ticket.id}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/30 px-3 py-2 text-xs text-violet-300 hover:bg-violet-500/10 disabled:opacity-40"
                        >
                          <Sparkles size={14} /> Suggest least-loaded
                        </button>
                        <button
                          type="button"
                          onClick={() => assignTicket(ticket.id)}
                          disabled={assigningId === ticket.id || !selectedId || String(ticket.assigned_to || "") === String(selectedId)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-2 text-xs font-semibold text-white hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          {assigningId === ticket.id ? <RefreshCw size={14} className="animate-spin" /> : <UserPlus size={14} />}
                          {ticket.assigned_to ? "Reassign ticket" : "Assign ticket"}
                        </button>
                      </div>
                      {(smartRecommendations[ticket.id] || []).length > 0 && (
                        <div className="mt-3 space-y-2 rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-3">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-cyan-200">Smart routing · Top recommendations</p>
                            <span className="text-[10px] text-slate-500">Category experience + workload</span>
                          </div>
                          {smartRecommendations[ticket.id].slice(0, 3).map((recommendation, index) => (
                            <div key={recommendation.technician_id} className="flex flex-col gap-2 rounded-lg border border-slate-700/70 bg-slate-900/70 p-2 sm:flex-row sm:items-center sm:justify-between">
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-slate-100">
                                  #{index + 1} {recommendation.technician_name}
                                  <span className="ml-2 text-cyan-300">{recommendation.recommendation_score}/100</span>
                                </p>
                                <p className="mt-1 text-[11px] text-slate-400">
                                  {recommendation.category_resolved_tickets} similar resolved · {recommendation.active_tickets} active
                                </p>
                                <p className="mt-1 text-[10px] text-slate-500">
                                  {(recommendation.reasons || []).join(" · ")}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => chooseSmartRecommendation(ticket.id, recommendation.technician_id, recommendation.technician_name)}
                                className="shrink-0 rounded-lg border border-cyan-500/30 px-3 py-2 text-xs text-cyan-200 hover:bg-cyan-500/10"
                              >
                                Select
                              </button>
                            </div>
                          ))}
                          <p className="text-[10px] text-slate-500">
                            Recommendations are advisory. Selecting a technician does not assign the ticket.
                          </p>
                        </div>
                      )}
                      {isUnassigned && <p className="text-[11px] text-amber-300">This ticket is waiting for assignment.</p>}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export default TicketManagement;
