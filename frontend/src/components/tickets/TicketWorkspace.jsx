import { useState } from "react";
import { MessageSquare, Send, PlusCircle, RefreshCw, UserRound, CheckCircle2, RotateCcw, Clock3 } from "lucide-react";
import api from "../../services/api";
import SLAStatus from "./SLAStatus";

const initialForm = { title: "", description: "", category: "software", priority: "medium" };

function TicketWorkspace({ role, tickets, loading, error, onRefresh, view = "all" }) {
  const [form, setForm] = useState(initialForm);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState("");
  const [createdTicket, setCreatedTicket] = useState(null);
  const [aiPredicting, setAiPredicting] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState(null);
  const [aiError, setAiError] = useState("");
  const [openComments, setOpenComments] = useState({});
  const [comments, setComments] = useState({});
  const [drafts, setDrafts] = useState({});
  const [busy, setBusy] = useState({});

  const updateForm = (key, value) => {
    setForm(current => ({ ...current, [key]: value }));
    if (key === "title" || key === "description") {
      setAiSuggestion(null);
      setAiError("");
    }
  };

  const getAICategorySuggestion = async () => {
    if (form.title.trim().length < 5 || form.description.trim().length < 10) {
      setAiError("Enter a title (at least 5 characters) and description (at least 10 characters) first.");
      return;
    }
    setAiPredicting(true);
    setAiError("");
    setAiSuggestion(null);
    try {
      const response = await api.post("/tickets/ai-predict", {
        title: form.title,
        description: form.description
      });
      setAiSuggestion(response.data);
    } catch (err) {
      setAiError(err.response?.data?.detail || "AI suggestion is unavailable. You can still choose a category manually.");
    } finally {
      setAiPredicting(false);
    }
  };

  const createTicket = async event => {
    event.preventDefault();
    setCreating(true);
    setFormError("");
    try {
      const response = await api.post("/tickets/", form);
      setCreatedTicket(response.data);
      setForm(initialForm);
      setAiSuggestion(null);
      setAiError("");
      // Ticket creation has succeeded even if refreshing the list later fails.
      try {
        await onRefresh();
      } catch {
        // Keep the success confirmation visible; the user can refresh the list.
      }
    } catch (err) {
      setFormError(err.response?.data?.detail || "Ticket could not be created.");
    } finally {
      setCreating(false);
    }
  };

  const toggleComments = async ticketId => {
    const willOpen = !openComments[ticketId];
    setOpenComments(current => ({ ...current, [ticketId]: willOpen }));
    if (willOpen && !comments[ticketId]) {
      try {
        const response = await api.get(`/tickets/${ticketId}/comments`);
        setComments(current => ({ ...current, [ticketId]: response.data }));
      } catch {
        setComments(current => ({ ...current, [ticketId]: [] }));
      }
    }
  };

  const sendComment = async ticketId => {
    const message = (drafts[ticketId] || "").trim();
    if (!message) return;
    setBusy(current => ({ ...current, [`comment-${ticketId}`]: true }));
    try {
      await api.post(`/tickets/${ticketId}/comments`, { message });
      const response = await api.get(`/tickets/${ticketId}/comments`);
      setComments(current => ({ ...current, [ticketId]: response.data }));
      setDrafts(current => ({ ...current, [ticketId]: "" }));
      await onRefresh();
    } catch (err) {
      window.alert(err.response?.data?.detail || "Unable to send comment.");
    } finally {
      setBusy(current => ({ ...current, [`comment-${ticketId}`]: false }));
    }
  };

  const changeStatus = async (ticketId, status) => {
    setBusy(current => ({ ...current, [ticketId]: true }));
    try {
      await api.patch(`/tickets/${ticketId}/status`, { status });
      await onRefresh();
      if (comments[ticketId]) {
        const response = await api.get(`/tickets/${ticketId}/comments`);
        setComments(current => ({ ...current, [ticketId]: response.data }));
      }
    } catch (err) {
      window.alert(err.response?.data?.detail || "Unable to update ticket status.");
    } finally {
      setBusy(current => ({ ...current, [ticketId]: false }));
    }
  };

  return (
    <div className="space-y-6">

      {createdTicket && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ticket-created-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-emerald-500/30 bg-[#111B2E] p-6 shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15">
              <CheckCircle2 className="text-emerald-400" size={30} />
            </div>
            <h3 id="ticket-created-title" className="mt-4 text-center text-xl font-bold text-white">
              Ticket Created Successfully!
            </h3>
            <p className="mt-2 text-center text-sm text-slate-400">
              Your IT support request has been submitted.
            </p>
            <div className="mt-5 rounded-xl border border-slate-700 bg-slate-900/70 p-4 text-center">
              <p className="text-xs uppercase tracking-wide text-slate-500">Ticket ID</p>
              <p className="mt-1 text-2xl font-bold text-emerald-300">
                #{createdTicket.id}
              </p>
              <p className="mt-2 text-sm capitalize text-slate-300">
                Status: {createdTicket.status?.replaceAll("_", " ") || "Open"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCreatedTicket(null)}
              className="mt-5 w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-500"
            >
              Done
            </button>
          </div>
        </div>
      )}


      {role === "employee" && view !== "list" && (
        <section className="rounded-2xl border border-slate-800 bg-[#111B2E] p-5">
          <div className="mb-4 flex items-center gap-2">
            <PlusCircle className="text-violet-400" size={20}/>
            <div>
              <h2 className="text-xl font-semibold">Create Support Ticket</h2>
              <p className="text-sm text-slate-400">Describe your IT issue and submit a support request.</p>
            </div>
          </div>
          <form onSubmit={createTicket} className="grid gap-4 md:grid-cols-2">
            <input required minLength={5} maxLength={150} value={form.title} onChange={e => updateForm("title", e.target.value)} placeholder="Ticket title" className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white outline-none focus:border-violet-500 md:col-span-2"/>
            <textarea required minLength={10} rows={4} value={form.description} onChange={e => updateForm("description", e.target.value)} placeholder="Explain the issue in detail..." className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white outline-none focus:border-violet-500 md:col-span-2"/>
            <div className="md:col-span-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={getAICategorySuggestion}
                disabled={aiPredicting || form.title.trim().length < 5 || form.description.trim().length < 10}
                className="inline-flex items-center gap-2 rounded-xl border border-violet-500/50 bg-violet-500/10 px-4 py-2.5 text-sm font-semibold text-violet-200 hover:bg-violet-500/20 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {aiPredicting ? <RefreshCw size={15} className="animate-spin"/> : <span>✦</span>}
                {aiPredicting ? "Analysing ticket..." : "Suggest Category with AI"}
              </button>
              <span className="text-xs text-slate-500">AI suggestion only. You remain in control.</span>
            </div>

            {aiSuggestion && (
              <div className="md:col-span-2 rounded-xl border border-violet-500/30 bg-violet-500/10 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-violet-200">AI category suggestion: <span className="capitalize">{aiSuggestion.category}</span></p>
                    <p className="mt-1 text-xs text-slate-400">
                      Model score: {(aiSuggestion.confidence * 100).toFixed(1)}% · {aiSuggestion.model_version}
                    </p>
                    <p className="mt-1 text-xs text-amber-300">
                      {aiSuggestion.is_confident ? "Review the suggestion before applying it." : "Low-confidence suggestion. Please review carefully or choose manually."}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateForm("category", aiSuggestion.category)}
                    className="rounded-lg bg-violet-600 px-3 py-2 text-sm font-semibold text-white hover:bg-violet-500"
                  >
                    Use suggestion
                  </button>
                </div>
              </div>
            )}
            {aiError && <p className="md:col-span-2 text-sm text-amber-300">{aiError}</p>}
            <select value={form.category} onChange={e => updateForm("category", e.target.value)} className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white">
              {["hardware", "software", "network", "account", "security", "other"].map(x => <option key={x} value={x}>{x[0].toUpperCase()+x.slice(1)}</option>)}
            </select>
            <select value={form.priority} onChange={e => updateForm("priority", e.target.value)} className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white">
              {["low", "medium", "high", "critical"].map(x => <option key={x} value={x}>{x[0].toUpperCase()+x.slice(1)} Priority</option>)}
            </select>
            {formError && <p className="text-sm text-red-400 md:col-span-2">{formError}</p>}
            <div className="md:col-span-2">
              <button disabled={creating} className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50">
                {creating ? <RefreshCw size={16} className="animate-spin"/> : <PlusCircle size={16}/>}
                {creating ? "Creating..." : "Submit Ticket"}
              </button>
            </div>
          </form>
        </section>
      )}

      {view !== "create" && <section className="rounded-2xl border border-slate-800 bg-[#111B2E] p-5">
        <div className="mb-5">
          <h2 className="text-xl font-semibold">{role === "employee" ? "My Support Tickets" : "Assigned Work Items"}</h2>
          <p className="mt-1 text-sm text-slate-400">Review ticket details, communicate with the requester and manage progress.</p>
        </div>
        {error && <p className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">{error}</p>}
        {loading ? <div className="py-10 text-center text-slate-400">Loading tickets...</div> :
          tickets.length === 0 ? <div className="py-10 text-center text-slate-400">{role === "technician" ? "No tickets match this filter. Try another status or refresh the queue." : "No tickets yet. Create your first support ticket above."}</div> :
          <div className="space-y-5">
            {tickets.map(ticket => (
              <article key={ticket.id} className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-white">{ticket.title}</h3>
                    <p className="mt-1 text-xs text-slate-500">Ticket #{ticket.id} · {ticket.category}</p>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="rounded-lg bg-violet-500/10 px-3 py-2 capitalize text-violet-300">{ticket.priority} priority</span>
                    <span className="rounded-lg bg-slate-700/70 px-3 py-2 capitalize text-slate-200">{ticket.status?.replaceAll("_", " ")}</span>
                  </div>
                </div>
                <p className="my-4 whitespace-pre-wrap text-sm text-slate-300">{ticket.description}</p>
                {role === "employee" && (
                  <div className="mb-4 flex items-center gap-3 rounded-xl border border-slate-700/70 bg-slate-800/40 p-3">
                    <UserRound size={20} className="text-violet-400"/>
                    <div><p className="text-xs text-slate-400">Assigned Technician</p><p className="text-sm font-medium text-white">{ticket.technician?.full_name || "Not Assigned Yet"}</p></div>
                  </div>
                )}
                <SLAStatus ticket={ticket}/>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button onClick={() => toggleComments(ticket.id)} className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:bg-slate-800">
                    <MessageSquare size={16}/>{openComments[ticket.id] ? "Hide discussion" : "Comments"}
                  </button>
                  {role === "technician" && ticket.status === "open" && <button disabled={busy[ticket.id]} onClick={() => changeStatus(ticket.id, "in_progress")} className="rounded-lg bg-blue-600/90 px-3 py-2 text-sm font-medium hover:bg-blue-500 disabled:opacity-50">Start Work</button>}
                  {role === "technician" && ticket.status === "in_progress" && <>
                    <button disabled={busy[ticket.id]} onClick={() => changeStatus(ticket.id, "on_hold")} className="inline-flex items-center gap-2 rounded-lg bg-amber-600/90 px-3 py-2 text-sm font-medium hover:bg-amber-500 disabled:opacity-50"><Clock3 size={15}/> Put On Hold</button>
                    <button disabled={busy[ticket.id]} onClick={() => changeStatus(ticket.id, "resolved")} className="inline-flex items-center gap-2 rounded-lg bg-emerald-600/90 px-3 py-2 text-sm font-medium hover:bg-emerald-500 disabled:opacity-50"><CheckCircle2 size={15}/> Mark Resolved</button>
                  </>}
                  {role === "technician" && ticket.status === "on_hold" && <>
                    <button disabled={busy[ticket.id]} onClick={() => changeStatus(ticket.id, "in_progress")} className="rounded-lg bg-blue-600/90 px-3 py-2 text-sm font-medium hover:bg-blue-500 disabled:opacity-50">Resume Work</button>
                    <button disabled={busy[ticket.id]} onClick={() => changeStatus(ticket.id, "resolved")} className="rounded-lg bg-emerald-600/90 px-3 py-2 text-sm font-medium hover:bg-emerald-500 disabled:opacity-50">Mark Resolved</button>
                  </>}
                  {role === "employee" && ticket.status === "resolved" && <>
                    <button disabled={busy[ticket.id]} onClick={() => changeStatus(ticket.id, "closed")} className="inline-flex items-center gap-2 rounded-lg bg-emerald-600/90 px-3 py-2 text-sm font-medium hover:bg-emerald-500 disabled:opacity-50"><CheckCircle2 size={15}/> Confirm & Close</button>
                    <button disabled={busy[ticket.id]} onClick={() => changeStatus(ticket.id, "in_progress")} className="inline-flex items-center gap-2 rounded-lg border border-amber-500/40 px-3 py-2 text-sm text-amber-300 hover:bg-amber-500/10 disabled:opacity-50"><RotateCcw size={15}/> Reopen Issue</button>
                  </>}
                </div>
                {openComments[ticket.id] && (
                  <div className="mt-4 rounded-xl border border-slate-700 bg-slate-950/70 p-4">
                    <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white"><MessageSquare size={16}/> Ticket Discussion</h4>
                    <div className="max-h-64 space-y-3 overflow-y-auto">
                      {(comments[ticket.id] || []).length === 0 ? <p className="text-sm text-slate-500">No comments yet. Start the conversation.</p> :
                        comments[ticket.id].map(comment => <div key={comment.id} className="rounded-lg bg-slate-800/80 p-3">
                          <p className="whitespace-pre-wrap text-sm text-slate-200">{comment.message}</p>
                          <p className="mt-2 text-xs text-slate-500">User #{comment.user_id} · {comment.created_at ? new Date(comment.created_at).toLocaleString() : ""}</p>
                        </div>)}
                    </div>
                    <div className="mt-3 flex gap-2">
                      <input value={drafts[ticket.id] || ""} onChange={e => setDrafts(current => ({...current, [ticket.id]: e.target.value}))} onKeyDown={e => { if (e.key === "Enter") sendComment(ticket.id); }} placeholder="Write a comment..." className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-violet-500"/>
                      <button disabled={busy[`comment-${ticket.id}`] || !(drafts[ticket.id] || "").trim()} onClick={() => sendComment(ticket.id)} className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-3 py-2 text-sm text-white disabled:opacity-40"><Send size={15}/> Send</button>
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>
        }
      </section>}
    </div>
  );
}

export default TicketWorkspace;
