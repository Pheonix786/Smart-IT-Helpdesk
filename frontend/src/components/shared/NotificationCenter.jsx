import { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck, Clock3, RefreshCw, Ticket, Trash2 } from "lucide-react";
import api from "../../services/api";

export default function NotificationCenter() {
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const [list, count] = await Promise.all([
        api.get("/notifications", { params: { limit: 100 } }),
        api.get("/notifications/unread-count"),
      ]);
      setItems(Array.isArray(list.data) ? list.data : []);
      setUnread(Number(count.data?.unread_count || 0));
      setError("");
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to load notifications.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    refresh();
    const timer = window.setInterval(refresh, 30000);
    const handleUpdated = () => refresh();
    window.addEventListener("helpdesk:notifications-updated", handleUpdated);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("helpdesk:notifications-updated", handleUpdated);
    };
  }, [refresh]);

  const markRead = async item => {
    if (!item.is_read) {
      try {
        await api.patch(`/notifications/${item.id}/read`);
        setItems(current => current.map(n => n.id === item.id ? { ...n, is_read: true } : n));
        setUnread(current => Math.max(0, current - 1));
        window.dispatchEvent(new Event("helpdesk:notifications-updated"));
      } catch (err) { setError(err.response?.data?.detail || "Unable to mark notification as read."); return; }
    }
    if (item.ticket_id) window.dispatchEvent(new CustomEvent("helpdesk:open-ticket", { detail: { ticketId: item.ticket_id } }));
  };

  const markAllRead = async () => {
    try {
      await api.patch("/notifications/read-all");
      setItems(current => current.map(item => ({ ...item, is_read: true })));
      setUnread(0);
      window.dispatchEvent(new Event("helpdesk:notifications-updated"));
    } catch (err) { setError(err.response?.data?.detail || "Unable to mark all notifications as read."); }
  };

  const deleteNotification = async item => {
    try {
      await api.delete(`/notifications/${item.id}`);
      setItems(current => current.filter(n => n.id !== item.id));
      if (!item.is_read) setUnread(current => Math.max(0, current - 1));
      window.dispatchEvent(new Event("helpdesk:notifications-updated"));
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to delete notification.");
    }
  };

  const deleteAll = async () => {
    if (!window.confirm("Delete all notifications from your account? This cannot be undone.")) return;
    try {
      await api.delete("/notifications");
      setItems([]);
      setUnread(0);
      window.dispatchEvent(new Event("helpdesk:notifications-updated"));
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to delete notifications.");
    }
  };

  return <section className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-2xl font-bold text-white">Notifications</h2><p className="mt-1 text-sm text-slate-400">Updates related to your account and your tickets.</p></div>
      <div className="flex items-center gap-2"><span className="rounded-full bg-violet-500/10 px-3 py-1.5 text-xs font-semibold text-violet-300">{unread} unread</span><button type="button" onClick={refresh} className="rounded-xl border border-slate-700 p-2.5 text-slate-300 hover:bg-slate-800" title="Refresh"><RefreshCw size={17}/></button>{unread > 0 && <button type="button" onClick={markAllRead} className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-violet-500"><CheckCheck size={15}/> Mark all read</button>}{items.length > 0 && <button type="button" onClick={deleteAll} className="inline-flex items-center gap-2 rounded-xl border border-rose-500/30 px-3 py-2.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/10"><Trash2 size={15}/> Delete all</button>}</div>
    </div>
    {error && <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#111B2E]">
      {loading ? <div className="flex justify-center py-16 text-slate-400"><RefreshCw className="animate-spin"/></div> : items.length === 0 ? <div className="py-16 text-center"><Bell size={34} className="mx-auto text-slate-600"/><p className="mt-3 font-semibold text-slate-300">You're all caught up</p><p className="mt-1 text-sm text-slate-500">New ticket activity and account updates will appear here.</p></div> :
        <div className="divide-y divide-slate-800">{items.map(item => <div key={item.id} className={`flex items-start gap-3 p-4 transition hover:bg-slate-800/50 sm:p-5 ${item.is_read ? "opacity-70" : "bg-violet-500/[0.04]"}`}>
          <button type="button" onClick={() => markRead(item)} className="flex min-w-0 flex-1 gap-4 text-left">
            <span className={`mt-0.5 rounded-xl p-3 ${item.is_read ? "bg-slate-800 text-slate-400" : "bg-violet-500/10 text-violet-300"}`}><Ticket size={19}/></span><span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2"><span className="font-semibold text-white">{item.title}</span>{!item.is_read && <span className="h-2 w-2 rounded-full bg-violet-400"/>}</span><span className="mt-1 block whitespace-pre-wrap text-sm text-slate-400">{item.message}</span><span className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500"><Clock3 size={13}/>{item.created_at ? new Date(item.created_at).toLocaleString() : "Recently"}{item.ticket_id ? ` · Ticket #${item.ticket_id}` : ""}</span></span>
          </button>
          <button type="button" onClick={() => deleteNotification(item)} aria-label="Delete notification" title="Delete notification" className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-300"><Trash2 size={16}/></button>
        </div>)}</div>}
    </div>
    <p className="text-xs text-slate-500">Only notifications belonging to the signed-in account are returned by the backend.</p>
  </section>;
}
