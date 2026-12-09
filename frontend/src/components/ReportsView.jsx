
import { useMemo, useState } from "react";
import {
  BarChart3,
  ClipboardList,
  CalendarDays,
  Mail,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Download,
  RefreshCw,
} from "lucide-react";
import { useOpsTrack } from "../context/OpsTrackContext";
import { API_BASE_URL, handleUnauthorizedResponse } from "../services/api";
import "../styles/reports.css";
import { formatDate } from "../utils/dateFormat";
import { localDateKey } from "../utils/todos";
import DdMmDateInput from "./DdMmDateInput";

const today = localDateKey(new Date());

function getDateValue(item) {
  return (item.createdAt || item.emailDate || item.dueDate || "").slice(0, 10);
}

function safeCSV(value) {
  return `"${String(value ?? "").replaceAll('"', '""')}"`;
}

function downloadCSV(filename, rows) {
  const csv = rows.map((row) => row.map(safeCSV).join(",")).join("\n");
  const blob = new Blob(["\uFEFF" + csv], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function ProgressRow({ label, count, total }) {
  const percentage = total > 0 ? (count / total) * 100 : 0;

  return (
    <div className="report-progress-row">
      <div className="report-progress-label">
        <span>{label}</span>
        <strong>{count}</strong>
      </div>

      <div className="report-progress-track">
        <div
          className="report-progress-fill"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

function ReportCard({ title, value, subtitle, icon: Icon }) {
  return (
    <div className="report-stat-card">
      <div className="report-stat-top">
        <span>{title}</span>
        <div className="report-stat-icon">
          <Icon size={19} />
        </div>
      </div>

      <h3>{value}</h3>
      <p>{subtitle}</p>
    </div>
  );
}

export default function ReportsView() {
  const { records = [], followUps = [], emails = [] } = useOpsTrack();

  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [reportType, setReportType] = useState("All");

  const filteredRecords = useMemo(() => {
    return records.filter((record) => {
      const date = getDateValue(record);

      const matchesFrom = !fromDate || date >= fromDate;
      const matchesTo = !toDate || date <= toDate;
      const matchesType =
        reportType === "All" || record.type === reportType;

      return matchesFrom && matchesTo && matchesType;
    });
  }, [records, fromDate, toDate, reportType]);

  const filteredFollowUps = useMemo(() => {
    return followUps.filter((item) => {
      const date = getDateValue(item);
      return (!fromDate || date >= fromDate) && (!toDate || date <= toDate);
    });
  }, [followUps, fromDate, toDate]);

  const filteredEmails = useMemo(() => {
    return emails.filter((item) => {
      const date = getDateValue(item);
      return (!fromDate || date >= fromDate) && (!toDate || date <= toDate);
    });
  }, [emails, fromDate, toDate]);

  const recordCount = filteredRecords.length;

  const completedRecords = filteredRecords.filter(
    (item) => item.status === "Completed"
  ).length;

  const activeRecords = filteredRecords.filter(
    (item) =>
      !["Completed", "Cancelled"].includes(item.status)
  ).length;

  const overdueRecords = filteredRecords.filter(
    (item) =>
      item.dueDate &&
      item.dueDate < today &&
      !["Completed", "Cancelled"].includes(item.status)
  ).length;

  const overdueFollowUps = filteredFollowUps.filter(
    (item) =>
      item.dueDate &&
      item.dueDate < today &&
      item.status !== "Completed" &&
      item.status !== "Cancelled"
  ).length;

  const pendingFollowUps = filteredFollowUps.filter(
    (item) => item.status === "Pending"
  ).length;

  const completedFollowUps = filteredFollowUps.filter(
    (item) => item.status === "Completed"
  ).length;

  const recordTypes = ["Issue", "Task"];
  const statuses = [
    "Open",
    "In Progress",
    "Waiting",
    "Scheduled",
    "Completed",
    "Cancelled",
  ];
  const priorities = ["Critical", "High", "Medium", "Low"];

  const typeCounts = Object.fromEntries(
    recordTypes.map((type) => [
      type,
      filteredRecords.filter((item) => item.type === type).length,
    ])
  );

  const statusCounts = Object.fromEntries(
    statuses.map((status) => [
      status,
      filteredRecords.filter((item) => item.status === status).length,
    ])
  );

  const priorityCounts = Object.fromEntries(
    priorities.map((priority) => [
      priority,
      filteredRecords.filter((item) => item.priority === priority).length,
    ])
  );

  const incomingEmails = filteredEmails.filter(
    (item) => item.direction === "Incoming"
  ).length;

  const outgoingEmails = filteredEmails.filter(
    (item) => item.direction === "Outgoing"
  ).length;

  const draftEmails = filteredEmails.filter(
    (item) => item.status === "Draft"
  ).length;

  function resetFilters() {
    setFromDate("");
    setToDate("");
    setReportType("All");
  }

  function exportRecords() {
    const rows = [
      [
        "Record ID",
        "Title",
        "Type",
        "Status",
        "Priority",
        "Assigned To",
        "Due Date",
        "Created At",
        "Description",
      ],
      ...filteredRecords.map((item) => [
        item.id,
        item.title,
        item.type,
        item.status,
        item.priority,
        item.assignedTo,
        formatDate(item.dueDate),
        item.createdAt,
        item.description,
      ]),
    ];

    downloadCSV("OpsTrack_Records_Report.csv", rows);
  }

  async function downloadServerReport(format) {
    const params = new URLSearchParams();
    if (reportType !== "All") params.set("record_type", reportType);
    if (fromDate) params.set("from_date", fromDate);
    if (toDate) params.set("to_date", toDate);
    const token = localStorage.getItem("access_token");
    const response = await fetch(
      `${API_BASE_URL}/api/reports/export/${format}?${params.toString()}`,
      { headers: token ? { Authorization: `Bearer ${token}` } : {} },
    );
    handleUnauthorizedResponse(response);
    if (!response.ok) throw new Error(`Could not generate ${format.toUpperCase()} report.`);
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `records-report.${format === "excel" ? "xlsx" : "pdf"}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function exportFollowUps() {
    const rows = [
      ["Title", "Record ID", "Status", "Priority", "Due Date", "Notes"],
      ...filteredFollowUps.map((item) => [
        item.title,
        item.recordId,
        item.status,
        item.priority,
        formatDate(item.dueDate),
        item.notes,
      ]),
    ];

    downloadCSV("OpsTrack_FollowUps_Report.csv", rows);
  }

  function exportEmails() {
    const rows = [
      ["Subject", "Recipient", "Record ID", "Direction", "Status", "Date"],
      ...filteredEmails.map((item) => [
        item.subject,
        item.recipient,
        item.recordId,
        item.direction,
        item.status,
        item.emailDate,
      ]),
    ];

    downloadCSV("OpsTrack_Emails_Report.csv", rows);
  }

  return (
    <div className="reports-module">
      <div className="reports-header">
        <div>
          <h2>Reports</h2>
          <p>Analyze records, follow-ups and email activity.</p>
        </div>

        <button className="report-export-main" onClick={exportRecords}>
          <Download size={17} />
          Export Records
        </button>
        <button className="report-export-main" onClick={() => downloadServerReport("excel").catch((error) => window.alert(error.message))}>
          <Download size={17} /> Export Excel
        </button>
        <button className="report-export-main" onClick={() => downloadServerReport("pdf").catch((error) => window.alert(error.message))}>
          <Download size={17} /> Export PDF
        </button>
      </div>

      {/* Filters */}
      <div className="report-filter-panel">
        <div className="report-filter-field">
          <label>From Date</label>
          <DdMmDateInput
            value={fromDate}
            onChange={(event) => setFromDate(event.target.value)}
          />
        </div>

        <div className="report-filter-field">
          <label>To Date</label>
          <DdMmDateInput
            value={toDate}
            onChange={(event) => setToDate(event.target.value)}
          />
        </div>

        <div className="report-filter-field">
          <label>Record Type</label>
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value)}
          >
            <option value="All">All Types</option>
            {recordTypes.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>

        <button className="report-reset-btn" onClick={resetFilters}>
          <RefreshCw size={15} />
          Reset
        </button>
      </div>

      {/* Overview */}
      <div className="reports-section">
        <div className="reports-section-title">
          <BarChart3 size={20} />
          <h3>Overall Overview</h3>
        </div>

        <div className="report-stats-grid">
          <ReportCard
            title="Total Records"
            value={recordCount}
            subtitle="Matching filters"
            icon={ClipboardList}
          />

          <ReportCard
            title="Completed"
            value={completedRecords}
            subtitle="Records completed"
            icon={CheckCircle2}
          />

          <ReportCard
            title="Active Records"
            value={activeRecords}
            subtitle="Not completed or cancelled"
            icon={Clock}
          />

          <ReportCard
            title="Overdue Records"
            value={overdueRecords}
            subtitle="Past due date"
            icon={AlertTriangle}
          />
        </div>
      </div>

      {/* Record Types */}
      <div className="reports-section">
        <div className="reports-section-title">
          <ClipboardList size={20} />
          <h3>Records by Type</h3>
        </div>

        <div className="report-analysis-grid">
          <div className="report-analysis-card">
            <h4>Record Distribution</h4>

            {recordTypes.map((type) => (
              <ProgressRow
                key={type}
                label={type}
                count={typeCounts[type]}
                total={recordCount}
              />
            ))}

            {recordCount === 0 && (
              <p className="report-empty-text">No records available.</p>
            )}
          </div>

          <div className="report-analysis-card">
            <h4>Priority Distribution</h4>

            {priorities.map((priority) => (
              <ProgressRow
                key={priority}
                label={priority}
                count={priorityCounts[priority]}
                total={recordCount}
              />
            ))}

            {recordCount === 0 && (
              <p className="report-empty-text">No records available.</p>
            )}
          </div>
        </div>
      </div>

      {/* Status */}
      <div className="reports-section">
        <div className="reports-section-title">
          <BarChart3 size={20} />
          <h3>Status Breakdown</h3>
        </div>

        <div className="report-analysis-card">
          {statuses.map((status) => (
            <ProgressRow
              key={status}
              label={status}
              count={statusCounts[status]}
              total={recordCount}
            />
          ))}

          {recordCount === 0 && (
            <p className="report-empty-text">No records available.</p>
          )}
        </div>
      </div>

      {/* Follow Ups */}
      <div className="reports-section">
        <div className="reports-section-title">
          <CalendarDays size={20} />
          <h3>Follow-up Report</h3>
        </div>

        <div className="report-stats-grid">
          <ReportCard
            title="Total Follow-ups"
            value={filteredFollowUps.length}
            subtitle="Matching date range"
            icon={CalendarDays}
          />

          <ReportCard
            title="Pending"
            value={pendingFollowUps}
            subtitle="Awaiting completion"
            icon={Clock}
          />

          <ReportCard
            title="Completed"
            value={completedFollowUps}
            subtitle="Completed follow-ups"
            icon={CheckCircle2}
          />

          <ReportCard
            title="Overdue"
            value={overdueFollowUps}
            subtitle="Past due date"
            icon={AlertTriangle}
          />
        </div>

        <div className="report-export-row">
          <button className="report-secondary-btn" onClick={exportFollowUps}>
            <Download size={16} />
            Export Follow-ups CSV
          </button>
        </div>
      </div>

      {/* Email Report */}
      <div className="reports-section">
        <div className="reports-section-title">
          <Mail size={20} />
          <h3>Email Activity</h3>
        </div>

        <div className="report-stats-grid">
          <ReportCard
            title="Total Emails"
            value={filteredEmails.length}
            subtitle="Matching date range"
            icon={Mail}
          />

          <ReportCard
            title="Incoming"
            value={incomingEmails}
            subtitle="Incoming email entries"
            icon={Mail}
          />

          <ReportCard
            title="Outgoing"
            value={outgoingEmails}
            subtitle="Outgoing email entries"
            icon={Mail}
          />

          <ReportCard
            title="Drafts"
            value={draftEmails}
            subtitle="Saved drafts"
            icon={Clock}
          />
        </div>

        <div className="report-export-row">
          <button className="report-secondary-btn" onClick={exportEmails}>
            <Download size={16} />
            Export Emails CSV
          </button>
        </div>
      </div>

      {/* Record table */}
      <div className="reports-section">
        <div className="reports-section-title">
          <ClipboardList size={20} />
          <h3>Records Summary</h3>
        </div>

        <div className="report-table-wrapper">
          <table className="report-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Title</th>
                <th>Type</th>
                <th>Status</th>
                <th>Priority</th>
                <th>Assigned To</th>
                <th>Due Date</th>
              </tr>
            </thead>

            <tbody>
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan="7" className="report-table-empty">
                    No records found for the selected filters.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((item) => (
                  <tr key={item.id}>
                    <td>{item.id}</td>
                    <td>{item.title}</td>
                    <td>{item.type}</td>
                    <td>
                      <span
                        className={`report-status-badge ${item.status
                          .toLowerCase()
                          .replaceAll(" ", "-")}`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td>{item.priority || "—"}</td>
                    <td>{item.assignedTo || "—"}</td>
                    <td>{item.dueDate ? formatDate(item.dueDate) : "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
