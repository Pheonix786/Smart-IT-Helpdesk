import { useCallback, useEffect, useState } from "react";
import { RefreshCw, UserCheck, UserX, Users, Building2 } from "lucide-react";
import api from "../../services/api";

export default function EmployeeApprovals() {
  const [pendingUsers, setPendingUsers] = useState([]);
  const [departments, setDepartments] = useState({});
  const [teams, setTeams] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadPending = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [pendingResponse, departmentResponse] = await Promise.all([
        api.get("/admin/users/pending"),
        api.get("/admin/departments"),
      ]);
      const departmentList = departmentResponse.data || [];
      const departmentMap = {};
      const teamMap = {};
      departmentList.forEach((department) => {
        departmentMap[department.id] = department.name;
      });
      const teamResponses = await Promise.all(
        departmentList.map((department) =>
          api.get(`/admin/departments/${department.id}/teams`)
        )
      );
      teamResponses.forEach((response) => {
        (response.data || []).forEach((team) => {
          teamMap[team.id] = team.name;
        });
      });
      setPendingUsers(pendingResponse.data || []);
      setDepartments(departmentMap);
      setTeams(teamMap);
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to load pending registrations.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadPending(); }, [loadPending]);

  const decide = async (user, approvalStatus) => {
    const action = approvalStatus === "approved" ? "approve" : "reject";
    if (!window.confirm(`Are you sure you want to ${action} ${user.full_name}'s registration?`)) return;
    setBusyId(user.id);
    setError("");
    setSuccess("");
    try {
      await api.patch(`/admin/users/${user.id}/approval`, { approval_status: approvalStatus });
      setSuccess(
        approvalStatus === "approved"
          ? `${user.full_name} has been approved. They can now sign in.`
          : `${user.full_name}'s registration has been rejected.`
      );
      await loadPending();
      window.dispatchEvent(new Event("helpdesk:notifications-updated"));
    } catch (err) {
      setError(err.response?.data?.detail || `Unable to ${action} this registration.`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 text-white">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Employee Approvals</h2>
          <p className="mt-1 text-sm text-slate-400">
            Review employee registrations and verify their department and team before granting access.
          </p>
        </div>
        <button onClick={loadPending} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2.5 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-50">
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </div>

      {error && <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">{error}</div>}
      {success && <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300">{success}</div>}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-amber-500/20 bg-[#111B2E] p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-400">Awaiting review</p>
            <Users className="text-amber-400" size={21} />
          </div>
          <p className="mt-3 text-3xl font-bold">{pendingUsers.length}</p>
        </div>
        <div className="rounded-2xl border border-violet-500/20 bg-[#111B2E] p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-400">Approval workflow</p>
            <UserCheck className="text-violet-400" size={21} />
          </div>
          <p className="mt-3 text-sm text-slate-300">Only approved employees can access the helpdesk.</p>
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-800 bg-[#111B2E]">
        <div className="border-b border-slate-800 px-5 py-4">
          <h3 className="font-semibold">Pending registrations</h3>
          <p className="mt-1 text-xs text-slate-500">Confirm the submitted details before approving.</p>
        </div>
        {loading ? (
          <div className="flex min-h-48 items-center justify-center gap-2 text-sm text-slate-400">
            <RefreshCw size={18} className="animate-spin" /> Loading registrations...
          </div>
        ) : pendingUsers.length === 0 ? (
          <div className="p-12 text-center">
            <UserCheck className="mx-auto mb-3 text-emerald-400" size={34} />
            <p className="font-medium text-slate-200">No pending registrations</p>
            <p className="mt-1 text-sm text-slate-500">New employee registrations will appear here.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-800">
            {pendingUsers.map((user) => {
              const busy = busyId === user.id;
              return (
                <article key={user.id} className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0">
                    <p className="font-semibold text-white">{user.full_name}</p>
                    <p className="mt-1 text-sm text-slate-400">{user.email}</p>
                    <div className="mt-3 flex flex-wrap gap-2 text-xs">
                      <span className="rounded-lg bg-slate-800 px-3 py-1.5 text-slate-300 inline-flex items-center gap-1.5">
                        <Building2 size={13} /> {departments[user.department_id] || "Department not assigned"}
                      </span>
                      <span className="rounded-lg bg-slate-800 px-3 py-1.5 text-slate-300">
                        Team: {teams[user.team_id] || "Not assigned"}
                      </span>
                      <span className="rounded-lg bg-amber-500/10 px-3 py-1.5 text-amber-300">Pending review</span>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button onClick={() => decide(user, "approved")} disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50">
                      <UserCheck size={15} /> {busy ? "Please wait..." : "Approve"}
                    </button>
                    <button onClick={() => decide(user, "rejected")} disabled={busy} className="inline-flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs font-semibold text-red-300 hover:bg-red-500/20 disabled:opacity-50">
                      <UserX size={15} /> Reject
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
