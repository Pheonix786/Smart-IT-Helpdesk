import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ShieldCheck, Shield, Users, RefreshCw, Search, Save, UserPlus,
  LockKeyhole, CheckCircle2, AlertTriangle, Crown, KeyRound
} from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";

const PERMISSION_GROUPS = [
  { title: "User & access management", items: [
    ["manage_users", "Manage users", "View and update user accounts"],
    ["create_admin", "Create ordinary Admins", "Create Admin accounts; never create Super Admins"],
    ["manage_admin_permissions", "Manage Admin permissions", "Manage permissions for ordinary Admin accounts; cannot manage delegated or root accounts"],
    ["manage_approvals", "Employee approvals", "Approve or reject employee registrations"],
    ["manage_knowledge_base", "Manage Knowledge Base", "Create, edit, publish and archive troubleshooting guides"],
  ]},
  { title: "Helpdesk operations", items: [
    ["manage_tickets", "Manage tickets", "View and update tickets"],
    ["assign_tickets", "Assign tickets", "Assign or reassign technicians"],
    ["manage_technicians", "Manage technicians", "Manage technician skills and workload"],
    ["manage_departments", "Departments & teams", "Manage department and team configuration"],
  ]},
  { title: "Insights & configuration", items: [
    ["view_analytics", "View analytics", "Access reports and performance dashboards"],
    ["manage_domains", "Email domain settings", "Manage allowed registration domains"],
    ["manage_sla", "SLA management", "Manage SLA policies and escalations"],
  ]},
];
const ALL_PERMISSIONS = PERMISSION_GROUPS.flatMap(group => group.items.map(item => item[0]));

function initials(name = "") {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join("").toUpperCase() || "A";
}

export default function SuperAdminManagement() {
  const { user } = useAuth();
  const isRoot = Boolean(user?.is_main_super_admin);
  const isDelegated = Boolean(user?.is_delegated_super_admin);
  const [admins, setAdmins] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [draftPermissions, setDraftPermissions] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadAdmins = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await api.get("/admin/super-admin/administrators");
      const rows = Array.isArray(response.data) ? response.data : [];
      setAdmins(rows);
      setSelectedId(current => rows.some(row => row.id === current) ? current : (rows[0]?.id ?? null));
    } catch (err) {
      setError(err.response?.data?.detail || "Could not load administrator accounts.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { loadAdmins(); }, [loadAdmins]);

  const selected = admins.find(admin => admin.id === selectedId) || null;
  useEffect(() => {
    setDraftPermissions(Array.isArray(selected?.admin_permissions) ? selected.admin_permissions : []);
  }, [selectedId, selected?.admin_permissions]);

  const filteredAdmins = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return admins;
    return admins.filter(admin => `${admin.full_name} ${admin.email}`.toLowerCase().includes(term));
  }, [admins, search]);

  const togglePermission = (permission) => {
    setDraftPermissions(current => current.includes(permission)
      ? current.filter(item => item !== permission)
      : [...current, permission]);
  };

  const savePermissions = async () => {
    if (!selected || selected.is_main_super_admin || (!isRoot && selected.is_delegated_super_admin)) return;
    setSaving(true); setError(""); setMessage("");
    try {
      await api.put(`/admin/super-admin/administrators/${selected.id}/permissions`, {
        permissions: draftPermissions.filter(permission =>
          ALL_PERMISSIONS.includes(permission) && (isRoot || permission !== "manage_admin_permissions")
        ),
      });
      setMessage(`Permissions updated for ${selected.full_name}.`);
      await loadAdmins();
    } catch (err) {
      setError(err.response?.data?.detail || "Could not save permissions.");
    } finally { setSaving(false); }
  };

  const changeDelegation = async (admin, enable) => {
    const confirmed = window.confirm(enable
      ? `Promote ${admin.full_name} to Delegated Super Admin? They will only receive the permissions you grant.`
      : `Revoke Delegated Super Admin access for ${admin.full_name}?`);
    if (!confirmed) return;
    setError(""); setMessage("");
    try {
      await api.patch(`/admin/super-admin/administrators/${admin.id}/delegation`, {
        is_delegated_super_admin: enable,
      });
      setMessage(enable ? `${admin.full_name} is now a Delegated Super Admin.` : `Delegated access revoked for ${admin.full_name}.`);
      await loadAdmins();
    } catch (err) {
      setError(err.response?.data?.detail || "Could not update delegated access.");
    }
  };

  const delegatedCount = admins.filter(admin => admin.is_delegated_super_admin).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-amber-400/20 bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-300">
            {isRoot ? <Crown size={14}/> : <ShieldCheck size={14}/>} {isRoot ? "Main Super Admin Console" : "Delegated Admin Permissions"}
          </div>
          <h1 className="text-2xl font-bold text-white">{isRoot ? "Administrator & privilege management" : "Manage ordinary Admin permissions"}</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">{isRoot ? "Promote trusted administrators and grant only the platform permissions they need." : "You can manage permissions only for ordinary Admin accounts. Delegated and Main Super Admin accounts are protected."}</p>
        </div>
        <button onClick={loadAdmins} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 px-4 py-2.5 text-sm text-slate-200 hover:bg-slate-800">
          <RefreshCw size={16}/> Refresh
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {isRoot && <div className="rounded-2xl border border-amber-400/20 bg-gradient-to-br from-amber-500/10 to-transparent p-5">
          <div className="flex items-center justify-between"><p className="text-sm text-slate-400">Root Owner</p><Crown className="text-amber-300" size={20}/></div>
          <p className="mt-3 text-xl font-bold text-white">Protected</p><p className="mt-1 text-xs text-slate-500">Cannot be modified by other accounts</p>
        </div>}
        <div className="rounded-2xl border border-slate-800 bg-[#111B2E] p-5">
          <div className="flex items-center justify-between"><p className="text-sm text-slate-400">Administrator accounts</p><Users className="text-blue-300" size={20}/></div>
          <p className="mt-3 text-3xl font-bold text-white">{admins.length}</p><p className="mt-1 text-xs text-slate-500">Existing Admin role accounts</p>
        </div>
        {isRoot && <div className="rounded-2xl border border-slate-800 bg-[#111B2E] p-5">
          <div className="flex items-center justify-between"><p className="text-sm text-slate-400">Delegated Super Admins</p><ShieldCheck className="text-violet-300" size={20}/></div>
          <p className="mt-3 text-3xl font-bold text-white">{delegatedCount}</p><p className="mt-1 text-xs text-slate-500">Can act only within assigned permissions</p>
        </div>}
      </div>

      {message && <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-sm text-emerald-300"><CheckCircle2 size={17}/>{message}</div>}
      {error && <div className="flex items-center gap-2 rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-sm text-rose-300"><AlertTriangle size={17}/>{error}</div>}

      <div className="grid gap-5 xl:grid-cols-[minmax(280px,0.85fr)_minmax(0,1.5fr)]">
        <section className="overflow-hidden rounded-2xl border border-slate-800 bg-[#111B2E]">
          <div className="border-b border-slate-800 p-5">
            <h2 className="font-semibold text-white">Administrators</h2>
            <p className="mt-1 text-xs text-slate-500">Select an account to manage its delegated access.</p>
            <div className="relative mt-4"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16}/><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search name or email" className="w-full rounded-xl border border-slate-700 bg-[#0B1322] py-2.5 pl-9 pr-3 text-sm text-white outline-none focus:border-violet-500"/></div>
          </div>
          <div className="max-h-[620px] space-y-2 overflow-y-auto p-3">
            {loading ? <div className="py-10 text-center text-sm text-slate-400"><RefreshCw className="mx-auto mb-2 animate-spin"/>Loading administrators…</div> : filteredAdmins.map(admin => (
              <button key={admin.id} onClick={() => setSelectedId(admin.id)} className={`w-full rounded-xl border p-3 text-left transition ${selectedId === admin.id ? "border-violet-500/60 bg-violet-500/10" : "border-transparent hover:border-slate-700 hover:bg-slate-800/60"}`}>
                <div className="flex items-center gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-700 text-sm font-bold text-white">{initials(admin.full_name)}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-white">{admin.full_name}</p><p className="truncate text-xs text-slate-500">{admin.email}</p></div>{admin.is_delegated_super_admin ? <ShieldCheck size={18} className="shrink-0 text-violet-300"/> : <Shield size={18} className="shrink-0 text-slate-600"/>}</div>
                <div className="mt-3 flex flex-wrap gap-2">{admin.is_main_super_admin && <span className="rounded-full bg-amber-500/10 px-2 py-1 text-[10px] font-semibold text-amber-300">ROOT OWNER</span>}{admin.is_delegated_super_admin && <span className="rounded-full bg-violet-500/10 px-2 py-1 text-[10px] font-semibold text-violet-300">DELEGATED SUPER ADMIN</span>}{!admin.is_main_super_admin && !admin.is_delegated_super_admin && <span className="rounded-full bg-slate-700 px-2 py-1 text-[10px] font-semibold text-slate-300">ADMIN</span>}</div>
              </button>
            ))}
            {!loading && filteredAdmins.length === 0 && <p className="px-3 py-8 text-center text-sm text-slate-500">No administrator accounts found.</p>}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-[#111B2E] p-5 sm:p-6">
          {!selected ? <div className="flex min-h-64 flex-col items-center justify-center text-center"><Users className="mb-3 text-slate-600" size={32}/><p className="font-semibold text-white">Select an administrator</p><p className="mt-1 text-sm text-slate-500">Administrator details and controls will appear here.</p></div> : selected.is_main_super_admin ? (
            <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-5"><div className="mb-3 flex items-center gap-2 text-amber-300"><LockKeyhole size={20}/><h3 className="font-semibold">Root Owner protection</h3></div><p className="text-sm leading-6 text-slate-300">{selected.full_name} is the Main Super Admin. This identity is immutable from the management console. Other administrators cannot change its role, permissions, activation status or account ownership.</p></div>
          ) : (
            <>
              <div className="flex flex-col gap-4 border-b border-slate-800 pb-5 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-center gap-3"><div className="flex h-12 w-12 items-center justify-center rounded-full bg-violet-500/15 text-lg font-bold text-violet-200">{initials(selected.full_name)}</div><div><h3 className="font-semibold text-white">{selected.full_name}</h3><p className="text-sm text-slate-400">{selected.email}</p></div></div><span className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${selected.is_delegated_super_admin ? "bg-violet-500/10 text-violet-300" : "bg-slate-700 text-slate-300"}`}>{selected.is_delegated_super_admin ? "Delegated Super Admin" : "Ordinary Admin"}</span></div>
              {isRoot && <div className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between"><div><h4 className="font-semibold text-white">Delegated Super Admin access</h4><p className="mt-1 text-xs text-slate-500">Promote or revoke this existing Admin account.</p></div><button onClick={() => changeDelegation(selected, !selected.is_delegated_super_admin)} className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition ${selected.is_delegated_super_admin ? "border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20" : "bg-violet-600 text-white hover:bg-violet-500"}`}>{selected.is_delegated_super_admin ? "Revoke delegated access" : "Promote to Delegated Super Admin"}</button></div>}
              {!selected.is_main_super_admin && <div className="border-t border-slate-800 pt-5"><div className="mb-4 flex items-center justify-between gap-3"><div><h4 className="font-semibold text-white">Granular permissions</h4><p className="mt-1 text-xs text-slate-500">Choose exactly what this administrator can manage. Permissions apply to all non-root Admin accounts.</p></div><span className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-slate-300">{draftPermissions.length} selected</span></div><div className="space-y-5">{PERMISSION_GROUPS.map(group => <div key={group.title}><h5 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">{group.title}</h5><div className="grid gap-2 sm:grid-cols-2">{group.items.filter(([key]) => (isRoot || key !== "manage_admin_permissions") && (key !== "manage_admin_permissions" || Boolean(selected?.is_delegated_super_admin))).map(([key, label, description]) => <label key={key} className={`flex cursor-pointer gap-3 rounded-xl border p-3 transition ${draftPermissions.includes(key) ? "border-violet-500/40 bg-violet-500/5" : "border-slate-800 bg-[#0B1322] hover:border-slate-700"}`}><input type="checkbox" checked={draftPermissions.includes(key)} onChange={() => togglePermission(key)} className="mt-1 h-4 w-4 accent-violet-500"/><span><span className="block text-sm font-medium text-slate-200">{label}</span><span className="mt-1 block text-xs leading-5 text-slate-500">{description}</span></span></label>)}</div></div>)}</div><div className="mt-5 flex flex-col-reverse gap-3 border-t border-slate-800 pt-5 sm:flex-row sm:items-center sm:justify-between"><p className="text-xs text-slate-500">Only the Main Super Admin can grant Admin-permission management or change delegated status. No account can create another Super Admin.</p><button disabled={saving} onClick={savePermissions} className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-60">{saving ? <RefreshCw size={16} className="animate-spin"/> : <Save size={16}/>}Save permissions</button></div></div>}
            </>
          )}
        </section>
      </div>
      <div className="flex items-start gap-3 rounded-xl border border-slate-700/70 bg-slate-900/50 p-4 text-xs leading-5 text-slate-400"><KeyRound size={16} className="mt-0.5 shrink-0 text-slate-500"/><p>Security note: this console never displays passwords. Root and delegated identities are protected by backend checks. Every permission is checked by the backend; delegated accounts cannot manage root or other delegated accounts.</p></div>
    </div>
  );
}
