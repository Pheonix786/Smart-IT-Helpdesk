import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, KeyRound, RefreshCw, ShieldQuestion } from "lucide-react";
import api from "../services/api";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const navigate = useNavigate();

  const fetchQuestion = async event => {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const response = await api.get("/auth/security-question", { params: { email } });
      setQuestion(response.data.security_question); setStep(2);
    } catch (err) {
      setError(err.response?.data?.detail || "No recovery question is available. Contact your administrator if you have not configured one.");
    } finally { setBusy(false); }
  };

  const resetPassword = async event => {
    event.preventDefault(); setError(""); setMessage("");
    if (newPassword !== confirmPassword) { setError("Passwords do not match."); return; }
    setBusy(true);
    try {
      const response = await api.post("/auth/forgot-password", { email, security_answer: answer, new_password: newPassword });
      setMessage(response.data?.message || "Password reset successfully.");
      window.setTimeout(() => navigate("/login"), 1200);
    } catch (err) { setError(err.response?.data?.detail || "Password reset failed. Check your answer and try again."); }
    finally { setBusy(false); }
  };

  return <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-10 text-white"><div className="w-full max-w-lg rounded-3xl border border-slate-800 bg-slate-900 p-6 shadow-2xl sm:p-9">
    <Link to="/login" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft size={16}/> Back to login</Link>
    <div className="mt-7 flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-500/10 text-violet-300"><KeyRound size={23}/></div>
    <h1 className="mt-4 text-2xl font-bold">Reset your password</h1><p className="mt-2 text-sm text-slate-400">Verify your account using the security question configured in your profile.</p>
    {error && <p className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
    {message && <p className="mt-5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">{message}</p>}
    {step === 1 ? <form onSubmit={fetchQuestion} className="mt-7 space-y-4"><label className="block text-sm text-slate-300">Registered email address</label><input required type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm outline-none focus:border-violet-500"/><button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 font-semibold hover:bg-violet-500 disabled:opacity-50">{busy && <RefreshCw size={16} className="animate-spin"/>} Continue</button></form> :
      <form onSubmit={resetPassword} className="mt-7 space-y-4"><div className="rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-4"><div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-cyan-300"><ShieldQuestion size={15}/> Security question</div><p className="mt-2 text-sm text-slate-200">{question}</p></div>
        <input required value={answer} onChange={e => setAnswer(e.target.value)} placeholder="Your security answer" className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm outline-none focus:border-violet-500"/>
        <input required minLength={8} maxLength={128} type="password" autoComplete="new-password" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="New password (8+ characters)" className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm outline-none focus:border-violet-500"/>
        <input required minLength={8} maxLength={128} type="password" autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="Confirm new password" className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm outline-none focus:border-violet-500"/>
        <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 font-semibold hover:bg-violet-500 disabled:opacity-50">{busy && <RefreshCw size={16} className="animate-spin"/>} Reset Password</button>
      </form>}
  </div></div>;
}
