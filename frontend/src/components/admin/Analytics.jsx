
import { useEffect, useState } from "react";

import {
  RefreshCw,
  Ticket,
  Clock,
  Users,
  CheckCircle,
  AlertCircle,
  TrendingUp,
  UserCheck,
  CircleDot,
  FileDown,
  FileSpreadsheet,
} from "lucide-react";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  Legend,
} from "recharts";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

import api from "../../services/api";

// Chart colors
const CHART_COLORS = [
  "#8B5CF6",
  "#3B82F6",
  "#10B981",
  "#F59E0B",
  "#EC4899",
  "#06B6D4",
  "#F97316",
];

const PRIORITY_COLORS = {
  low: "#10B981",
  medium: "#3B82F6",
  high: "#F59E0B",
  critical: "#EF4444",
};

// Format labels
const formatLabel = (value) =>
  String(value || "Unknown")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

// Format resolution hours
const formatHours = (hours) => {
  if (hours === null || hours === undefined) {
    return "N/A";
  }

  if (hours < 1) {
    return `${Math.round(hours * 60)} min`;
  }

  if (hours < 24) {
    return `${hours.toFixed(1)} hrs`;
  }

  return `${(hours / 24).toFixed(1)} days`;
};

// CSV escaping
const escapeCSV = (value) => {
  const safeValue = String(value ?? "").replace(/"/g, '""');
  return `"${safeValue}"`;
};

// Summary card
function AnalyticsCard({
  title,
  value,
  subtitle,
  icon,
  color,
  bg,
}) {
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

      {subtitle && (
        <p className="mt-2 text-xs text-slate-500">
          {subtitle}
        </p>
      )}
    </div>
  );
}

// Chart container
function ChartCard({ title, subtitle, children }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-[#111B2E] p-5">
      <div className="mb-5">
        <h3 className="font-semibold text-white">
          {title}
        </h3>

        {subtitle && (
          <p className="mt-1 text-xs text-slate-500">
            {subtitle}
          </p>
        )}
      </div>

      {children}
    </div>
  );
}

// Empty chart
function EmptyChart({ message = "No data available yet." }) {
  return (
    <div className="flex h-full min-h-48 items-center justify-center text-sm text-slate-500">
      {message}
    </div>
  );
}

// Chart tooltip
function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) {
    return null;
  }

  return (
    <div className="rounded-xl border border-slate-700 bg-[#0D1424] p-3 shadow-xl">
      <p className="mb-2 text-xs text-slate-400">
        {label}
      </p>

      {payload.map((item, index) => (
        <p
          key={index}
          className="text-sm font-semibold"
          style={{ color: item.color || item.fill }}
        >
          {item.name}: {item.value}
        </p>
      ))}
    </div>
  );
}

export default function Analytics() {
  const [period, setPeriod] = useState(30);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);

  // Fetch analytics from backend
  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/admin/analytics", {
        params: {
          period_days: period,
        },
      });

      setAnalytics(response.data);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to load analytics data."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, [period]);

  // Prepare chart data
  const summary = analytics?.summary || {};

  // SLA analytics data
  const sla = analytics?.sla || {};
  const slaSummary = sla.summary || {};

  const slaPriorityData = (sla.priority_breakdown || []).map(
    (item) => ({
      name: formatLabel(item.priority),
      Response: item.response_compliance_rate ?? 0,
      Resolution: item.resolution_compliance_rate ?? 0,
    })
  );

  const slaBreakdownData = [
    {
      name: "Response SLA",
      Compliant: slaSummary.response_compliant ?? 0,
      Breached: slaSummary.response_breached ?? 0,
    },
    {
      name: "Resolution SLA",
      Compliant: slaSummary.resolution_compliant ?? 0,
      Breached: slaSummary.resolution_breached ?? 0,
    },
  ];

  const hasSlaData =
    (slaSummary.response_assessed ?? 0) > 0 ||
    (slaSummary.resolution_assessed ?? 0) > 0;

  const trendData = (analytics?.ticket_trend || []).map(
    (item) => ({
      ...item,
      date: item.date?.slice(5) || item.date,
    })
  );

  const categoryData = (
    analytics?.category_distribution || []
  ).map((item) => ({
    name: formatLabel(item.category),
    value: item.count,
  }));

  const priorityData = (
    analytics?.priority_distribution || []
  ).map((item) => ({
    name: formatLabel(item.priority),
    count: item.count,
    priority: String(item.priority).toLowerCase(),
  }));

  const technicianData = (
    analytics?.technician_performance || []
  ).map((item) => ({
    name: item.technician_name,
    Assigned: item.assigned_tickets,
    Resolved: item.resolved_tickets,
  }));

  const hasTrend = trendData.some(
    (item) => item.tickets > 0
  );

  const hasCategory = categoryData.some(
    (item) => item.value > 0
  );

  const hasPriority = priorityData.some(
    (item) => item.count > 0
  );

  const hasTechnicians = technicianData.length > 0;

  const resolutionRate =
    summary.total_tickets > 0
      ? (
          (summary.resolved_tickets /
            summary.total_tickets) *
          100
        ).toFixed(1)
      : "0.0";

  // ==========================================
  // EXPORT CSV
  // ==========================================

  const exportCSV = () => {
    if (!analytics) return;

    try {
      setExporting(true);

      const rows = [
        ["SMART IT HELPDESK - ANALYTICS REPORT"],
        ["Reporting Period", `Last ${period} Days`],
        ["Generated On", new Date().toLocaleString()],
        [],
        ["SUMMARY"],
        ["Metric", "Value"],
        ["Total Tickets", summary.total_tickets ?? 0],
        ["Open Tickets", summary.open_tickets ?? 0],
        ["In Progress Tickets", summary.in_progress_tickets ?? 0],
        ["Resolved Tickets", summary.resolved_tickets ?? 0],
        ["Unassigned Tickets", summary.unassigned_tickets ?? 0],
        ["Total Technicians", summary.total_technicians ?? 0],
        [
          "Average Resolution Time",
          formatHours(summary.average_resolution_hours),
        ],
        [],
        ["SLA PERFORMANCE"],
        ["Metric", "Assessed", "Compliant", "Breached", "Compliance Rate"],
        [
          "Response SLA",
          slaSummary.response_assessed ?? 0,
          slaSummary.response_compliant ?? 0,
          slaSummary.response_breached ?? 0,
          `${slaSummary.response_compliance_rate ?? 0}%`,
        ],
        [
          "Resolution SLA",
          slaSummary.resolution_assessed ?? 0,
          slaSummary.resolution_compliant ?? 0,
          slaSummary.resolution_breached ?? 0,
          `${slaSummary.resolution_compliance_rate ?? 0}%`,
        ],
        [
          "Overall SLA",
          slaSummary.overall_assessed ?? 0,
          slaSummary.overall_compliant ?? 0,
          (slaSummary.response_breached ?? 0) +
            (slaSummary.resolution_breached ?? 0),
          `${slaSummary.overall_compliance_rate ?? 0}%`,
        ],
        [],
        ["SLA PRIORITY BREAKDOWN"],
        [
          "Priority",
          "Response Assessed",
          "Response Compliant",
          "Response Breached",
          "Response Compliance %",
          "Resolution Assessed",
          "Resolution Compliant",
          "Resolution Breached",
          "Resolution Compliance %",
        ],
        ...(sla.priority_breakdown || []).map((item) => [
          formatLabel(item.priority),
          item.response_assessed ?? 0,
          item.response_compliant ?? 0,
          item.response_breached ?? 0,
          `${item.response_compliance_rate ?? 0}%`,
          item.resolution_assessed ?? 0,
          item.resolution_compliant ?? 0,
          item.resolution_breached ?? 0,
          `${item.resolution_compliance_rate ?? 0}%`,
        ]),
        [],
        ["DAILY TICKET TREND"],
        ["Date", "Tickets Created"],
        ...(analytics.ticket_trend || []).map((item) => [
          item.date,
          item.tickets,
        ]),
        [],
        ["CATEGORY DISTRIBUTION"],
        ["Category", "Tickets"],
        ...(analytics.category_distribution || []).map(
          (item) => [item.category, item.count]
        ),
        [],
        ["PRIORITY DISTRIBUTION"],
        ["Priority", "Tickets"],
        ...(analytics.priority_distribution || []).map(
          (item) => [item.priority, item.count]
        ),
        [],
        ["TECHNICIAN PERFORMANCE"],
        [
          "Technician",
          "Email",
          "Account Status",
          "Assigned",
          "Resolved",
          "Resolution Rate",
        ],
        ...(analytics.technician_performance || []).map(
          (item) => [
            item.technician_name,
            item.email,
            item.is_active ? "Active" : "Inactive",
            item.assigned_tickets,
            item.resolved_tickets,
            `${item.resolution_rate}%`,
          ]
        ),
      ];

      const csvContent = rows
        .map((row) =>
          row.map(escapeCSV).join(",")
        )
        .join("\r\n");

      const blob = new Blob(
        ["\uFEFF" + csvContent],
        { type: "text/csv;charset=utf-8;" }
      );

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = `Smart_IT_Analytics_${period}_Days.csv`;

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("CSV export error:", err);
      window.alert("Unable to export CSV report.");
    } finally {
      setExporting(false);
    }
  };

  // ==========================================
  // EXPORT PDF
  // ==========================================

  
const exportPDF = () => {
  if (!analytics) return;

  try {
    setExporting(true);

    const doc = new jsPDF("p", "mm", "a4");

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 14;

    const generatedDate = new Date().toLocaleString();

    // Brand colors
    const navy = [13, 20, 36];
    const violet = [124, 58, 237];
    const lightBg = [245, 247, 252];
    const muted = [100, 116, 139];
    const green = [5, 150, 105];

    // Reusable section heading
    const addSectionTitle = (title, subtitle, y) => {
      doc.setFillColor(...violet);
      doc.roundedRect(margin, y, 2, 12, 1, 1, "F");

      doc.setTextColor(...navy);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(13);
      doc.text(title, margin + 7, y + 5);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(...muted);
      doc.text(subtitle, margin + 7, y + 10);

      return y + 17;
    };

    // Consistent table design
    const tableStyle = {
      theme: "grid",
      margin: {
        left: margin,
        right: margin,
        bottom: 22,
      },
      headStyles: {
        fillColor: violet,
        textColor: [255, 255, 255],
        fontStyle: "bold",
        fontSize: 8,
        cellPadding: 3.5,
      },
      bodyStyles: {
        textColor: [51, 65, 85],
        fontSize: 8,
        cellPadding: 3.2,
        lineColor: [226, 232, 240],
      },
      alternateRowStyles: {
        fillColor: lightBg,
      },
      styles: {
        overflow: "linebreak",
        lineWidth: 0.15,
      },
    };

    // Repeating page header and footer
    const addPageDecoration = () => {
      const pageCount = doc.internal.getNumberOfPages();

      for (let page = 1; page <= pageCount; page++) {
        doc.setPage(page);

        if (page > 1) {
          doc.setFillColor(...navy);
          doc.rect(0, 0, pageWidth, 13, "F");

          doc.setTextColor(255, 255, 255);
          doc.setFontSize(8);
          doc.setFont("helvetica", "bold");
          doc.text("SMART IT HELPDESK", margin, 8.5);

          doc.setFont("helvetica", "normal");
          doc.text(
            "Analytics Performance Report",
            pageWidth - margin,
            8.5,
            { align: "right" }
          );
        }

        doc.setDrawColor(226, 232, 240);
        doc.line(
          margin,
          pageHeight - 15,
          pageWidth - margin,
          pageHeight - 15
        );

        doc.setFontSize(8);
        doc.setTextColor(...muted);

        doc.text(
          "Smart IT Helpdesk | Confidential",
          margin,
          pageHeight - 9
        );

        doc.text(
          `Page ${page} of ${pageCount}`,
          pageWidth - margin,
          pageHeight - 9,
          { align: "right" }
        );
      }
    };

    // ===================================
    // 1. COVER / EXECUTIVE SUMMARY
    // ===================================

    doc.setFillColor(...navy);
    doc.rect(0, 0, pageWidth, 65, "F");

    doc.setFillColor(...violet);
    doc.roundedRect(margin, 13, 8, 8, 2, 2, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("SMART IT HELPDESK", margin + 12, 19);

    doc.setFontSize(22);
    doc.text("Analytics Performance", margin, 39);
    doc.text("Report", margin, 49);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(203, 213, 225);

    doc.text(
      `Reporting Period: Last ${period} Days`,
      margin,
      58
    );

    doc.text(
      `Generated: ${generatedDate}`,
      pageWidth - margin,
      58,
      { align: "right" }
    );

    // Executive summary
    doc.setTextColor(...navy);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.text("Executive Summary", margin, 80);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...muted);

    const executiveText =
      `This report presents the operational performance of the Smart IT Helpdesk platform. ` +
      `It summarizes ticket activity, issue categories, priorities and technician performance ` +
      `for the selected reporting period.`;

    const executiveLines = doc.splitTextToSize(
      executiveText,
      pageWidth - margin * 2
    );

    doc.text(executiveLines, margin, 88);

    // KPI cards
    const kpis = [
      {
        label: "TOTAL TICKETS",
        value: summary.total_tickets ?? 0,
        color: violet,
      },
      {
        label: "RESOLVED",
        value: summary.resolved_tickets ?? 0,
        color: green,
      },
      {
        label: "TECHNICIANS",
        value: summary.total_technicians ?? 0,
        color: [2, 132, 199],
      },
      {
        label: "RESOLUTION RATE",
        value: `${resolutionRate}%`,
        color: violet,
      },
    ];

    const gap = 4;
    const cardWidth = (pageWidth - margin * 2 - gap * 3) / 4;
    const cardY = 110;

    kpis.forEach((item, index) => {
      const x = margin + index * (cardWidth + gap);

      doc.setFillColor(...lightBg);
      doc.roundedRect(x, cardY, cardWidth, 28, 2, 2, "F");

      doc.setFillColor(...item.color);
      doc.roundedRect(x, cardY, 2, 28, 1, 1, "F");

      doc.setFontSize(7);
      doc.setTextColor(...muted);
      doc.setFont("helvetica", "bold");

      doc.text(item.label, x + 4, cardY + 8);

      doc.setFontSize(17);
      doc.setTextColor(...navy);
      doc.text(String(item.value), x + 4, cardY + 20);
    });

    // Detailed summary table
    let y = addSectionTitle(
      "Operational Overview",
      "Key helpdesk performance indicators",
      149
    );

    autoTable(doc, {
      ...tableStyle,
      startY: y,
      head: [["Metric", "Value", "Description"]],
      body: [
        [
          "Total Tickets",
          summary.total_tickets ?? 0,
          "All registered tickets",
        ],
        [
          "Open Tickets",
          summary.open_tickets ?? 0,
          "Awaiting resolution",
        ],
        [
          "In Progress",
          summary.in_progress_tickets ?? 0,
          "Currently being handled",
        ],
        [
          "Resolved Tickets",
          summary.resolved_tickets ?? 0,
          "Successfully resolved",
        ],
        [
          "Unassigned Tickets",
          summary.unassigned_tickets ?? 0,
          "Waiting for technician assignment",
        ],
        [
          "Average Resolution Time",
          formatHours(summary.average_resolution_hours),
          "Based on recorded resolution history",
        ],
      ],
      columnStyles: {
        0: { cellWidth: 48 },
        1: { cellWidth: 30, halign: "center" },
      },
    });

    // ===================================
    // 2. TICKET TREND
    // ===================================

    y = doc.lastAutoTable.finalY + 12;

    y = addSectionTitle(
      "Ticket Activity",
      "Daily ticket creation trend",
      y
    );

    autoTable(doc, {
      ...tableStyle,
      startY: y,
      head: [["Date", "Tickets Created"]],
      body: (analytics.ticket_trend || []).map((item) => [
        item.date,
        item.tickets,
      ]),
      columnStyles: {
        1: { halign: "center" },
      },
    });

    // ===================================
    // 3. CATEGORY DISTRIBUTION
    // ===================================

    y = doc.lastAutoTable.finalY + 12;

    y = addSectionTitle(
      "Category Analysis",
      "Distribution of tickets by issue category",
      y
    );

    autoTable(doc, {
      ...tableStyle,
      startY: y,
      head: [["Category", "Ticket Count"]],
      body: (analytics.category_distribution || []).map((item) => [
        formatLabel(item.category),
        item.count,
      ]),
      columnStyles: {
        1: { halign: "center" },
      },
    });

    // ===================================
    // 4. PRIORITY DISTRIBUTION
    // ===================================

    y = doc.lastAutoTable.finalY + 12;

    y = addSectionTitle(
      "Priority Analysis",
      "Distribution of tickets by priority",
      y
    );

    autoTable(doc, {
      ...tableStyle,
      startY: y,
      head: [["Priority", "Ticket Count"]],
      body: (analytics.priority_distribution || []).map((item) => [
        formatLabel(item.priority),
        item.count,
      ]),
      columnStyles: {
        1: { halign: "center" },
      },
    });

    // ===================================
    // 5. TECHNICIAN PERFORMANCE
    // ===================================

    y = doc.lastAutoTable.finalY + 12;

    y = addSectionTitle(
      "Technician Performance",
      "Assigned and resolved ticket comparison",
      y
    );

    autoTable(doc, {
      ...tableStyle,
      startY: y,
      head: [[
        "Technician",
        "Account Status",
        "Assigned",
        "Resolved",
        "Resolution Rate",
      ]],
      body: (analytics.technician_performance || []).map((item) => [
        item.technician_name,
        item.is_active ? "Active" : "Inactive",
        item.assigned_tickets,
        item.resolved_tickets,
        `${item.resolution_rate}%`,
      ]),
      columnStyles: {
        1: { halign: "center" },
        2: { halign: "center" },
        3: { halign: "center" },
      },
    });

    // ===================================
    // 6. SLA PERFORMANCE
    // ===================================

    y = doc.lastAutoTable.finalY + 12;

    if (y > pageHeight - 55) {
      doc.addPage();
      y = 25;
    }

    y = addSectionTitle(
      "SLA Performance",
      "Response and resolution service-level compliance",
      y
    );

    autoTable(doc, {
      ...tableStyle,
      startY: y,
      head: [["Metric", "Assessed", "Compliant", "Breached", "Compliance"]],
      body: [
        [
          "Response SLA",
          slaSummary.response_assessed ?? 0,
          slaSummary.response_compliant ?? 0,
          slaSummary.response_breached ?? 0,
          `${slaSummary.response_compliance_rate ?? 0}%`,
        ],
        [
          "Resolution SLA",
          slaSummary.resolution_assessed ?? 0,
          slaSummary.resolution_compliant ?? 0,
          slaSummary.resolution_breached ?? 0,
          `${slaSummary.resolution_compliance_rate ?? 0}%`,
        ],
        [
          "Overall SLA",
          slaSummary.overall_assessed ?? 0,
          slaSummary.overall_compliant ?? 0,
          (slaSummary.response_breached ?? 0) +
            (slaSummary.resolution_breached ?? 0),
          `${slaSummary.overall_compliance_rate ?? 0}%`,
        ],
      ],
      columnStyles: {
        1: { halign: "center" },
        2: { halign: "center" },
        3: { halign: "center" },
        4: { halign: "center" },
      },
    });

    y = doc.lastAutoTable.finalY + 10;

    if ((sla.priority_breakdown || []).length > 0) {
      if (y > pageHeight - 55) {
        doc.addPage();
        y = 25;
      }

      y = addSectionTitle(
        "Priority-wise SLA Breakdown",
        "Compliance percentages by ticket priority",
        y
      );

      autoTable(doc, {
        ...tableStyle,
        startY: y,
        head: [[
          "Priority",
          "Response Assessed",
          "Response Breached",
          "Response %",
          "Resolution Assessed",
          "Resolution Breached",
          "Resolution %",
        ]],
        body: (sla.priority_breakdown || []).map((item) => [
          formatLabel(item.priority),
          item.response_assessed ?? 0,
          item.response_breached ?? 0,
          `${item.response_compliance_rate ?? 0}%`,
          item.resolution_assessed ?? 0,
          item.resolution_breached ?? 0,
          `${item.resolution_compliance_rate ?? 0}%`,
        ]),
        styles: { ...tableStyle.styles, fontSize: 7 },
        headStyles: { ...tableStyle.headStyles, fontSize: 7 },
      });
    }

    // ===================================
    // 7. FINAL NOTES
    // ===================================

    y = doc.lastAutoTable.finalY + 12;

    if (y > pageHeight - 35) {
      doc.addPage();
      y = 25;
    }

    doc.setFillColor(...lightBg);
    doc.roundedRect(
      margin,
      y,
      pageWidth - margin * 2,
      23,
      2,
      2,
      "F"
    );

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...navy);
    doc.text("Report Notes", margin + 5, y + 7);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...muted);

    doc.text(
      "Metrics are based on the analytics data returned by the system.",
      margin + 5,
      y + 14
    );

    doc.text(
      "SLA compliance is calculated from assessed response and resolution events.",
      margin + 5,
      y + 19
    );

    // Add page decorations after all pages are created
    addPageDecoration();

    // Save report
    doc.save(`Smart_IT_Professional_Analytics_${period}_Days.pdf`);

  } catch (err) {
    console.error("PDF export error:", err);
    window.alert("Unable to generate PDF report.");
  } finally {
    setExporting(false);
  }
};


  // ==========================================
  // LOADING AND ERROR STATES
  // ==========================================

  if (loading && !analytics) {
    return (
      <div className="flex min-h-80 items-center justify-center gap-3 text-slate-400">
        <RefreshCw className="animate-spin" size={22} />
        Loading analytics...
      </div>
    );
  }

  if (error && !analytics) {
    return (
      <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6">
        <div className="flex items-center gap-2 text-red-400">
          <AlertCircle size={20} />
          <p className="font-semibold">Analytics Error</p>
        </div>

        <p className="mt-2 text-sm text-slate-400">
          {error}
        </p>

        <button
          onClick={fetchAnalytics}
          className="mt-4 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700"
        >
          Try Again
        </button>
      </div>
    );
  }

  if (!analytics) return null;

  // ==========================================
  // MAIN DASHBOARD
  // ==========================================

  return (
    <div className="space-y-6 text-white">

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">
            Analytics Overview
          </h2>

          <p className="mt-1 text-sm text-slate-400">
            System-wide ticket totals, with trends and SLA metrics for the selected reporting period.
          </p>
        </div>

        {/* Filters and export buttons */}
        <div className="flex flex-wrap items-center gap-3">

          <select
            value={period}
            onChange={(event) =>
              setPeriod(Number(event.target.value))
            }
            className="rounded-xl border border-slate-700 bg-[#111B2E] px-4 py-2.5 text-sm text-slate-300 outline-none focus:border-violet-500"
          >
            <option value={7}>Last 7 Days</option>
            <option value={30}>Last 30 Days</option>
            <option value={90}>Last 90 Days</option>
            <option value={365}>Last 365 Days</option>
          </select>

          <button
            onClick={exportCSV}
            disabled={exporting || loading}
            className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm font-semibold text-emerald-400 transition hover:bg-emerald-500/20 disabled:opacity-50"
          >
            <FileSpreadsheet size={16} />
            Export CSV
          </button>

          <button
            onClick={exportPDF}
            disabled={exporting || loading}
            className="flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-700 disabled:opacity-50"
          >
            <FileDown size={16} />
            Export PDF
          </button>

          <button
            onClick={fetchAnalytics}
            disabled={loading}
            className="flex items-center gap-2 rounded-xl border border-slate-700 bg-[#111B2E] px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:border-violet-500 hover:text-white disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>

        </div>
      </div>

      {/* Refresh error */}
      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
          {error}
        </div>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">

        <AnalyticsCard
          title="Total Tickets"
          value={summary.total_tickets ?? 0}
          subtitle="All registered tickets"
          icon={<Ticket size={21} />}
          color="text-violet-400"
          bg="bg-violet-500/10"
        />

        <AnalyticsCard
          title="Open Tickets"
          value={summary.open_tickets ?? 0}
          subtitle="Awaiting resolution"
          icon={<CircleDot size={21} />}
          color="text-amber-400"
          bg="bg-amber-500/10"
        />

        <AnalyticsCard
          title="Resolved Tickets"
          value={summary.resolved_tickets ?? 0}
          subtitle={`${resolutionRate}% of all tickets`}
          icon={<CheckCircle size={21} />}
          color="text-emerald-400"
          bg="bg-emerald-500/10"
        />

        <AnalyticsCard
          title="In Progress"
          value={summary.in_progress_tickets ?? 0}
          subtitle="Currently being handled"
          icon={<TrendingUp size={21} />}
          color="text-blue-400"
          bg="bg-blue-500/10"
        />

      </div>

      {/* Secondary cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">

        <AnalyticsCard
          title="Unassigned Tickets"
          value={summary.unassigned_tickets ?? 0}
          subtitle="Waiting for technician assignment"
          icon={<AlertCircle size={21} />}
          color="text-orange-400"
          bg="bg-orange-500/10"
        />

        <AnalyticsCard
          title="Total Technicians"
          value={summary.total_technicians ?? 0}
          subtitle="Registered technician accounts"
          icon={<Users size={21} />}
          color="text-cyan-400"
          bg="bg-cyan-500/10"
        />

        <AnalyticsCard
          title="Average Resolution Time"
          value={formatHours(summary.average_resolution_hours)}
          subtitle="Based on recorded resolution history"
          icon={<Clock size={21} />}
          color="text-pink-400"
          bg="bg-pink-500/10"
        />

      </div>

      {/* SLA Performance */}
      <div>
        <div className="mb-4">
          <h3 className="text-lg font-bold text-white">
            SLA Performance
          </h3>
          <p className="mt-1 text-sm text-slate-400">
            Monitor response and resolution service-level compliance.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <AnalyticsCard
            title="Overall SLA Compliance"
            value={`${slaSummary.overall_compliance_rate ?? 0}%`}
            subtitle={`${slaSummary.overall_compliant ?? 0} of ${slaSummary.overall_assessed ?? 0} assessed events compliant`}
            icon={<CheckCircle size={21} />}
            color="text-violet-400"
            bg="bg-violet-500/10"
          />

          <AnalyticsCard
            title="Response Compliance"
            value={`${slaSummary.response_compliance_rate ?? 0}%`}
            subtitle={`${slaSummary.response_breached ?? 0} response breaches`}
            icon={<Clock size={21} />}
            color="text-blue-400"
            bg="bg-blue-500/10"
          />

          <AnalyticsCard
            title="Resolution Compliance"
            value={`${slaSummary.resolution_compliance_rate ?? 0}%`}
            subtitle={`${slaSummary.resolution_breached ?? 0} resolution breaches`}
            icon={<CheckCircle size={21} />}
            color="text-emerald-400"
            bg="bg-emerald-500/10"
          />

          <AnalyticsCard
            title="Total SLA Breaches"
            value={
              (slaSummary.response_breached ?? 0) +
              (slaSummary.resolution_breached ?? 0)
            }
            subtitle="Response and resolution breaches combined"
            icon={<AlertCircle size={21} />}
            color="text-red-400"
            bg="bg-red-500/10"
          />
        </div>
      </div>

      {/* SLA Charts */}
      <div className="grid gap-5 xl:grid-cols-2">
        <ChartCard
          title="SLA Compliance Overview"
          subtitle="Compliant versus breached SLA events"
        >
          {hasSlaData ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={slaBreakdownData}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#29364C"
                  vertical={false}
                />
                <XAxis
                  dataKey="name"
                  stroke="#64748B"
                  tick={{ fill: "#94A3B8", fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  stroke="#64748B"
                  tick={{ fill: "#94A3B8", fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip content={<CustomTooltip />} />
                <Legend
                  formatter={(value) => (
                    <span className="text-xs text-slate-400">{value}</span>
                  )}
                />
                <Bar
                  dataKey="Compliant"
                  fill="#10B981"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="Breached"
                  fill="#EF4444"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChart message="No SLA events assessed during this period." />
          )}
        </ChartCard>

        <ChartCard
          title="Priority-wise SLA Compliance"
          subtitle="Response and resolution compliance percentage"
        >
          {slaPriorityData.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={slaPriorityData}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#29364C"
                  vertical={false}
                />
                <XAxis
                  dataKey="name"
                  stroke="#64748B"
                  tick={{ fill: "#94A3B8", fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(value) => `${value}%`}
                  stroke="#64748B"
                  tick={{ fill: "#94A3B8", fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  content={<CustomTooltip />}
                  formatter={(value) => `${value}%`}
                />
                <Legend
                  formatter={(value) => (
                    <span className="text-xs text-slate-400">{value}</span>
                  )}
                />
                <Bar
                  dataKey="Response"
                  fill="#3B82F6"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="Resolution"
                  fill="#8B5CF6"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChart message="No priority-wise SLA data available." />
          )}
        </ChartCard>
      </div>

      {/* Ticket trends */}
      <ChartCard
        title="Ticket Creation Trends"
        subtitle={`Daily tickets created during the last ${period} days`}
      >
        {hasTrend ? (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={trendData}>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#29364C"
                vertical={false}
              />

              <XAxis
                dataKey="date"
                stroke="#64748B"
                tick={{ fill: "#94A3B8", fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                minTickGap={25}
              />

              <YAxis
                allowDecimals={false}
                stroke="#64748B"
                tick={{ fill: "#94A3B8", fontSize: 11 }}
                tickLine={false}
                axisLine={false}
              />

              <Tooltip content={<CustomTooltip />} />

              <Line
                type="monotone"
                dataKey="tickets"
                name="Tickets Created"
                stroke="#8B5CF6"
                strokeWidth={3}
                dot={false}
                activeDot={{
                  r: 6,
                  fill: "#8B5CF6",
                  stroke: "#FFFFFF",
                  strokeWidth: 2,
                }}
              />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <EmptyChart message="No tickets were created during this period." />
        )}
      </ChartCard>

      {/* Category and priority */}
      <div className="grid gap-5 xl:grid-cols-2">

        <ChartCard
          title="Category Distribution"
          subtitle="Tickets grouped by IT issue category"
        >
          {hasCategory ? (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={categoryData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={65}
                  outerRadius={100}
                  paddingAngle={4}
                >
                  {categoryData.map((item, index) => (
                    <Cell
                      key={`${item.name}-${index}`}
                      fill={
                        CHART_COLORS[
                          index % CHART_COLORS.length
                        ]
                      }
                    />
                  ))}
                </Pie>

                <Tooltip content={<CustomTooltip />} />

                <Legend
                  formatter={(value) => (
                    <span className="text-xs text-slate-400">
                      {value}
                    </span>
                  )}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChart message="No category data available." />
          )}
        </ChartCard>

        <ChartCard
          title="Priority Distribution"
          subtitle="Tickets grouped by priority level"
        >
          {hasPriority ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={priorityData}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#29364C"
                  vertical={false}
                />

                <XAxis
                  dataKey="name"
                  stroke="#64748B"
                  tick={{ fill: "#94A3B8", fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />

                <YAxis
                  allowDecimals={false}
                  stroke="#64748B"
                  tick={{ fill: "#94A3B8", fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />

                <Tooltip content={<CustomTooltip />} />

                <Bar
                  dataKey="count"
                  name="Tickets"
                  radius={[7, 7, 0, 0]}
                >
                  {priorityData.map((item, index) => (
                    <Cell
                      key={`${item.priority}-${index}`}
                      fill={
                        PRIORITY_COLORS[item.priority] ||
                        CHART_COLORS[
                          index % CHART_COLORS.length
                        ]
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChart message="No priority data available." />
          )}
        </ChartCard>

      </div>

      {/* Technician performance */}
      <ChartCard
        title="Technician Performance"
        subtitle="All technicians, including inactive accounts · Assigned tickets compared with resolved tickets"
      >
        {hasTechnicians ? (
          <>
            <ResponsiveContainer width="100%" height={320}>
              <BarChart
                data={technicianData}
                margin={{
                  top: 10,
                  right: 10,
                  left: 0,
                  bottom: 10,
                }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#29364C"
                  vertical={false}
                />

                <XAxis
                  dataKey="name"
                  stroke="#64748B"
                  tick={{ fill: "#94A3B8", fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />

                <YAxis
                  allowDecimals={false}
                  stroke="#64748B"
                  tick={{ fill: "#94A3B8", fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />

                <Tooltip content={<CustomTooltip />} />

                <Legend
                  formatter={(value) => (
                    <span className="text-xs text-slate-400">
                      {value}
                    </span>
                  )}
                />

                <Bar
                  dataKey="Assigned"
                  fill="#8B5CF6"
                  radius={[6, 6, 0, 0]}
                />

                <Bar
                  dataKey="Resolved"
                  fill="#10B981"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>

            <div className="mt-5 space-y-3">
              {analytics.technician_performance.map((tech) => (
                <div
                  key={tech.technician_id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0D1424] p-4"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-400">
                      <UserCheck size={19} />
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-white">
                        {tech.technician_name}
                      </p>

                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <p className="text-xs text-slate-500">
                          {tech.email}
                        </p>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                            tech.is_active
                              ? "border border-emerald-500/20 bg-emerald-500/10 text-emerald-400"
                              : "border border-slate-600 bg-slate-700/40 text-slate-300"
                          }`}
                          title={tech.is_active ? "Technician account is active" : "Technician account is inactive"}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              tech.is_active ? "bg-emerald-400" : "bg-slate-400"
                            }`}
                          />
                          {tech.is_active ? "Active" : "Inactive"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <span className="text-slate-400">
                      Assigned:{" "}
                      <strong className="text-white">
                        {tech.assigned_tickets}
                      </strong>
                    </span>

                    <span className="text-slate-400">
                      Resolved:{" "}
                      <strong className="text-emerald-400">
                        {tech.resolved_tickets}
                      </strong>
                    </span>

                    <span className="rounded-lg bg-violet-500/10 px-3 py-2 font-semibold text-violet-400">
                      {tech.resolution_rate}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <EmptyChart message="No technicians registered yet." />
        )}
      </ChartCard>

      {/* Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#111B2E] px-5 py-4">
        <div>
          <p className="text-sm font-medium text-white">
            Analytics Report
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Showing data for the last {period} days where applicable.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-emerald-400">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          Connected to API
        </div>
      </div>

    </div>
  );
}
