import { Building2, Mail, ShieldCheck, UserRound, Users } from "lucide-react";

export default function ProfilePanel({ user }) {
  return (
    <section className="mx-auto max-w-3xl space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-white">My Profile</h2>
        <p className="mt-1 text-sm text-slate-400">Your account information, organisation and access role.</p>
      </div>
      <div className="rounded-2xl border border-slate-800 bg-[#111B2E] p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-4 border-b border-slate-800 pb-6">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-500/15 text-2xl font-bold text-violet-300">
            {user?.full_name?.charAt(0)?.toUpperCase() || "U"}
          </div>
          <div>
            <h3 className="text-xl font-semibold text-white">{user?.full_name || "User"}</h3>
            <p className="mt-1 text-sm capitalize text-violet-300">{user?.role || "user"}</p>
          </div>
        </div>
        <div className="grid gap-4 pt-6 sm:grid-cols-2">
          <InfoCard icon={UserRound} label="Full name" value={user?.full_name} />
          <InfoCard icon={Mail} label="Email address" value={user?.email} />
          <InfoCard icon={Building2} label="Department" value={user?.department_name || "Not assigned yet"} />
          <InfoCard icon={Users} label="Team" value={user?.team_name || "Not assigned yet"} />
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 sm:col-span-2">
            <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-slate-500">
              <ShieldCheck size={15} /> Account status
            </div>
            <p className={`mt-2 font-medium ${user?.is_active === false ? "text-red-300" : "text-emerald-300"}`}>
              {user?.is_active === false ? "Inactive" : "Active"}
            </p>
          </div>
        </div>
        <p className="mt-5 text-xs text-slate-500">For password updates and recovery settings, open Account & Security.</p>
      </div>
    </section>
  );
}

function InfoCard({ icon: Icon, label, value }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-slate-500">
        <Icon size={15} /> {label}
      </div>
      <p className="mt-2 font-medium text-slate-200">{value || "Not available"}</p>
    </div>
  );
}
