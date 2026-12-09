import { useEffect, useState } from "react";
import { KeyRound, ShieldQuestion, RefreshCw, Save, LockKeyhole } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";

const QUESTIONS = [
  "What was the name of your first school?",
  "What was the name of your first pet?",
  "In which city were you born?",
  "What is the name of your favourite teacher?",
  "What was your childhood nickname?",
];

export default function AccountSecurity({ forcedMode = false }) {
  const { user, completeForcedPasswordChange } = useAuth();
  const isForced = forcedMode || Boolean(user?.force_password_change);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [questionCurrentPassword, setQuestionCurrentPassword] = useState("");
  const [questionBusy, setQuestionBusy] = useState(false);
  const [questionLoading, setQuestionLoading] = useState(true);
  const [configuredQuestion, setConfiguredQuestion] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadQuestion = async () => {
    setQuestionLoading(true);
    try {
      const response = await api.get("/auth/security-question/me");
      setConfiguredQuestion(response.data?.security_question || "");
      setQuestion(response.data?.security_question || "");
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to load security question status.");
    } finally { setQuestionLoading(false); }
  };
  useEffect(() => { if (!isForced) loadQuestion(); }, [isForced]);

  const changePassword = async event => {
    event.preventDefault(); setError(""); setMessage("");
    if (newPassword !== confirmPassword) { setError("New password and confirmation do not match."); return; }
    setPasswordBusy(true);
    try {
      const response = await api.put("/auth/change-password", { current_password: currentPassword, new_password: newPassword });
      setMessage(response.data?.message || "Password changed successfully.");
      setCurrentPassword(""); setNewPassword(""); setConfirmPassword("");
      if (isForced) await completeForcedPasswordChange?.();
    } catch (err) { setError(err.response?.data?.detail || "Unable to change password."); }
    finally { setPasswordBusy(false); }
  };

  const saveQuestion = async event => {
    event.preventDefault(); setError(""); setMessage(""); setQuestionBusy(true);
    try {
      const response = await api.put("/auth/security-question", { current_password: questionCurrentPassword, security_question: question, security_answer: answer });
      setConfiguredQuestion(response.data?.security_question || question);
      setAnswer(""); setQuestionCurrentPassword("");
      setMessage("Security question saved. You can now use it for password recovery.");
    } catch (err) { setError(err.response?.data?.detail || "Unable to save security question."); }
    finally { setQuestionBusy(false); }
  };

  return <section className="mx-auto max-w-4xl space-y-6">
    <div><h2 className="text-2xl font-bold text-white">{isForced ? "Set a new password" : "Account & Security"}</h2><p className="mt-1 text-sm text-slate-400">{isForced ? "Your administrator issued a temporary password. Choose a new password to unlock your account." : "Change your password and configure secure account recovery."}</p></div>
    {message && <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">{message}</p>}
    {error && <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}

    <form onSubmit={changePassword} className="space-y-4 rounded-2xl border border-slate-800 bg-[#111B2E] p-5 sm:p-6">
      <div className="flex items-center gap-3"><span className="rounded-xl bg-violet-500/10 p-3 text-violet-300"><KeyRound size={20}/></span><div><h3 className="font-semibold text-white">Change Password</h3><p className="text-xs text-slate-400">{isForced ? "Enter the temporary password you received, then choose your own password." : "Your current password is required to confirm this change."}</p></div></div>
      <div className="grid gap-3 md:grid-cols-3">
        <input required type="password" autoComplete="current-password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} placeholder="Current password" className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white outline-none focus:border-violet-500"/>
        <input required minLength={8} maxLength={128} type="password" autoComplete="new-password" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="New password (8+ chars)" className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white outline-none focus:border-violet-500"/>
        <input required minLength={8} maxLength={128} type="password" autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="Confirm new password" className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white outline-none focus:border-violet-500"/>
      </div>
      <button disabled={passwordBusy} className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50">{passwordBusy ? <RefreshCw size={16} className="animate-spin"/> : <LockKeyhole size={16}/>} {passwordBusy ? "Updating..." : "Update Password"}</button>
    </form>

    {!isForced && <form onSubmit={saveQuestion} className="space-y-4 rounded-2xl border border-slate-800 bg-[#111B2E] p-5 sm:p-6">
      <div className="flex items-center gap-3"><span className="rounded-xl bg-cyan-500/10 p-3 text-cyan-300"><ShieldQuestion size={20}/></span><div><h3 className="font-semibold text-white">Security Question</h3><p className="text-xs text-slate-400">Your answer is normalized and stored as a password hash.</p></div></div>
      {questionLoading ? <p className="text-sm text-slate-400">Checking recovery settings...</p> : <>
        {configuredQuestion && <p className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3 text-sm text-emerald-300">Current question: {configuredQuestion}</p>}
        <div className="grid gap-3 md:grid-cols-2">
          <input required type="password" autoComplete="current-password" value={questionCurrentPassword} onChange={e => setQuestionCurrentPassword(e.target.value)} placeholder="Confirm current password" className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white outline-none focus:border-cyan-500"/>
          <select required value={question} onChange={e => setQuestion(e.target.value)} className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white outline-none focus:border-cyan-500"><option value="">Choose a security question</option>{QUESTIONS.map(item => <option key={item} value={item}>{item}</option>)}</select>
        </div>
        <input required minLength={2} maxLength={120} value={answer} onChange={e => setAnswer(e.target.value)} placeholder="Your answer (case and extra spaces are ignored)" className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white outline-none focus:border-cyan-500"/>
        <button disabled={questionBusy} className="inline-flex items-center gap-2 rounded-xl bg-cyan-600 px-4 py-3 text-sm font-semibold text-white hover:bg-cyan-500 disabled:opacity-50">{questionBusy ? <RefreshCw size={16} className="animate-spin"/> : <Save size={16}/>} {questionBusy ? "Saving..." : configuredQuestion ? "Update Security Question" : "Save Security Question"}</button>
      </>}
    </form>}
    {!isForced && <p className="text-xs leading-5 text-slate-500">Choose an answer you can remember but that other people cannot easily guess. Avoid information visible on public social profiles.</p>}
  </section>;
}
