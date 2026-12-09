// import { useMemo, useState } from "react";
// import { AlertCircle, CheckCircle2, Clock3, Search } from "lucide-react";
// import { useOpsTrack } from "../context/OpsTrackContext";
// import {
//   filterAndSortTodos,
//   addCalendarDays,
//   getDefaultTodoDateRange,
//   getOverdueTodos,
//   getRecordDueDate,
//   validateTodoDateRange,
// } from "../utils/todos";
// import "../styles/todos.css";

// function uniqueValues(records, field) {
//   return [...new Set(records.map((record) => record[field]).filter(Boolean))].sort(
//     (left, right) => left.localeCompare(right)
//   );
// }

// function dueLabel(dateKey, today) {
//   if (dateKey < today) return "Overdue";
//   if (dateKey === today) return "Due Today";
//   if (dateKey === addCalendarDays(today, 1)) {
//     return "Due Tomorrow";
//   }
//   return "Upcoming";
// }

// function formatDueDate(dateKey) {
//   const [year, month, day] = dateKey.split("-").map(Number);
//   return new Date(year, month - 1, day).toLocaleDateString(undefined, {
//     month: "short",
//     day: "numeric",
//     year: "numeric",
//   });
// }

// function TodoRecord({ record, today, onOpenRecord }) {
//   const dueDate = getRecordDueDate(record);
//   const label = dueLabel(dueDate, today);
//   return (
//     <article className="todo-record-card">
//       <button
//         type="button"
//         className="todo-record-open"
//         onClick={() => onOpenRecord(record.id)}
//         aria-label={`Open ${record.type} ${record.id}: ${record.title}`}
//       >
//         <span className="todo-record-heading">
//           <strong>{record.title || "Untitled record"}</strong>
//           <span className={`todo-due-badge todo-due-${label.toLowerCase().replaceAll(" ", "-")}`}>
//             {label === "Overdue" ? <AlertCircle size={14} /> : label === "Due Today" ? <Clock3 size={14} /> : <CheckCircle2 size={14} />}
//             {label}
//           </span>
//         </span>
//         <span className="todo-record-meta">
//           <span>{record.id}</span>
//           <span>{record.type}</span>
//           <span>{record.status || "—"}</span>
//           <span>{record.priority || "—"} priority</span>
//           <span>Due {formatDueDate(dueDate)}</span>
//           <span>Assigned to {record.assignedTo || "Unassigned"}</span>
//           {(record.department || record.team) && (
//             <span>{[record.department, record.team].filter(Boolean).join(" · ")}</span>
//           )}
//         </span>
//         {record.description && <span className="todo-record-description">{record.description}</span>}
//       </button>
//     </article>
//   );
// }

// export default function TodosView({ onOpenRecord }) {
//   const {
//     records = [],
//     recordsLoading,
//     recordsError,
//     reloadRecords,
//   } = useOpsTrack();
//   const defaultRange = useMemo(() => getDefaultTodoDateRange(), []);
//   const today = defaultRange.fromDate;
//   const [dateRange, setDateRange] = useState(defaultRange);
//   const [fromDate, setFromDate] = useState(defaultRange.fromDate);
//   const [toDate, setToDate] = useState(defaultRange.toDate);
//   const [customRange, setCustomRange] = useState(false);
//   const [dateError, setDateError] = useState("");
//   const [query, setQuery] = useState("");
//   const [status, setStatus] = useState("All");
//   const [priority, setPriority] = useState("All");
//   const [type, setType] = useState("All");
//   const [assignedTo, setAssignedTo] = useState("All");
//   const [department, setDepartment] = useState("All");
//   const [team, setTeam] = useState("All");
//   const [sortDirection, setSortDirection] = useState("asc");

//   const filters = useMemo(
//     () => ({
//       ...dateRange,
//       query,
//       status,
//       priority,
//       type,
//       assignedTo,
//       department,
//       team,
//       sortDirection,
//     }),
//     [dateRange, query, status, priority, type, assignedTo, department, team, sortDirection]
//   );
//   const currentMatches = useMemo(
//     () => filterAndSortTodos(records, filters),
//     [records, filters]
//   );
//   const overdueRecords = useMemo(() => {
//     if (customRange) return [];
//     return getOverdueTodos(records, filters, today);
//   }, [records, filters, customRange, today]);
//   const visibleCount = currentMatches.length + overdueRecords.length;
//   const statuses = uniqueValues(records, "status");
//   const priorities = uniqueValues(records, "priority");
//   const types = uniqueValues(records, "type");
//   const assignees = uniqueValues(records, "assignedTo");
//   const departments = uniqueValues(records, "department");
//   const teams = uniqueValues(records, "team");

//   function applyDateRange(event) {
//     event.preventDefault();
//     const rangeError = validateTodoDateRange(fromDate, toDate);
//     if (rangeError) {
//       setDateError(rangeError);
//       return;
//     }
//     setDateError("");
//     setDateRange({ fromDate, toDate });
//     setCustomRange(true);
//   }

//   function clearFilters() {
//     setFromDate(defaultRange.fromDate);
//     setToDate(defaultRange.toDate);
//     setDateRange(defaultRange);
//     setCustomRange(false);
//     setDateError("");
//     setQuery("");
//     setStatus("All");
//     setPriority("All");
//     setType("All");
//     setAssignedTo("All");
//     setDepartment("All");
//     setTeam("All");
//     setSortDirection("asc");
//   }

//   function renderRecords(items) {
//     return items.length ? (
//       <div className="todo-record-list">
//         {items.map((record) => (
//           <TodoRecord
//             key={record.backendId ?? record.id}
//             record={record}
//             today={today}
//             onOpenRecord={onOpenRecord}
//           />
//         ))}
//       </div>
//     ) : (
//       <div className="workspace-empty todo-empty">
//         <CheckCircle2 size={27} />
//         <p>No matching due records.</p>
//       </div>
//     );
//   }

//   return (
//     <section className="workspace-view todos-view">
//       <header className="workspace-header">
//         <div>
//           <span className="page-eyebrow">MY WORK</span>
//           <h2>Todos</h2>
//           <p>Due-date view of your authorized OpsTrack records.</p>
//         </div>
//         <button type="button" className="workspace-secondary" onClick={clearFilters}>
//           Clear all filters
//         </button>
//       </header>

//       <form className="todo-filter-panel" onSubmit={applyDateRange}>
//         <div className="todo-date-controls">
//           <label>
//             From Date
//             <input type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} />
//           </label>
//           <label>
//             To Date
//             <input type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} />
//           </label>
//           <button type="submit" className="workspace-primary">Apply dates</button>
//         </div>
//         {dateError && <p className="settings-error" role="alert">{dateError}</p>}

//         <div className="todo-search">
//           <Search size={17} />
//           <input
//             type="search"
//             value={query}
//             onChange={(event) => setQuery(event.target.value)}
//             placeholder="Search title, ID, description, assignee, type..."
//             aria-label="Search todos"
//           />
//         </div>

//         <div className="todo-filter-grid">
//           <label>Status<select value={status} onChange={(event) => setStatus(event.target.value)}><option value="All">All statuses</option>{statuses.map((value) => <option key={value}>{value}</option>)}</select></label>
//           <label>Priority<select value={priority} onChange={(event) => setPriority(event.target.value)}><option value="All">All priorities</option>{priorities.map((value) => <option key={value}>{value}</option>)}</select></label>
//           <label>Record Type<select value={type} onChange={(event) => setType(event.target.value)}><option value="All">All types</option>{types.map((value) => <option key={value}>{value}</option>)}</select></label>
//           <label>Assigned To<select value={assignedTo} onChange={(event) => setAssignedTo(event.target.value)}><option value="All">Anyone</option>{assignees.map((value) => <option key={value}>{value}</option>)}</select></label>
//           <label>Department<select value={department} onChange={(event) => setDepartment(event.target.value)}><option value="All">All departments</option>{departments.map((value) => <option key={value}>{value}</option>)}</select></label>
//           <label>Team<select value={team} onChange={(event) => setTeam(event.target.value)}><option value="All">All teams</option>{teams.map((value) => <option key={value}>{value}</option>)}</select></label>
//           <label>Sort by due date<select value={sortDirection} onChange={(event) => setSortDirection(event.target.value)}><option value="asc">Due Date Ascending</option><option value="desc">Due Date Descending</option></select></label>
//         </div>
//       </form>

//       <p className="todo-result-count" role="status">{visibleCount} matching record{visibleCount === 1 ? "" : "s"}</p>
//       {recordsError && (
//         <div className="settings-error todo-load-error" role="alert">
//           <span>{recordsError}</span>
//           <button type="button" onClick={reloadRecords}>Retry</button>
//         </div>
//       )}
//       {recordsLoading ? (
//         <div className="workspace-empty"><p>Loading records...</p></div>
//       ) : recordsError && !records.length ? (
//         <div className="workspace-empty"><p>Records could not be loaded. Please retry.</p></div>
//       ) : (
//         <>
//           {!customRange && (
//             <section className="todo-section">
//               <header><h3><AlertCircle size={18} /> Overdue</h3><span>{overdueRecords.length}</span></header>
//               {renderRecords(overdueRecords)}
//             </section>
//           )}
//           <section className="todo-section">
//             <header><h3>{customRange ? "Matching records" : "Today and upcoming"}</h3><span>{currentMatches.length}</span></header>
//             {renderRecords(currentMatches)}
//           </section>
//         </>
//       )}
//     </section>
//   );
// }

import { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Search,
  CalendarDays,
  ClipboardList,
  Bug,
  Wrench,
  ChevronRight,
  ChevronDown,
  UserRound,
  Building2,
  Users,
  CircleDot,
} from "lucide-react";

import { useOpsTrack } from "../context/OpsTrackContext";

import {
  filterAndSortTodos,
  addCalendarDays,
  getDefaultTodoDateRange,
  getOverdueTodos,
  getRecordDueDate,
  validateTodoDateRange,
} from "../utils/todos";
import { formatDate } from "../utils/dateFormat";
import DdMmDateInput from "./DdMmDateInput";

import "../styles/todos.css";

// ========================================
// HELPER FUNCTIONS
// ========================================

function uniqueValues(records, field) {
  return [
    ...new Set(records.map((record) => record[field]).filter(Boolean)),
  ].sort((left, right) => left.localeCompare(right));
}

function dueLabel(dateKey, today) {
  if (dateKey < today) return "Overdue";
  if (dateKey === today) return "Due Today";
  if (dateKey === addCalendarDays(today, 1)) return "Due Tomorrow";
  return "Upcoming";
}

function formatDueDate(dateKey) {
  return dateKey ? formatDate(dateKey) : "Date unavailable";
}

function getRecordIcon(type = "") {
  const normalized = type.toLowerCase();

  if (normalized.includes("issue")) return Bug;
  if (normalized.includes("patch")) return Wrench;

  return ClipboardList;
}

// ========================================
// TODO RECORD CARD
// ========================================

function TodoRecord({ record, today, onOpenRecord }) {
  const dueDate = getRecordDueDate(record);
  const label = dueLabel(dueDate, today);
  const RecordIcon = getRecordIcon(record.type);

  return (
    <article
      className={`todo-record-card todo-card-${label
        .toLowerCase()
        .replaceAll(" ", "-")}`}
    >
      <button
        type="button"
        className="todo-record-open"
        onClick={() => onOpenRecord(record.id)}
        aria-label={`Open ${record.type} ${record.id}: ${record.title}`}
      >
        <span className="todo-record-icon">
          <RecordIcon size={20} />
        </span>

        <span className="todo-record-content">
          <span className="todo-record-heading">
            <strong>{record.title || "Untitled record"}</strong>

            <span
              className={`todo-due-badge todo-due-${label
                .toLowerCase()
                .replaceAll(" ", "-")}`}
            >
              {label === "Overdue" ? (
                <AlertCircle size={14} />
              ) : label === "Due Today" ? (
                <Clock3 size={14} />
              ) : (
                <CheckCircle2 size={14} />
              )}

              {label}
            </span>
          </span>

          <span className="todo-record-meta">
            <span className="todo-meta-id">{record.id}</span>

            <span>{record.type || "Record"}</span>

            <span className="todo-meta-status">
              <CircleDot size={12} />
              {record.status || "Unknown"}
            </span>

            <span
              className={`todo-meta-priority todo-priority-${(
                record.priority || "normal"
              ).toLowerCase()}`}
            >
              {record.priority || "Normal"} priority
            </span>

            <span className="todo-meta-date">
              <CalendarDays size={13} />
              Due {formatDueDate(dueDate)}
            </span>

            <span className="todo-meta-assignee">
              <UserRound size={13} />
              {record.assignedTo || "Unassigned"}
            </span>

            {record.department && (
              <span className="todo-meta-department">
                <Building2 size={13} />
                {record.department}
              </span>
            )}

            {record.team && (
              <span className="todo-meta-team">
                <Users size={13} />
                {record.team}
              </span>
            )}
          </span>

          {record.description && (
            <span className="todo-record-description">
              {record.description}
            </span>
          )}
        </span>

        <span className="todo-record-chevron">
          <ChevronRight size={18} />
        </span>
      </button>
    </article>
  );
}

// ========================================
// FILTER SELECT
// ========================================

function FilterSelect({
  label,
  value,
  onChange,
  values,
  defaultLabel,
}) {
  return (
    <label>
      {label}

      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="All">{defaultLabel}</option>

        {values.map((item) => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </select>
    </label>
  );
}

// ========================================
// COLLAPSIBLE TODO SECTION
// ========================================

function TodoCollapsibleSection({
  title,
  icon: Icon,
  records,
  sectionClass = "",
  defaultOpen = true,
  children,
}) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <section className={`todo-section ${sectionClass}`}>
      <button
        type="button"
        className="todo-section-toggle"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((previous) => !previous)}
      >
        <span className="todo-section-title">
          <Icon size={18} />
          {title}
        </span>

        <span className="todo-section-actions">
          <span className="todo-section-count">
            {records.length}
          </span>

          {isOpen ? (
            <ChevronDown size={18} />
          ) : (
            <ChevronRight size={18} />
          )}
        </span>
      </button>

      {isOpen && (
        <div className="todo-section-content">
          {children}
        </div>
      )}
    </section>
  );
}

// ========================================
// MAIN TODOS VIEW
// ========================================

export default function TodosView({ onOpenRecord }) {
  const {
    records = [],
    recordsLoading,
    recordsError,
    reloadRecords,
  } = useOpsTrack();

  const defaultRange = useMemo(
    () => getDefaultTodoDateRange(),
    []
  );

  const today = defaultRange.fromDate;

  // Date states
  const [dateRange, setDateRange] = useState(defaultRange);
  const [fromDate, setFromDate] = useState(defaultRange.fromDate);
  const [toDate, setToDate] = useState(defaultRange.toDate);
  const [customRange, setCustomRange] = useState(false);
  const [dateError, setDateError] = useState("");

  // Filter states
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All");
  const [priority, setPriority] = useState("All");
  const [type, setType] = useState("All");
  const [assignedTo, setAssignedTo] = useState("All");
  const [department, setDepartment] = useState("All");
  const [team, setTeam] = useState("All");
  const [sortDirection, setSortDirection] = useState("asc");

  // ========================================
  // FILTER CONFIGURATION
  // ========================================

  const filters = useMemo(
    () => ({
      ...dateRange,
      query,
      status,
      priority,
      type,
      assignedTo,
      department,
      team,
      sortDirection,
    }),
    [
      dateRange,
      query,
      status,
      priority,
      type,
      assignedTo,
      department,
      team,
      sortDirection,
    ]
  );

  // ========================================
  // FILTERED RECORDS
  // ========================================

  const currentMatches = useMemo(
    () => filterAndSortTodos(records, filters),
    [records, filters]
  );

  // ========================================
  // TODAY RECORDS
  // ========================================

  const todayRecords = useMemo(
    () =>
      currentMatches.filter(
        (record) => getRecordDueDate(record) === today
      ),
    [currentMatches, today]
  );

  // ========================================
  // UPCOMING RECORDS
  // ========================================

  const upcomingRecords = useMemo(
    () =>
      currentMatches.filter(
        (record) => getRecordDueDate(record) > today
      ),
    [currentMatches, today]
  );

  // ========================================
  // OVERDUE RECORDS
  // ========================================

  const overdueRecords = useMemo(() => {
    if (customRange) return [];

    return getOverdueTodos(records, filters, today);
  }, [records, filters, customRange, today]);

  // ========================================
  // RESULT COUNT
  // ========================================

  const visibleCount =
    todayRecords.length +
    upcomingRecords.length +
    overdueRecords.length;

  // ========================================
  // FILTER OPTIONS
  // ========================================

  const statuses = uniqueValues(records, "status");
  const priorities = uniqueValues(records, "priority");
  const types = uniqueValues(records, "type");
  const assignees = uniqueValues(records, "assignedTo");
  const departments = uniqueValues(records, "department");
  const teams = uniqueValues(records, "team");

  // ========================================
  // APPLY DATE RANGE
  // ========================================

  function applyDateRange(event) {
    event.preventDefault();

    const rangeError = validateTodoDateRange(
      fromDate,
      toDate
    );

    if (rangeError) {
      setDateError(rangeError);
      return;
    }

    setDateError("");
    setDateRange({ fromDate, toDate });
    setCustomRange(true);
  }

  // ========================================
  // CLEAR ALL FILTERS
  // ========================================

  function clearFilters() {
    setFromDate(defaultRange.fromDate);
    setToDate(defaultRange.toDate);

    setDateRange(defaultRange);
    setCustomRange(false);
    setDateError("");

    setQuery("");
    setStatus("All");
    setPriority("All");
    setType("All");
    setAssignedTo("All");
    setDepartment("All");
    setTeam("All");
    setSortDirection("asc");
  }

  // ========================================
  // RENDER RECORD CARDS
  // ========================================

  function renderRecords(items) {
    return items.length ? (
      <div className="todo-record-list">
        {items.map((record) => (
          <TodoRecord
            key={record.backendId ?? record.id}
            record={record}
            today={today}
            onOpenRecord={onOpenRecord}
          />
        ))}
      </div>
    ) : (
      <div className="workspace-empty todo-empty">
        <CheckCircle2 size={27} />
        <p>No matching due records.</p>
      </div>
    );
  }

  // ========================================
  // MAIN UI
  // ========================================

  return (
    <section className="workspace-view todos-view">

      {/* PAGE HEADER */}

      <header className="workspace-header todo-page-header">
        <div>
          <span className="page-eyebrow">MY WORK</span>

          <h2>Todos</h2>

          <p>
            Due-date view of your authorized OpsTrack records.
          </p>
        </div>

        <button
          type="button"
          className="workspace-secondary todo-clear-button"
          onClick={clearFilters}
        >
          Clear all filters
        </button>
      </header>

      {/* FILTER PANEL */}

      <form
        className="todo-filter-panel"
        onSubmit={applyDateRange}
      >
        {/* DATE FILTER */}

        <div className="todo-date-controls">
          <label>
            From Date

            <DdMmDateInput
              value={fromDate}
              onChange={(event) => setFromDate(event.target.value)}
            />
          </label>

          <label>
            To Date

            <DdMmDateInput
              value={toDate}
              onChange={(event) => setToDate(event.target.value)}
            />
          </label>

          <button
            type="submit"
            className="workspace-primary todo-apply-button"
          >
            <CalendarDays size={16} />
            Apply dates
          </button>
        </div>

        {dateError && (
          <p className="settings-error" role="alert">
            {dateError}
          </p>
        )}

        {/* SEARCH */}

        <div className="todo-search">
          <Search size={18} />

          <input
            type="search"
            value={query}
            onChange={(event) =>
              setQuery(event.target.value)
            }
            placeholder="Search title, ID, description, assignee, type..."
            aria-label="Search todos"
          />
        </div>

        {/* ADVANCED FILTERS */}

        <div className="todo-filter-grid">

          <FilterSelect
            label="Status"
            value={status}
            onChange={setStatus}
            values={statuses}
            defaultLabel="All statuses"
          />

          <FilterSelect
            label="Priority"
            value={priority}
            onChange={setPriority}
            values={priorities}
            defaultLabel="All priorities"
          />

          <FilterSelect
            label="Record Type"
            value={type}
            onChange={setType}
            values={types}
            defaultLabel="All types"
          />

          <FilterSelect
            label="Assigned To"
            value={assignedTo}
            onChange={setAssignedTo}
            values={assignees}
            defaultLabel="Anyone"
          />

          <FilterSelect
            label="Department"
            value={department}
            onChange={setDepartment}
            values={departments}
            defaultLabel="All departments"
          />

          <FilterSelect
            label="Team"
            value={team}
            onChange={setTeam}
            values={teams}
            defaultLabel="All teams"
          />

          <label>
            Sort by due date

            <select
              value={sortDirection}
              onChange={(event) =>
                setSortDirection(event.target.value)
              }
            >
              <option value="asc">
                Due Date Ascending
              </option>

              <option value="desc">
                Due Date Descending
              </option>
            </select>
          </label>

        </div>
      </form>

      {/* RESULT COUNT */}

      <div className="todo-results-header">
        <p className="todo-result-count" role="status">
          {visibleCount} matching record
          {visibleCount === 1 ? "" : "s"}
        </p>
      </div>

      {/* BACKEND ERROR */}

      {recordsError && (
        <div
          className="settings-error todo-load-error"
          role="alert"
        >
          <span>{recordsError}</span>

          <button
            type="button"
            onClick={reloadRecords}
          >
            Retry
          </button>
        </div>
      )}

      {/* RECORD SECTIONS */}

      {recordsLoading ? (
        <div className="workspace-empty">
          <p>Loading records...</p>
        </div>
      ) : recordsError && !records.length ? (
        <div className="workspace-empty">
          <p>
            Records could not be loaded. Please retry.
          </p>
        </div>
      ) : (
        <div className="todo-sections-container">

          {/* 1. TODAY */}

          <TodoCollapsibleSection
            title="Today"
            icon={Clock3}
            records={todayRecords}
            sectionClass="todo-today-section"
          >
            {renderRecords(todayRecords)}
          </TodoCollapsibleSection>

          {/* 2. UPCOMING */}

          <TodoCollapsibleSection
            title="Upcoming"
            icon={CalendarDays}
            records={upcomingRecords}
            sectionClass="todo-upcoming-section"
          >
            {renderRecords(upcomingRecords)}
          </TodoCollapsibleSection>

          {/* 3. OVERDUE */}

          {!customRange && (
            <TodoCollapsibleSection
              title="Overdue"
              icon={AlertCircle}
              records={overdueRecords}
              sectionClass="todo-overdue-section"
            >
              {renderRecords(overdueRecords)}
            </TodoCollapsibleSection>
          )}

          {/* CUSTOM DATE RANGE */}

          {customRange && (
            <p className="todo-custom-range-note">
              Showing records between {formatDueDate(dateRange.fromDate)}
              {" and "}
              {formatDueDate(dateRange.toDate)}.
            </p>
          )}

        </div>
      )}

      {/* FOOTER TIP */}

      <div className="todo-footer-tip">
        <CalendarDays size={19} />

        <span>
          Stay on top of your work! View and manage all your
          todos with filters and sorting options.
        </span>
      </div>

    </section>
  );
}
