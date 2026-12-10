import { useCallback, useEffect, useState } from "react";
import { Bell, X, Clock3, CheckCheck, Ticket, LoaderCircle, Trash2 } from "lucide-react";
import api from "../../services/api";

export default function NotificationBell({ onNotificationClick }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const [listResponse, countResponse] = await Promise.all([
        api.get("/notifications", { params: { limit: 100 } }),
        api.get("/notifications/unread-count"),
      ]);
      setItems(listResponse.data);
      setUnread(countResponse.data.unread_count || 0);
      setError("");
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to load notifications.");
    }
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

  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (next) {
      setLoading(true);
      await refresh();
      setLoading(false);
    }
  };

  const openNotification = async (item) => {
    try {
      if (!item.is_read) {
        await api.patch(`/notifications/${item.id}/read`);
        setItems(current => current.map(n => n.id === item.id ? { ...n, is_read: true } : n));
        setUnread(current => Math.max(0, current - 1));
        window.dispatchEvent(new Event("helpdesk:notifications-updated"));
      }
      setOpen(false);
      if (item.ticket_id && onNotificationClick) onNotificationClick(item);
      else if (item.ticket_id) window.dispatchEvent(new CustomEvent("helpdesk:open-ticket", { detail: { ticketId: item.ticket_id } }));
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to mark notification as read.");
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch("/notifications/read-all");
      setItems(current => current.map(n => ({ ...n, is_read: true })));
      setUnread(0);
      window.dispatchEvent(new Event("helpdesk:notifications-updated"));
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to mark all as read.");
    }
  };

  const deleteNotification = async (item) => {
    try {
      await api.delete(`/notifications/${item.id}`);
      setItems(current => current.filter(n => n.id !== item.id));
      if (!item.is_read) setUnread(current => Math.max(0, current - 1));
      window.dispatchEvent(new Event("helpdesk:notifications-updated"));
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to delete notification.");
    }
  };

  return (
    <div className="relative">
      <button type="button" onClick={toggle} aria-label="Notifications" aria-expanded={open}
        className="relative rounded-xl border border-current/10 p-2.5 muted-text transition hover:bg-violet-500/10 hover:text-violet-500">
        <Bell size={19} />
        {unread > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">{unread > 99 ? "99+" : unread}</span>}
      </button>
      {open && <>
        <button aria-label="Close notifications" className="fixed inset-0 z-30 cursor-default" onClick={() => setOpen(false)} />
        <section className="surface-card absolute right-0 z-40 mt-3 w-[min(92vw,420px)] overflow-hidden rounded-2xl border shadow-2xl">
          <div className="flex items-center justify-between border-b border-current/10 px-4 py-3">
            <div><h3 className="font-semibold">Notification Centre</h3><p className="muted-text text-xs">{unread} unread · Recent activity</p></div>
            <div className="flex items-center gap-2">
              {unread > 0 && <button onClick={markAllRead} className="muted-text flex items-center gap-1 text-xs hover:text-violet-500"><CheckCheck size={14}/> Mark all read</button>}
              <button onClick={() => setOpen(false)} className="muted-text rounded-lg p-1 hover:bg-current/10" aria-label="Close"><X size={17}/></button>
            </div>
          </div>
          {error && <p className="px-4 py-2 text-xs text-red-500">{error}</p>}
          <div className="max-h-[min(65vh,520px)] overflow-y-auto p-2">
            {loading ? <div className="flex justify-center py-10 muted-text"><LoaderCircle className="animate-spin"/></div> : items.length === 0 ?
              <div className="py-10 text-center"><Bell size={28} className="mx-auto muted-text"/><p className="mt-2 text-sm font-medium">No notifications yet</p><p className="muted-text mt-1 text-xs">Ticket activity will appear here.</p></div> :
              items.map(item => <div key={item.id} className={`flex gap-2 rounded-xl p-2 transition hover:bg-current/5 ${item.is_read ? "opacity-70" : "bg-violet-500/5"}`}>
                <button type="button" onClick={() => openNotification(item)} className="flex min-w-0 flex-1 gap-3 p-1 text-left">
                  <span className={`mt-0.5 rounded-lg p-2 ${item.is_read ? "bg-current/5 muted-text" : "bg-violet-500/10 text-violet-500"}`}><Ticket size={17}/></span>
                  <span className="min-w-0 flex-1"><span className="flex items-center gap-2"><span className="truncate text-sm font-semibold">{item.title}</span>{!item.is_read && <span className="h-2 w-2 shrink-0 rounded-full bg-violet-500"/>}</span><span className="mt-1 block break-words text-xs muted-text">{item.message}</span><span className="muted-text mt-2 flex items-center gap-1 text-[11px]"><Clock3 size={12}/>{new Date(item.created_at).toLocaleString()}{item.ticket_id ? ` · Ticket #${item.ticket_id}` : ""}</span></span>
                </button>
                <button type="button" onClick={() => deleteNotification(item)} aria-label="Delete notification" title="Delete notification" className="self-start rounded-lg p-2 text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-400"><Trash2 size={15}/></button>
              </div>)}
          </div>
        </section>
      </>}
    </div>
  );
}
