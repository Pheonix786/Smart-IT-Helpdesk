
import { useEffect, useMemo, useState } from "react";
import {
  Search,
  RefreshCw,
  Users,
  ShieldCheck,
  UserCheck,
  UserX,
  Trash2,
  Save,
  AlertCircle,
  Wrench,
  X,
} from "lucide-react";

import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";

const ROLE_OPTIONS = [
  { id: 1, name: "admin" },
  { id: 2, name: "technician" },
  { id: 3, name: "employee" },
];

export default function UserManagement() {
  const { user: currentUser } = useAuth();

  const [users, setUsers] = useState([]);
  const [selectedRoles, setSelectedRoles] = useState({});
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [actionUserId, setActionUserId] = useState(null);
  const [skillModalUser, setSkillModalUser] = useState(null);
  const [availableSkills, setAvailableSkills] = useState([]);
  const [selectedSkills, setSelectedSkills] = useState([]);
  const [skillsLoading, setSkillsLoading] = useState(false);
  const [skillsSaving, setSkillsSaving] = useState(false);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/admin/users");
      const userList = response.data;

      setUsers(userList);

      const roleSelections = {};
      userList.forEach((item) => {
        roleSelections[item.id] = item.role_id;
      });

      setSelectedRoles(roleSelections);
    } catch (err) {
      setError(
        err.response?.data?.detail || "Unable to load users."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const filteredUsers = useMemo(() => {
    return users.filter((item) => {
      const searchMatch =
        item.full_name?.toLowerCase().includes(search.toLowerCase()) ||
        item.email?.toLowerCase().includes(search.toLowerCase());

      const roleMatch =
        roleFilter === "all" ||
        ROLE_OPTIONS.find((role) => role.id === item.role_id)?.name ===
          roleFilter;

      const statusMatch =
        statusFilter === "all" ||
        (statusFilter === "active" && item.is_active) ||
        (statusFilter === "inactive" && !item.is_active);

      return searchMatch && roleMatch && statusMatch;
    });
  }, [users, search, roleFilter, statusFilter]);

  const activeUsers = users.filter((item) => item.is_active).length;
  const inactiveUsers = users.length - activeUsers;

  const adminUsers = users.filter(
    (item) => item.role_id === 1 && item.is_active
  ).length;

  const isCurrentUser = (item) =>
    Number(item.id) === Number(currentUser?.id);

  const showMessage = (message, type = "success") => {
    if (type === "error") {
      setError(message);
      setSuccess("");
    } else {
      setSuccess(message);
      setError("");
    }
  };

  // Change user role
  const updateRole = async (item) => {
    if (isCurrentUser(item)) {
      showMessage("You cannot change your own admin role.", "error");
      return;
    }

    const roleId = Number(selectedRoles[item.id]);

    const selectedRole = ROLE_OPTIONS.find(
      (role) => role.id === roleId
    );

    if (!selectedRole) {
      showMessage("Please select a valid role.", "error");
      return;
    }

    if (item.role_id === roleId) {
      showMessage("No role changes to save.");
      return;
    }

    try {
      setActionUserId(item.id);

      await api.patch(`/admin/users/${item.id}/role`, {
        role_name: selectedRole.name,
      });

      showMessage(`Role updated for ${item.full_name}.`);
      await fetchUsers();
    } catch (err) {
      showMessage(
        err.response?.data?.detail || "Unable to update user role.",
        "error"
      );
    } finally {
      setActionUserId(null);
    }
  };

  // Activate or deactivate user
  const toggleUserStatus = async (item) => {
    if (isCurrentUser(item)) {
      showMessage("You cannot deactivate your own account.", "error");
      return;
    }

    const action = item.is_active ? "deactivate" : "activate";

    if (
      item.role_id === 1 &&
      item.is_active &&
      adminUsers <= 1
    ) {
      showMessage(
        "You cannot deactivate the last active administrator.",
        "error"
      );
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to ${action} ${item.full_name}?`
    );

    if (!confirmed) return;

    try {
      setActionUserId(item.id);

      await api.patch(`/admin/users/${item.id}/status`, {
        is_active: !item.is_active,
      });

      showMessage(`${item.full_name} status updated successfully.`);
      await fetchUsers();
    } catch (err) {
      showMessage(
        err.response?.data?.detail || `Unable to ${action} user.`,
        "error"
      );
    } finally {
      setActionUserId(null);
    }
  };

  // Permanently delete user
  const deleteUser = async (item) => {
    if (isCurrentUser(item)) {
      showMessage("You cannot delete your own account.", "error");
      return;
    }

    const confirmed = window.confirm(
      `Permanently delete ${item.full_name} (${item.email})?\n\n` +
        "This action cannot be undone. Users with linked tickets, comments or history cannot be deleted."
    );

    if (!confirmed) return;

    try {
      setActionUserId(item.id);

      await api.delete(`/admin/users/${item.id}`);

      setUsers((previous) =>
        previous.filter((userItem) => userItem.id !== item.id)
      );

      showMessage(`${item.full_name} has been deleted.`);
    } catch (err) {
      showMessage(
        err.response?.data?.detail || "Unable to delete user.",
        "error"
      );
    } finally {
      setActionUserId(null);
    }
  };


  const openSkillManager = async (item) => {
    setSkillModalUser(item);
    setSkillsLoading(true);
    setSelectedSkills([]);
    try {
      const response = await api.get(`/admin/technicians/${item.id}/skills`);
      setAvailableSkills(response.data.available_skills || []);
      setSelectedSkills(response.data.skills || []);
    } catch (err) {
      showMessage(
        err.response?.data?.detail || "Unable to load technician skills.",
        "error"
      );
      setSkillModalUser(null);
    } finally {
      setSkillsLoading(false);
    }
  };

  const toggleSkill = (skill) => {
    setSelectedSkills((previous) =>
      previous.includes(skill)
        ? previous.filter((item) => item !== skill)
        : [...previous, skill]
    );
  };

  const saveTechnicianSkills = async () => {
    if (!skillModalUser) return;
    try {
      setSkillsSaving(true);
      await api.put(`/admin/technicians/${skillModalUser.id}/skills`, {
        skills: selectedSkills,
      });
      showMessage(`Skills updated for ${skillModalUser.full_name}.`);
      setSkillModalUser(null);
    } catch (err) {
      showMessage(
        err.response?.data?.detail || "Unable to save technician skills.",
        "error"
      );
    } finally {
      setSkillsSaving(false);
    }
  };

  const roleName = (roleId) =>
    ROLE_OPTIONS.find((role) => role.id === roleId)?.name || "unknown";

  const roleBadge = (roleId) => {
    const role = roleName(roleId);

    const styles = {
      admin: "bg-violet-500/15 text-violet-400 border-violet-500/20",
      technician: "bg-blue-500/15 text-blue-400 border-blue-500/20",
      employee: "bg-slate-500/15 text-slate-300 border-slate-500/20",
      unknown: "bg-slate-500/15 text-slate-300 border-slate-500/20",
    };

    return (
      <span
        className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold capitalize ${styles[role]}`}
      >
        {role}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center gap-3 text-slate-400">
        <RefreshCw className="animate-spin" size={20} />
        Loading users...
      </div>
    );
  }

  return (
    <div className="space-y-6 text-white">

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-white">
            User Management
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Manage accounts, roles and access permissions.
          </p>
        </div>

        <button
          onClick={fetchUsers}
          className="flex items-center gap-2 rounded-xl border border-slate-700 bg-[#111B2E] px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:border-violet-500 hover:bg-violet-500/10 hover:text-white"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Error message */}
      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      {/* Success message */}
      {success && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-400">
          {success}
        </div>
      )}

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Users"
          value={users.length}
          icon={<Users size={22} />}
          color="text-violet-400"
          bg="bg-violet-500/10"
        />

        <StatCard
          title="Active Users"
          value={activeUsers}
          icon={<UserCheck size={22} />}
          color="text-emerald-400"
          bg="bg-emerald-500/10"
        />

        <StatCard
          title="Inactive Users"
          value={inactiveUsers}
          icon={<UserX size={22} />}
          color="text-amber-400"
          bg="bg-amber-500/10"
        />

        <StatCard
          title="Active Admins"
          value={adminUsers}
          icon={<ShieldCheck size={22} />}
          color="text-blue-400"
          bg="bg-blue-500/10"
        />
      </div>

      {/* Search and filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-[#111B2E] p-4 lg:flex-row">

        <div className="relative flex-1">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
          />

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name or email..."
            className="w-full rounded-xl border border-slate-700 bg-[#0D1424] py-3 pl-10 pr-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-violet-500"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(event) => setRoleFilter(event.target.value)}
          className="rounded-xl border border-slate-700 bg-[#0D1424] px-4 py-3 text-sm text-slate-300 outline-none focus:border-violet-500"
        >
          <option value="all">All Roles</option>
          <option value="admin">Admin</option>
          <option value="technician">Technician</option>
          <option value="employee">Employee</option>
        </select>

        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          className="rounded-xl border border-slate-700 bg-[#0D1424] px-4 py-3 text-sm text-slate-300 outline-none focus:border-violet-500"
        >
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {/* User table */}
      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#111B2E]">

        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-5">
          <div>
            <h3 className="font-semibold text-white">
              Registered Users
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Manage registered platform accounts.
            </p>
          </div>

          <span className="rounded-lg bg-violet-500/10 px-3 py-1.5 text-xs font-semibold text-violet-400">
            {filteredUsers.length} users
          </span>
        </div>

        {filteredUsers.length === 0 ? (
          <div className="p-12 text-center">
            <Users className="mx-auto mb-3 text-slate-600" size={35} />
            <p className="font-medium text-slate-300">
              No users found
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Try changing your search or filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] text-left text-sm">

              <thead className="bg-[#0D1424] text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-4">User Details</th>
                  <th className="px-5 py-4">Current Role</th>
                  <th className="px-5 py-4">Technician Skills</th>
                  <th className="px-5 py-4">Change Role</th>
                  <th className="px-5 py-4">Account Status</th>
                  <th className="px-5 py-4">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-800">

                {filteredUsers.map((item) => {
                  const ownAccount = isCurrentUser(item);
                  const busy = actionUserId === item.id;

                  return (
                    <tr
                      key={item.id}
                      className="transition hover:bg-slate-800/40"
                    >

                      {/* User details */}
                      <td className="px-5 py-5">
                        <div className="flex items-center gap-3">

                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/10 font-bold text-violet-400">
                            {item.full_name?.charAt(0)?.toUpperCase() || "U"}
                          </div>

                          <div>
                            <div className="font-semibold text-white">
                              {item.full_name}

                              {ownAccount && (
                                <span className="ml-2 rounded-full bg-violet-500/15 px-2 py-1 text-[10px] font-bold text-violet-400">
                                  YOU
                                </span>
                              )}
                            </div>

                            <div className="mt-1 text-xs text-slate-400">
                              {item.email}
                            </div>

                            <div className="mt-1 text-xs text-slate-600">
                              User ID: {item.id}
                            </div>
                          </div>

                        </div>
                      </td>

                      {/* Current role */}
                      <td className="px-5 py-5">
                        {roleBadge(item.role_id)}
                      </td>

                      {/* Technician skill management */}
                      <td className="px-5 py-5">
                        {roleName(item.role_id) === "technician" ? (
                          <button
                            onClick={() => openSkillManager(item)}
                            disabled={busy}
                            className="inline-flex items-center gap-2 rounded-lg border border-cyan-500/20 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-300 transition hover:bg-cyan-500/20 disabled:opacity-50"
                          >
                            <Wrench size={14} />
                            Manage Skills
                          </button>
                        ) : (
                          <span className="text-xs text-slate-600">—</span>
                        )}
                      </td>

                      {/* Change role */}
                      <td className="px-5 py-5">
                        {ownAccount ? (
                          <span className="text-xs text-slate-500">
                            Protected account
                          </span>
                        ) : (
                          <div className="flex items-center gap-2">

                            <select
                              value={
                                selectedRoles[item.id] ?? item.role_id
                              }
                              onChange={(event) =>
                                setSelectedRoles((previous) => ({
                                  ...previous,
                                  [item.id]: Number(event.target.value),
                                }))
                              }
                              disabled={busy}
                              className="rounded-lg border border-slate-700 bg-[#0D1424] px-2 py-2 text-xs text-slate-300 outline-none focus:border-violet-500 disabled:opacity-50"
                            >
                              {ROLE_OPTIONS.map((role) => (
                                <option key={role.id} value={role.id}>
                                  {role.name}
                                </option>
                              ))}
                            </select>

                            <button
                              onClick={() => updateRole(item)}
                              disabled={
                                busy ||
                                Number(selectedRoles[item.id]) === item.role_id
                              }
                              title="Save role"
                              className="rounded-lg bg-violet-600 p-2 text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Save size={15} />
                            </button>

                          </div>
                        )}
                      </td>

                      {/* Account status */}
                      <td className="px-5 py-5">
                        <span
                          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                            item.is_active
                              ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-400"
                              : "border-red-500/20 bg-red-500/10 text-red-400"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              item.is_active
                                ? "bg-emerald-400"
                                : "bg-red-400"
                            }`}
                          />
                          {item.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-5">

                        {ownAccount ? (
                          <span className="text-xs font-medium text-violet-400">
                            <ShieldCheck
                              size={15}
                              className="mr-1 inline"
                            />
                            Protected
                          </span>
                        ) : (
                          <div className="flex items-center gap-2">

                            <button
                              onClick={() => toggleUserStatus(item)}
                              disabled={busy}
                              className={`rounded-lg px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                                item.is_active
                                  ? "border border-amber-500/20 bg-amber-500/10 text-amber-400 hover:bg-amber-500/20"
                                  : "border border-emerald-500/20 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20"
                              }`}
                            >
                              {busy
                                ? "Please wait..."
                                : item.is_active
                                  ? "Deactivate"
                                  : "Activate"}
                            </button>

                            <button
                              onClick={() => deleteUser(item)}
                              disabled={busy}
                              title="Permanently delete user"
                              className="rounded-lg border border-red-500/20 bg-red-500/10 p-2 text-red-400 transition hover:bg-red-500/20 disabled:opacity-50"
                            >
                              <Trash2 size={16} />
                            </button>

                          </div>
                        )}

                      </td>
                    </tr>
                  );
                })}

              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Information */}
      <div className="flex items-start gap-3 rounded-xl border border-blue-500/20 bg-blue-500/5 p-4">
        <ShieldCheck size={19} className="mt-0.5 shrink-0 text-blue-400" />
        <p className="text-xs leading-6 text-slate-400">
          <span className="font-semibold text-blue-400">
            Account Safety:
          </span>{" "}
          Your current administrator account is protected. Users with linked
          tickets, comments or ticket history cannot be permanently deleted.
          Deactivate those accounts instead.
        </p>
      </div>

      {/* Technician Skill Manager */}
      {skillModalUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-xl rounded-2xl border border-slate-700 bg-[#111B2E] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-xl font-bold text-white">Technician Skills</h3>
                <p className="mt-1 text-sm text-slate-400">
                  Select the skills of {skillModalUser.full_name}.
                </p>
              </div>
              <button
                onClick={() => setSkillModalUser(null)}
                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
                aria-label="Close skill manager"
              >
                <X size={18} />
              </button>
            </div>

            {skillsLoading ? (
              <div className="flex min-h-40 items-center justify-center gap-2 text-sm text-slate-400">
                <RefreshCw size={18} className="animate-spin" />
                Loading skills...
              </div>
            ) : (
              <>
                <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {availableSkills.map((skill) => (
                    <label
                      key={skill}
                      className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm capitalize transition ${
                        selectedSkills.includes(skill)
                          ? "border-cyan-500/40 bg-cyan-500/10 text-cyan-200"
                          : "border-slate-700 bg-[#0D1424] text-slate-300 hover:border-slate-500"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selectedSkills.includes(skill)}
                        onChange={() => toggleSkill(skill)}
                        className="h-4 w-4 accent-cyan-500"
                      />
                      {skill.replaceAll("_", " ")}
                    </label>
                  ))}
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-5">
                  <span className="text-xs text-slate-500">
                    {selectedSkills.length} skill(s) selected
                  </span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setSkillModalUser(null)}
                      disabled={skillsSaving}
                      className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm text-slate-300 hover:bg-slate-800"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={saveTechnicianSkills}
                      disabled={skillsSaving}
                      className="rounded-xl bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-700 disabled:opacity-50"
                    >
                      {skillsSaving ? "Saving..." : "Save Skills"}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

    </div>
  );
}

// Reusable statistics card
function StatCard({ title, value, icon, color, bg }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-[#111B2E] p-5 transition hover:border-slate-700">

      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-400">
          {title}
        </p>

        <div className={`rounded-xl p-3 ${bg} ${color}`}>
          {icon}
        </div>
      </div>

      <h3 className="mt-5 text-3xl font-bold text-white">
        {value}
      </h3>

    </div>
  );
}
