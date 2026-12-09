
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Headset, Eye, EyeOff, UserPlus } from "lucide-react";

import api from "../services/api";
import { useTheme } from "../context/ThemeContext";

function Register() {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
    confirm_password: "",
    department_id: "",
    team_id: "",
  });

  const [departments, setDepartments] = useState([]);
  const [teams, setTeams] = useState([]);
  const [loadingDepartments, setLoadingDepartments] = useState(true);
  const [loadingTeams, setLoadingTeams] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const loadDepartments = async () => {
      try {
        const response = await api.get("/auth/departments");
        setDepartments(response.data || []);
      } catch (err) {
        setError(
          err.response?.data?.detail ||
            "Unable to load departments. Please refresh the page."
        );
      } finally {
        setLoadingDepartments(false);
      }
    };

    loadDepartments();
  }, []);

  const handleChange = async (e) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
      ...(name === "department_id" ? { team_id: "" } : {}),
    }));

    if (name === "department_id") {
      setTeams([]);
      if (!value) return;

      try {
        setLoadingTeams(true);
        const response = await api.get(`/auth/departments/${value}/teams`);
        setTeams(response.data || []);
      } catch (err) {
        setError(
          err.response?.data?.detail || "Unable to load teams for this department."
        );
      } finally {
        setLoadingTeams(false);
      }
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (form.password !== form.confirm_password) {
      setError("Passwords do not match.");
      return;
    }

    if (form.password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (!form.department_id || !form.team_id) {
      setError("Please select both your department and team.");
      return;
    }

    setLoading(true);

    try {
      await api.post("/auth/register", {
        full_name: form.full_name.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        department_id: Number(form.department_id),
        team_id: Number(form.team_id),
      });

      setSuccess(
        "Registration submitted successfully! Your account is pending administrator approval. You can sign in after it is approved."
      );

    } catch (err) {
      const detail = err.response?.data?.detail;

      setError(
        Array.isArray(detail)
          ? detail.map(item => item.msg).join(", ")
          : detail || "Unable to create account. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-5 py-10">

      <button
        type="button"
        onClick={toggleTheme}
        className="fixed right-5 top-5 rounded-xl border border-white/10 bg-slate-900 px-4 py-2 text-sm text-white"
      >
        {theme === "dark" ? "Day mode" : "Night mode"}
      </button>

      <div className="w-full max-w-lg rounded-3xl border border-slate-800 bg-slate-900 p-8 shadow-2xl md:p-10">

        <div className="mb-7 text-center">
          <Headset size={42} className="mx-auto text-violet-400" />

          <h1 className="mt-4 text-2xl font-bold text-white">
            Create Your Account
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            Join Smart IT Helpdesk and manage your IT support requests.
          </p>
        </div>

        {error && (
          <div className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-400">
            {success}
          </div>
        )}

        <form onSubmit={handleRegister} className="space-y-5">

          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Full Name
            </label>

            <input
              type="text"
              name="full_name"
              value={form.full_name}
              onChange={handleChange}
              placeholder="Enter your full name"
              required
              maxLength={100}
              autoComplete="name"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-violet-500"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Email Address
            </label>

            <input
              type="email"
              name="email"
              value={form.email}
              onChange={handleChange}
              placeholder="Enter your email"
              required
              autoComplete="email"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-violet-500"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Department
            </label>
            <select
              name="department_id"
              value={form.department_id}
              onChange={handleChange}
              required
              disabled={loadingDepartments || departments.length === 0}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-violet-500 disabled:opacity-60"
            >
              <option value="">
                {loadingDepartments ? "Loading departments..." : "Select your department"}
              </option>
              {departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </select>
            {!loadingDepartments && departments.length === 0 && (
              <p className="mt-2 text-xs text-amber-400">
                No active departments are available. Please contact the administrator.
              </p>
            )}
          </div>

          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Team
            </label>
            <select
              name="team_id"
              value={form.team_id}
              onChange={handleChange}
              required
              disabled={!form.department_id || loadingTeams || teams.length === 0}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-violet-500 disabled:opacity-60"
            >
              <option value="">
                {!form.department_id
                  ? "Select a department first"
                  : loadingTeams
                    ? "Loading teams..."
                    : "Select your team"}
              </option>
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </select>
            {form.department_id && !loadingTeams && teams.length === 0 && (
              <p className="mt-2 text-xs text-amber-400">
                No active teams are available for this department.
              </p>
            )}
          </div>

          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Password
            </label>

            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                name="password"
                value={form.password}
                onChange={handleChange}
                placeholder="Minimum 8 characters"
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 pr-12 text-white outline-none focus:border-violet-500"
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400"
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Confirm Password
            </label>

            <input
              type={showPassword ? "text" : "password"}
              name="confirm_password"
              value={form.confirm_password}
              onChange={handleChange}
              placeholder="Re-enter your password"
              required
              autoComplete="new-password"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-violet-500"
            />
          </div>

          <p className="text-xs text-slate-500">
            New registrations receive the Employee role and require administrator
            approval. Your email domain must be enabled by the administrator.
            If your previous application was rejected, use the same email and password
            to correct your details and resubmit.
          </p>

          <button
            type="submit"
            disabled={
              loading ||
              loadingDepartments ||
              departments.length === 0 ||
              !form.department_id ||
              !form.team_id
            }
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 py-3 font-semibold text-white transition hover:bg-violet-500 disabled:opacity-50"
          >
            <UserPlus size={18} />
            {loading ? "Creating Account..." : "Create Account"}
          </button>

        </form>

        <p className="mt-7 text-center text-sm text-slate-400">
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-semibold text-violet-400 hover:text-violet-300"
          >
            Sign In
          </Link>
        </p>

      </div>
    </div>
  );
}

export default Register;
