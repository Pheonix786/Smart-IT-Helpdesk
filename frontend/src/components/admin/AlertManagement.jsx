import { useEffect, useMemo, useState } from "react";
import { Megaphone, Search, Users, Send, RefreshCw, CheckCircle2, AlertTriangle } from "lucide-react";
import api from "../../services/api";

export default function AlertManagement() {
  const [recipients, setRecipients] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [sendToAll, setSendToAll] = useState(false);
  const [search, setSearch] = useState("");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadRecipients = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/admin/alerts/recipients");
      setRecipients(Array.isArray(response.data) ? response.data : []);
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to load active users.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadRecipients(); }, []);

  const filteredRecipients = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return recipients;
    return recipients.filter(user =>
      `${user.full_name} ${user.email} ${user.role}`.toLowerCase().includes(term)
    );
  }, [recipients, search]);

  const toggleRecipient = id => {
    setSelectedIds(current => current.includes(id)
      ? current.filter(value => value !== id)
      : [...current, id]);
  };

  const submit = async event => {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (!title.trim() || !message.trim()) {
      setError("Enter both an alert title and message.");
      return;
    }
    if (!sendToAll && selectedIds.length === 0) {
      setError("Select at least one recipient or choose all active users.");
      return;
    }
    if (!window.confirm(sendToAll
      ? `Send this alert to all ${recipients.length} active users?`
      : `Send this alert to ${selectedIds.length} selected user(s)?`)) return;

    setSending(true);
    try {
      const response = await api.post("/admin/alerts", {
        title: title.trim(),
        message: message.trim(),
        send_to_all: sendToAll,
        recipient_ids: sendToAll ? [] : selectedIds,
      });
      setSuccess(`${response.data.recipient_count} user(s) received the alert.`);
      setTitle("");
      setMessage("");
      setSelectedIds([]);
      setSendToAll(false);
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to send alert.");
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="mx-auto max-w-4xl space-y-6">
      <div>
        <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-violet-500/20 bg-violet-500/10 px-3 py-1 text-xs font-semibold text-violet-300"><Megaphone size={14}/> Admin communication</div>
        <h2 className="text-2xl font-bold text-white">Send an alert</h2>
        <p className="mt-1 text-sm text-slate-400">Send a personal announcement to one or more users, or broadcast it to every active account.</p>
      </div>

      {success && <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-sm text-emerald-300"><CheckCircle2 size={17}/>{success}</div>}
      {error && <div className="flex items-center gap-2 rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-sm text-rose-300"><AlertTriangle size={17}/>{error}</div>}

      <form onSubmit={submit} className="space-y-5 rounded-2xl border border-slate-800 bg-[#111B2E] p-5 sm:p-6">
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-200">Recipients</label>
          <div className="grid gap-3 sm:grid-cols-2">
            <button type="button" onClick={() => setSendToAll(false)} className={`rounded-xl border p-4 text-left transition ${!sendToAll ? "border-violet-500/60 bg-violet-500/10" : "border-slate-700 hover:bg-slate-800"}`}>
              <span className="flex items-center gap-2 font-semibold text-white"><Users size={17}/> Selected users</span>
              <span className="mt-1 block text-xs text-slate-400">Choose one person or multiple people.</span>
            </button>
            <button type="button" onClick={() => setSendToAll(true)} className={`rounded-xl border p-4 text-left transition ${sendToAll ? "border-violet-500/60 bg-violet-500/10" : "border-slate-700 hover:bg-slate-800"}`}>
              <span className="flex items-center gap-2 font-semibold text-white"><Megaphone size={17}/> All active users</span>
              <span className="mt-1 block text-xs text-slate-400">Broadcast to every active account.</span>
            </button>
          </div>
        </div>

        {!sendToAll && <div className="rounded-xl border border-slate-700 bg-[#0B1322] p-3">
          <div className="mb-3 flex items-center justify-between gap-3"><p className="text-sm font-medium text-slate-200">Select recipients</p><span className="text-xs text-violet-300">{selectedIds.length} selected</span></div>
          <div className="relative mb-3"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"/><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search name, email or role" className="w-full rounded-lg border border-slate-700 bg-[#111B2E] py-2.5 pl-9 pr-3 text-sm text-white outline-none focus:border-violet-500"/></div>
          <div className="max-h-64 space-y-1 overflow-y-auto">
            {loading ? <div className="flex justify-center py-6 text-slate-400"><RefreshCw className="animate-spin"/></div> : filteredRecipients.map(user => <label key={user.id} className="flex cursor-pointer items-center gap-3 rounded-lg p-2.5 hover:bg-slate-800/70">
              <input type="checkbox" checked={selectedIds.includes(user.id)} onChange={() => toggleRecipient(user.id)} className="h-4 w-4 accent-violet-500"/>
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-slate-200">{user.full_name}</span><span className="block truncate text-xs text-slate-500">{user.email}</span></span>
              <span className="rounded-full bg-slate-800 px-2 py-1 text-[10px] capitalize text-slate-400">{user.role}</span>
            </label>)}
            {!loading && filteredRecipients.length === 0 && <p className="py-5 text-center text-sm text-slate-500">No matching active users.</p>}
          </div>
          <div className="mt-3 flex justify-between border-t border-slate-800 pt-3"><button type="button" onClick={() => setSelectedIds(filteredRecipients.map(user => user.id))} className="text-xs text-violet-300 hover:text-violet-200">Select filtered</button><button type="button" onClick={() => setSelectedIds([])} className="text-xs text-slate-400 hover:text-white">Clear selection</button></div>
        </div>}

        {sendToAll && <p className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-xs text-amber-200">This alert will be delivered to all active accounts, including administrators and technicians. The recipient count is recalculated securely by the backend when you send.</p>}

        <div><label className="mb-2 block text-sm font-medium text-slate-200">Alert title</label><input maxLength={150} value={title} onChange={event => setTitle(event.target.value)} placeholder="e.g. Scheduled maintenance notice" className="w-full rounded-xl border border-slate-700 bg-[#0B1322] px-4 py-3 text-sm text-white outline-none focus:border-violet-500"/></div>
        <div><label className="mb-2 block text-sm font-medium text-slate-200">Message</label><textarea maxLength={10000} rows={6} value={message} onChange={event => setMessage(event.target.value)} placeholder="Write the announcement or instructions..." className="w-full resize-y rounded-xl border border-slate-700 bg-[#0B1322] px-4 py-3 text-sm text-white outline-none focus:border-violet-500"/></div>
        <div className="flex flex-col gap-3 border-t border-slate-800 pt-4 sm:flex-row sm:items-center sm:justify-between"><p className="text-xs text-slate-500">Recipients receive a normal in-app notification in their bell and Notification Centre.</p><button type="submit" disabled={sending || loading || (!sendToAll && selectedIds.length === 0)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50">{sending ? <RefreshCw size={16} className="animate-spin"/> : <Send size={16}/>}Send alert</button></div>
      </form>
    </section>
  );
}
