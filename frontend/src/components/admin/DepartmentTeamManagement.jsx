import { useEffect, useState } from "react";
import { Building2, Plus, RefreshCw, Users, Pencil, Power, X } from "lucide-react";
import api from "../../services/api";

const inputClass = "w-full rounded-xl border border-slate-700 bg-[#0D1424] px-3 py-2.5 text-sm text-white outline-none placeholder:text-slate-500 focus:border-violet-500";

export default function DepartmentTeamManagement() {
  const [departments, setDepartments] = useState([]);
  const [teamsByDepartment, setTeamsByDepartment] = useState({});
  const [departmentName, setDepartmentName] = useState("");
  const [departmentDescription, setDepartmentDescription] = useState("");
  const [teamDrafts, setTeamDrafts] = useState({});
  const [teamDescriptions, setTeamDescriptions] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadStructure = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/admin/departments");
      const list = response.data || [];
      const teamResponses = await Promise.all(
        list.map((department) => api.get(`/admin/departments/${department.id}/teams`))
      );
      const teamMap = {};
      teamResponses.forEach((teamResponse, index) => {
        teamMap[list[index].id] = teamResponse.data || [];
      });
      setDepartments(list);
      setTeamsByDepartment(teamMap);
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to load departments and teams.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadStructure(); }, []);

  const addDepartment = async (event) => {
    event.preventDefault();
    if (!departmentName.trim()) return;
    setSaving(true); setError(""); setSuccess("");
    try {
      await api.post("/admin/departments", {
        name: departmentName.trim(),
        description: departmentDescription.trim() || null,
      });
      setDepartmentName(""); setDepartmentDescription("");
      setSuccess("Department added successfully.");
      await loadStructure();
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to add department.");
    } finally { setSaving(false); }
  };

  const addTeam = async (event, department) => {
    event.preventDefault();
    const name = (teamDrafts[department.id] || "").trim();
    if (!name) return;
    setSaving(true); setError(""); setSuccess("");
    try {
      await api.post("/admin/teams", {
        department_id: department.id,
        name,
        description: (teamDescriptions[department.id] || "").trim() || null,
      });
      setTeamDrafts((old) => ({ ...old, [department.id]: "" }));
      setTeamDescriptions((old) => ({ ...old, [department.id]: "" }));
      setSuccess(`Team added under ${department.name}.`);
      await loadStructure();
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to add team.");
    } finally { setSaving(false); }
  };

  const editDepartment = async (department) => {
    const name = window.prompt("Department name:", department.name);
    if (name === null || !name.trim()) return;
    const description = window.prompt("Department description:", department.description || "");
    if (description === null) return;
    setSaving(true); setError(""); setSuccess("");
    try {
      await api.patch(`/admin/departments/${department.id}`, {
        name: name.trim(), description: description.trim() || null,
      });
      setSuccess("Department updated."); await loadStructure();
    } catch (err) { setError(err.response?.data?.detail || "Unable to update department."); }
    finally { setSaving(false); }
  };

  const toggleDepartment = async (department) => {
    const action = department.is_active ? "deactivate" : "reactivate";
    if (!window.confirm(`${action} ${department.name}? ${department.is_active ? "Its teams will also be deactivated." : "The department will become available again."}`)) return;
    setSaving(true); setError(""); setSuccess("");
    try {
      await api.patch(`/admin/departments/${department.id}`, { is_active: !department.is_active });
      setSuccess(`Department ${department.is_active ? "deactivated" : "reactivated"}.`);
      await loadStructure();
    } catch (err) { setError(err.response?.data?.detail || "Unable to update department status."); }
    finally { setSaving(false); }
  };

  const editTeam = async (team) => {
    const name = window.prompt("Team name:", team.name);
    if (name === null || !name.trim()) return;
    const description = window.prompt("Team description:", team.description || "");
    if (description === null) return;
    setSaving(true); setError(""); setSuccess("");
    try {
      await api.patch(`/admin/teams/${team.id}`, { name: name.trim(), description: description.trim() || null });
      setSuccess("Team updated."); await loadStructure();
    } catch (err) { setError(err.response?.data?.detail || "Unable to update team."); }
    finally { setSaving(false); }
  };

  const toggleTeam = async (team) => {
    const action = team.is_active ? "deactivate" : "reactivate";
    if (!window.confirm(`${action} ${team.name}?`)) return;
    setSaving(true); setError(""); setSuccess("");
    try {
      await api.patch(`/admin/teams/${team.id}`, { is_active: !team.is_active });
      setSuccess(`Team ${team.is_active ? "deactivated" : "reactivated"}.`);
      await loadStructure();
    } catch (err) { setError(err.response?.data?.detail || "Unable to update team status."); }
    finally { setSaving(false); }
  };

  return (
    <section className="space-y-5 rounded-2xl border border-slate-800 bg-[#111B2E] p-5 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2"><Building2 className="text-violet-400" size={21} /><h3 className="text-lg font-bold text-white">Department & Team Management</h3></div>
          <p className="mt-1 text-sm text-slate-400">Add and maintain the organisation structure used during employee registration.</p>
        </div>
        <button onClick={loadStructure} disabled={loading || saving} className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-50"><RefreshCw size={15} className={loading ? "animate-spin" : ""} />Refresh</button>
      </div>

      {error && <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</div>}
      {success && <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">{success}</div>}

      <form onSubmit={addDepartment} className="grid grid-cols-1 gap-3 rounded-xl border border-slate-800 bg-[#0D1424] p-4 md:grid-cols-[1fr_1.5fr_auto]">
        <input className={inputClass} value={departmentName} onChange={(e) => setDepartmentName(e.target.value)} placeholder="New department name" maxLength={100} required />
        <input className={inputClass} value={departmentDescription} onChange={(e) => setDepartmentDescription(e.target.value)} placeholder="Description (optional)" maxLength={255} />
        <button disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50"><Plus size={16} />Add Department</button>
      </form>

      {loading ? <div className="py-10 text-center text-sm text-slate-400"><RefreshCw className="mr-2 inline animate-spin" size={16} />Loading organisation structure...</div> : departments.length === 0 ? <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-400">No departments found. Add one above or run the default setup migration.</div> : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {departments.map((department) => {
            const teams = teamsByDepartment[department.id] || [];
            return <article key={department.id} className="rounded-xl border border-slate-800 bg-[#0D1424] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><div className="flex flex-wrap items-center gap-2"><h4 className="font-semibold text-white">{department.name}</h4><span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${department.is_active ? "bg-emerald-500/10 text-emerald-400" : "bg-slate-700 text-slate-400"}`}>{department.is_active ? "Active" : "Inactive"}</span></div><p className="mt-1 text-xs text-slate-500">{department.description || "No description"}</p></div>
                <div className="flex gap-1">
                  <button title="Edit department" onClick={() => editDepartment(department)} disabled={saving} className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-40"><Pencil size={15} /></button>
                  <button title={department.is_active ? "Deactivate department" : "Reactivate department"} onClick={() => toggleDepartment(department)} disabled={saving} className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-40"><Power size={15} /></button>
                </div>
              </div>
              <div className="mt-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500"><Users size={14} />Teams ({teams.length})</div>
                {teams.map((team) => <div key={team.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 px-3 py-2">
                  <div className="min-w-0"><p className={`truncate text-sm ${team.is_active ? "text-slate-200" : "text-slate-500 line-through"}`}>{team.name}</p><p className="text-[11px] text-slate-600">{team.description || "No description"}</p></div>
                  <div className="flex shrink-0 gap-1"><button title="Edit team" onClick={() => editTeam(team)} disabled={saving} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-800 hover:text-white disabled:opacity-40"><Pencil size={13} /></button><button title={team.is_active ? "Deactivate team" : "Reactivate team"} onClick={() => toggleTeam(team)} disabled={saving || !department.is_active} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-800 hover:text-white disabled:opacity-40"><Power size={13} /></button></div>
                </div>)}
              </div>
              <form onSubmit={(event) => addTeam(event, department)} className="mt-4 flex gap-2">
                <input className={inputClass} value={teamDrafts[department.id] || ""} onChange={(e) => setTeamDrafts((old) => ({ ...old, [department.id]: e.target.value }))} placeholder="Add a team" maxLength={100} required disabled={!department.is_active || saving} />
                <button disabled={!department.is_active || saving} className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-violet-500/30 bg-violet-500/10 px-3 py-2 text-xs font-semibold text-violet-300 hover:bg-violet-500/20 disabled:opacity-40"><Plus size={14} />Add</button>
              </form>
            </article>;
          })}
        </div>
      )}
      <p className="text-xs leading-5 text-slate-500">Deactivation is a soft action: existing user assignments are retained. Inactive departments and teams are hidden from new employee registration.</p>
    </section>
  );
}
