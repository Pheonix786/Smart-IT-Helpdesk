
import { useEffect, useState } from "react";
import {
  Clock,
  AlertTriangle,
  CheckCircle2
} from "lucide-react";

function parseUTC(value) {
  if (!value) return null;

  const normalized = value.endsWith("Z")
    ? value
    : `${value}Z`;

  const date = new Date(normalized);

  return Number.isNaN(date.getTime()) ? null : date;
}

function formatTime(seconds) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  const pad = value => String(value).padStart(2, "0");

  if (days > 0) {
    return `${days}d ${pad(hours)}:${pad(minutes)}:${pad(secs)}`;
  }

  return `${pad(hours)}:${pad(minutes)}:${pad(secs)}`;
}

function SLAItem({
  title,
  deadlineValue,
  completed,
  completedAt,
  breachValue,
  now
}) {
  const deadline = parseUTC(deadlineValue);
  const actualCompletion = parseUTC(completedAt);

  const recordedBreach = Boolean(breachValue);

  let status = "Unavailable";
  let remaining = null;
  let color = "text-slate-400";
  let background = "bg-slate-500/10";
  let message = "No SLA deadline available";
  let Icon = Clock;

  if (deadline && completed) {
    const lateCompletion =
      actualCompletion &&
      actualCompletion > deadline;

    if (recordedBreach || lateCompletion) {
      status = "Breached";
      color = "text-red-400";
      background = "bg-red-500/10";
      message = "Completed after SLA deadline";
      Icon = AlertTriangle;
    } else {
      status = "Completed";
      color = "text-emerald-400";
      background = "bg-emerald-500/10";
      message = "Completion recorded";
      Icon = CheckCircle2;
    }
  } else if (deadline) {
    remaining = Math.max(
      0,
      Math.floor((deadline.getTime() - now) / 1000)
    );

    if (recordedBreach || remaining === 0) {
      status = "Overdue";
      color = "text-red-400";
      background = "bg-red-500/10";
      message = "SLA deadline has passed";
      Icon = AlertTriangle;
    } else {
      status = "On track";
      color = "text-emerald-400";
      background = "bg-emerald-500/10";
      message = "Time remaining";
    }
  }

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-slate-300">
          {title}
        </p>

        <span
          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold ${background} ${color}`}
        >
          <Icon size={13} />
          {status}
        </span>
      </div>

      <p className={`mt-4 text-2xl font-bold tabular-nums ${color}`}>
        {remaining !== null
          ? remaining === 0
            ? "00:00:00"
            : formatTime(remaining)
          : completed
            ? "Completed"
            : "--:--:--"}
      </p>

      <p className="mt-2 text-xs text-slate-500">
        {message}
      </p>

      {deadline && (
        <p className="mt-2 text-xs text-slate-500">
          Deadline: {deadline.toLocaleString()}
        </p>
      )}
    </div>
  );
}

function SLAStatus({ ticket }) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  if (!ticket) return null;

  const responseCompleted = Boolean(ticket.first_response_at);

  const resolutionCompleted = [
    "resolved",
    "closed"
  ].includes(ticket.status?.toLowerCase());

  return (
    <div className="space-y-3">
      <div>
        <h3 className="font-semibold text-white">
          SLA Monitoring
        </h3>

        <p className="mt-1 text-xs text-slate-500">
          24/7 deadline tracking
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <SLAItem
          title="Response SLA"
          deadlineValue={ticket.response_due_at}
          completed={responseCompleted}
          completedAt={ticket.first_response_at}
          breachValue={ticket.sla_response_breached_at}
          now={now}
        />

        <SLAItem
          title="Resolution SLA"
          deadlineValue={ticket.resolution_due_at}
          completed={resolutionCompleted}
          completedAt={null}
          breachValue={ticket.sla_resolution_breached_at}
          now={now}
        />
      </div>
    </div>
  );
}

export default SLAStatus;
