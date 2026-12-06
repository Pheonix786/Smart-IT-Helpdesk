import { Moon, Sun, Monitor } from "lucide-react";
import { useTheme } from "../../context/ThemeContext";

export default function AppearanceSettings({ compact = false }) {
  const { theme, setTheme } = useTheme();

  return (
    <section className="surface-card rounded-2xl border p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-violet-500/10 p-3 text-violet-500">
          <Monitor size={21} />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold">Appearance</h3>
          <p className="muted-text mt-1 text-sm">Choose how Smart IT Helpdesk looks across all dashboards and the login screen.</p>
        </div>
      </div>
      <div className={`mt-5 grid gap-3 ${compact ? "grid-cols-2" : "sm:grid-cols-2"}`}>
        <button type="button" onClick={() => setTheme("light")} aria-pressed={theme === "light"}
          className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium transition ${theme === "light" ? "border-violet-500 bg-violet-500/10 text-violet-600" : "surface-subtle border-current/10"}`}>
          <Sun size={17} /> Day mode
        </button>
        <button type="button" onClick={() => setTheme("dark")} aria-pressed={theme === "dark"}
          className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium transition ${theme === "dark" ? "border-violet-500 bg-violet-500/10 text-violet-400" : "surface-subtle border-current/10"}`}>
          <Moon size={17} /> Night mode
        </button>
      </div>
      <p className="muted-text mt-3 text-xs">Current mode: {theme === "dark" ? "Night" : "Day"}. Your choice is saved automatically on this device.</p>
    </section>
  );
}
