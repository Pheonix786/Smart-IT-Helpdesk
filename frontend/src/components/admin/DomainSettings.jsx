import { useEffect, useState } from "react";
import { Globe, Plus, RefreshCw, Trash2, Power, ShieldCheck } from "lucide-react";
import api from "../../services/api";

export default function DomainSettings() {
  const [domains, setDomains] = useState([]);
  const [domain, setDomain] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadDomains = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/admin/domains");
      setDomains(response.data);
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to load allowed domains.");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { loadDomains(); }, []);

  const addDomain = async event => {
    event.preventDefault();
    if (!domain.trim()) return;
    setSaving(true); setError(""); setSuccess("");
    try {
      await api.post("/admin/domains", { domain: domain.trim().toLowerCase() });
      setDomain(""); setSuccess("Email domain added successfully.");
      await loadDomains();
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to add this domain.");
    } finally { setSaving(false); }
  };

  const toggleDomain = async item => {
    setError(""); setSuccess("");
    try {
      await api.patch(`/admin/domains/${item.id}`, { is_active: !item.is_active });
      setSuccess(`${item.domain} ${item.is_active ? "disabled" : "enabled"}.`);
      await loadDomains();
    } catch (err) { setError(err.response?.data?.detail || "Unable to update domain."); }
  };

  const removeDomain = async item => {
    if (!window.confirm(`Delete ${item.domain}? New registrations from this domain will be blocked.`)) return;
    setError(""); setSuccess("");
    try {
      await api.delete(`/admin/domains/${item.id}`);
      setSuccess(`${item.domain} deleted.`);
      await loadDomains();
    } catch (err) { setError(err.response?.data?.detail || "Unable to delete domain."); }
  };

  return (
    <section className="surface-card rounded-2xl border p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-blue-500/10 p-3 text-blue-500"><Globe size={21}/></div>
        <div><h3 className="font-semibold">Allowed email domains</h3><p className="muted-text mt-1 text-sm">Only active domains can be used for new public registrations and admin-created accounts.</p></div>
      </div>
      <form onSubmit={addDomain} className="mt-5 flex flex-col gap-3 sm:flex-row">
        <input value={domain} onChange={e => setDomain(e.target.value)} placeholder="company.com" className="min-w-0 flex-1 rounded-xl border border-current/15 px-4 py-3 text-sm" />
        <button disabled={saving || !domain.trim()} className="flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50"><Plus size={17}/>{saving ? "Adding..." : "Add domain"}</button>
      </form>
      {error && <p className="mt-4 rounded-xl bg-rose-500/10 p-3 text-sm text-rose-500">{error}</p>}
      {success && <p className="mt-4 rounded-xl bg-emerald-500/10 p-3 text-sm text-emerald-600">{success}</p>}
      <div className="mt-6 flex items-center justify-between"><h4 className="text-sm font-semibold">Domain access list</h4><button onClick={loadDomains} className="muted-text flex items-center gap-2 text-xs hover:text-violet-500"><RefreshCw size={14}/>Refresh</button></div>
      {loading ? <div className="muted-text py-8 text-center text-sm">Loading domains...</div> : domains.length === 0 ? <p className="muted-text py-8 text-center text-sm">No domains configured.</p> : <div className="mt-3 divide-y divide-current/10">{domains.map(item => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div className="flex min-w-0 items-center gap-3"><ShieldCheck className={item.is_active ? "text-emerald-500" : "muted-text"} size={19}/><div className="min-w-0"><p className="break-all text-sm font-medium">{item.domain}</p><p className={`mt-1 text-xs ${item.is_active ? "text-emerald-500" : "muted-text"}`}>{item.is_active ? "Enabled · registration allowed" : "Disabled · registration blocked"}</p></div></div><div className="flex items-center gap-2"><button onClick={() => toggleDomain(item)} title={item.is_active ? "Disable domain" : "Enable domain"} className="surface-subtle rounded-lg border border-current/10 p-2 muted-text hover:text-violet-500"><Power size={16}/></button><button onClick={() => removeDomain(item)} title="Delete domain" className="rounded-lg border border-rose-500/20 p-2 text-rose-500 hover:bg-rose-500/10"><Trash2 size={16}/></button></div></div>)}</div>}
      <p className="muted-text mt-3 text-xs">Disabling or deleting a domain affects future registrations only; it does not deactivate existing accounts.</p>
    </section>
  );
}
