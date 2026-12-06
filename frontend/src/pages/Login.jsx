
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Headset,
  ShieldCheck,
  Moon,
  Sun
} from "lucide-react";

import { useTheme } from "../context/ThemeContext";
import LoginForm from "../components/auth/LoginForm";
import { useAuth } from "../context/AuthContext";

function Login() {
  const { login } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async (credentials) => {
    setLoading(true);
    setError("");

    try {
      const user = await login(credentials);

      const dashboardRoutes = {
        admin: "/admin/dashboard",
        technician: "/technician/dashboard",
        employee: "/employee/dashboard",
      };

      navigate(dashboardRoutes[user.role] || "/unauthorized");

    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Unable to login. Please check your credentials."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-5 py-10">

      {/* Day / Night Mode Toggle */}
      <button
        type="button"
        onClick={toggleTheme}
        className="fixed right-5 top-5 z-10 flex items-center gap-2 rounded-xl border border-current/10 bg-slate-900 px-4 py-2 text-sm text-white shadow-lg"
        aria-label="Toggle day and night mode"
      >
        {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
        {theme === "dark" ? "Day mode" : "Night mode"}
      </button>

      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-slate-800 bg-slate-900 shadow-2xl md:grid-cols-2">

        {/* Left Branding Section */}
        <div className="hidden flex-col justify-between bg-gradient-to-br from-violet-700 via-indigo-700 to-blue-800 p-12 md:flex">

          <div>
            <div className="mb-8 flex items-center gap-3">
              <Headset size={34} />

              <span className="text-xl font-bold">
                Smart IT Helpdesk
              </span>
            </div>

            <h1 className="text-4xl font-bold leading-tight">
              Intelligent IT Support, Simplified.
            </h1>

            <p className="mt-5 text-indigo-100">
              Manage IT incidents, track support requests and
              resolve technical issues with an intelligent
              service management platform.
            </p>
          </div>

          <div className="flex items-center gap-3 text-sm text-indigo-100">
            <ShieldCheck size={20} />
            Secure IT Service Management
          </div>

        </div>

        {/* Right Login Section */}
        <div className="flex flex-col justify-center p-8 md:p-12">

          <div className="mb-8 md:hidden">
            <Headset size={36} className="text-violet-400" />

            <h1 className="mt-3 text-2xl font-bold text-white">
              Smart IT Helpdesk
            </h1>
          </div>

          <h2 className="text-3xl font-bold text-white">
            Welcome Back
          </h2>

          <p className="mt-2 text-slate-400">
            Sign in to access your workspace.
          </p>

          {/* Login Error */}
          {error && (
            <p className="mt-5 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
              {error}
            </p>
          )}

          {/* Login Form */}
          <div className="mt-8">
            <LoginForm
              onLogin={handleLogin}
              loading={loading}
            />
          </div>

          <p className="mt-5 text-center text-sm">
            <Link to="/forgot-password" className="font-semibold text-violet-400 transition hover:text-violet-300">Forgot password?</Link>
          </p>

          {/* Registration Link */}
          <p className="mt-4 text-center text-sm text-slate-400">
            Don't have an account?{" "}
            <Link
              to="/register"
              className="font-semibold text-violet-400 transition hover:text-violet-300"
            >
              Create Account
            </Link>
          </p>

          {/* Footer */}
          <p className="mt-8 text-center text-xs text-slate-500">
            Smart IT Helpdesk · AI-Powered ITSM Platform
          </p>

        </div>
      </div>
    </div>
  );
}

export default Login;
