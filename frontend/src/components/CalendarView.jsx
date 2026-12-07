
import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  X,
  Mail,
  MessageSquarePlus,
  ExternalLink,
} from "lucide-react";
import { useOpsTrack } from "../context/OpsTrackContext";
import {
  DEPARTMENTS,
  RECORD_STATUS_FILTERS,
  RECORD_STATUS_OPTIONS,
} from "../constants/recordOptions";
import { getBrowserTimeZone } from "../utils/timeZone";

const views = ["Month", "Week", "Day", "Agenda"];
const types = ["Issue", "Task"];

const priorities = ["Critical", "High", "Medium", "Low"];
const reminderOffsets = ["5", "10", "15", "30", "60"];
const browserTimeZone = getBrowserTimeZone();

function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function normalizeDate(value) {
  if (!value) return "";
  return String(value).slice(0, 10);
}

function getRecordDateRange(record) {
  const dueDate = normalizeDate(
    record.extendedDueDate || record.extended_due_date || record.dueDate || record.due_date || record.date
  );

  const startDate =
    normalizeDate(record.startDate || record.start_date) || dueDate;

  return {
    start: startDate,
    end: dueDate || startDate,
  };
}

function CalendarView({ onOpenRecord }) {
  const {
    records,
    addRecord,
    getNextRecordId,
    addRecordUpdate,
    addEmail,
  } = useOpsTrack();

  const [currentDate, setCurrentDate] = useState(new Date());
  const [view, setView] = useState("Month");

  const [typeFilter, setTypeFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [updateOpen, setUpdateOpen] = useState(false);
  const [updateNote, setUpdateNote] = useState("");

  const [formData, setFormData] = useState({
    title: "",
    type: "Task",
    department: "",
    status: "Open",
    priority: "Medium",
    startDate: dateKey(new Date()),
    dueDate: dateKey(new Date()),
    dueTime: "",
    reminderMode: "disabled",
    reminderAt: "",
    reminderOffsetChoice: "",
    customReminderOffsetMinutes: "",
    scheduledTimezone: browserTimeZone,
    assignedTo: "",
    description: "",
  });

  // Exclude old Ticket records from the calendar.
  const activeRecords = records.filter((record) =>
    types.includes(record.type)
  );

  const filteredRecords = activeRecords.filter((record) => {
    return (
      (typeFilter === "All" || record.type === typeFilter) &&
      (statusFilter === "All" || record.status === statusFilter) &&
      (priorityFilter === "All" || record.priority === priorityFilter)
    );
  });

  function changeDate(amount) {
    const next = new Date(currentDate);

    if (view === "Month") {
      next.setDate(1);
      next.setMonth(next.getMonth() + amount);
    } else if (view === "Week") {
      next.setDate(next.getDate() + amount * 7);
    } else {
      next.setDate(next.getDate() + amount);
    }

    setCurrentDate(next);
  }

  function goToday() {
    setCurrentDate(new Date());
  }

  function getTitle() {
    if (view === "Month") {
      return currentDate.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      });
    }

    if (view === "Week") {
      const start = new Date(currentDate);
      start.setDate(start.getDate() - start.getDay());

      const end = new Date(start);
      end.setDate(end.getDate() + 6);

      const sameMonth = start.getMonth() === end.getMonth();

      if (sameMonth) {
        return `${start.toLocaleDateString("en-US", {
          month: "long",
        })} ${start.getDate()} - ${end.getDate()}, ${end.getFullYear()}`;
      }

      return `${start.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      })} - ${end.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })}`;
    }

    return currentDate.toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  }

  function getMonthDays() {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells = [];

    for (let i = 0; i < startOffset; i++) {
      cells.push(null);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      cells.push(new Date(year, month, day));
    }

    while (cells.length % 7 !== 0) {
      cells.push(null);
    }

    return cells;
  }

  function getWeekDays() {
    const start = new Date(currentDate);
    start.setDate(start.getDate() - start.getDay());

    return Array.from({ length: 7 }, (_, i) => {
      const day = new Date(start);
      day.setDate(start.getDate() + i);
      return day;
    });
  }

  // Records appear ONLY on Start Date or Due Date.
  function getDayRecords(date) {
    const currentDay = dateKey(date);

    return filteredRecords.filter((record) => {
      const { start, end } = getRecordDateRange(record);

      return currentDay === start || currentDay === end;
    });
  }

  function getWeekendClass(date) {
    if (date.getDay() === 6) return "weekend-saturday";
    if (date.getDay() === 0) return "weekend-sunday";
    return "";
  }

  // Upcoming 7 days including today.
  function getUpcomingDays() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() + index);

      const currentDay = dateKey(date);

      const dayRecords = filteredRecords.flatMap((record) => {
        const { start, end } = getRecordDateRange(record);
        const milestones = [];

        if (start === currentDay && end === currentDay) {
          milestones.push({
            record,
            label: "START / DUE",
            type: "single",
          });
        } else {
          if (start === currentDay) {
            milestones.push({
              record,
              label: "START",
              type: "start",
            });
          }

          if (end === currentDay) {
            milestones.push({
              record,
              label: "DUE",
              type: "due",
            });
          }
        }

        return milestones;
      });

      return { date, dayRecords };
    });
  }

  function renderUpcomingDays() {
    const upcomingDays = getUpcomingDays();

    const totalMilestones = upcomingDays.reduce(
      (total, day) => total + day.dayRecords.length,
      0
    );

    return (
      <aside className="upcoming-panel">
        <div className="upcoming-panel-header">
          <div>
            <h3>Upcoming 7 Days</h3>
            <p>Start dates and due dates</p>
          </div>

          <span className="upcoming-count">{totalMilestones}</span>
        </div>

        <div className="upcoming-days-list">
          {upcomingDays.map(({ date, dayRecords }) => {
            const isToday = dateKey(date) === dateKey(new Date());

            return (
              <div className="upcoming-day" key={dateKey(date)}>
                <div className="upcoming-day-heading">
                  <div>
                    <strong>
                      {date.toLocaleDateString("en-US", {
                        weekday: "short",
                      })}
                    </strong>

                    <span>
                      {date.toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  </div>

                  {isToday && (
                    <span className="upcoming-today">Today</span>
                  )}
                </div>

                {dayRecords.length ? (
                  dayRecords.map(({ record, label, type }, index) => (
                    <button
                      type="button"
                      className={`upcoming-record upcoming-${type}`}
                      key={`${record.id}-${label}-${index}`}
                      onClick={() => setSelectedRecord(record)}
                    >
                      <span className="upcoming-record-label">
                        {label}
                      </span>

                      <strong>{record.title}</strong>

                      <small>
                        {record.id} · {record.type}
                      </small>
                    </button>
                  ))
                ) : (
                  <p className="upcoming-no-records">No records</p>
                )}
              </div>
            );
          })}
        </div>
      </aside>
    );
  }

  function openCreate(date) {
    const selected = date ? dateKey(date) : dateKey(currentDate);

    setFormData({
      title: "",
      type: "Task",
      status: "Open",
      priority: "Medium",
      startDate: selected,
      dueDate: selected,
      dueTime: "",
      reminderMode: "disabled",
      reminderAt: "",
      reminderOffsetChoice: "",
      customReminderOffsetMinutes: "",
      scheduledTimezone: browserTimeZone,
      assignedTo: "",
      description: "",
    });

    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
  }

  function handleFormChange(e) {
    const { name, value } = e.target;

    setFormData((prev) => {
      const next = { ...prev, [name]: value };
      if (name === "type" && value !== "Issue") {
        next.department = "";
      }
      if (name === "reminderMode") {
        next.reminderAt = value === "custom" ? prev.reminderAt : "";
        next.reminderOffsetChoice =
          value === "offset" ? prev.reminderOffsetChoice : "";
        next.customReminderOffsetMinutes =
          value === "offset" && prev.reminderOffsetChoice === "custom"
            ? prev.customReminderOffsetMinutes
            : "";
      }
      if (name === "reminderOffsetChoice" && value !== "custom") {
        next.customReminderOffsetMinutes = "";
      }
      return next;
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();

    if (
      !formData.title.trim() ||
      !formData.startDate ||
      !formData.dueDate ||
      (formData.reminderMode !== "disabled" && !formData.dueTime) ||
      (formData.reminderMode === "offset" &&
        (!formData.reminderOffsetChoice ||
          (formData.reminderOffsetChoice === "custom" &&
            !formData.customReminderOffsetMinutes))) ||
      (formData.reminderMode === "custom" && !formData.reminderAt) ||
      (formData.type === "Issue" && !formData.department) ||
      formData.dueDate < formData.startDate
    ) {
      return;
    }

    const newRecord = {
      ...formData,
      department: formData.type === "Issue" ? formData.department : null,
      id: getNextRecordId(formData.type),
      title: formData.title.trim(),
      date: formData.dueDate,
      startDate: formData.startDate,
      dueDate: formData.dueDate,
    };

    const now = new Date().toISOString();

    try {
      await addRecord({
        ...newRecord,
        nextAction: "Complete the scheduled follow-up.",
        createdAt: now,
        updatedAt: now,
        updates: [
          {
            id: `UPD-${Date.now()}`,
            createdAt: now,
            author: "Workspace User",
            note: "Record registered and follow-up scheduled.",
            status: newRecord.status,
          },
        ],
      });

      setCurrentDate(new Date(`${formData.startDate}T00:00:00`));
      setModalOpen(false);
    } catch (error) {
      window.alert(error.message || "Record could not be saved.");
    }
  }

  function recordColor(type) {
    switch (type) {
      case "Issue":
        return "issue-event";
      default:
        return "task-event";
    }
  }

  function renderEvent(record, calendarDate = null) {
    const { start, end } = getRecordDateRange(record);

    let dateClass = "";
    let dateLabel = "";

    if (calendarDate) {
      const currentDay = dateKey(calendarDate);

      if (start === end && currentDay === start) {
        dateClass = "range-single";
        dateLabel = "START & DUE";
      } else if (currentDay === start) {
        dateClass = "range-start";
        dateLabel = "START";
      } else if (currentDay === end) {
        dateClass = "range-end";
        dateLabel = "DUE";
      }
    }

    return (
      <div
        key={`${record.id}-${calendarDate ? dateKey(calendarDate) : "agenda"}`}
        className={`calendar-event ${recordColor(record.type)} ${dateClass}`}
        title={`${record.id} | ${record.title} | ${record.status} | ${record.priority}`}
        onClick={(event) => {
          event.stopPropagation();
          setSelectedRecord(record);
        }}
      >
        <strong>
          {record.id} · {record.title}
        </strong>

        {dateLabel && (
          <span className="calendar-event-date-label">{dateLabel}</span>
        )}
      </div>
    );
  }

  function renderMonth() {
    const cells = getMonthDays();

    return (
      <div className="month-calendar">
        <div className="calendar-weekdays">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
            (day, index) => (
              <div
                key={day}
                className={
                  index === 0
                    ? "weekend-sunday"
                    : index === 6
                    ? "weekend-saturday"
                    : ""
                }
              >
                {day}
              </div>
            )
          )}
        </div>

        <div className="month-grid">
          {cells.map((date, index) => {
            if (!date) {
              return (
                <div
                  className="month-cell empty-cell"
                  key={`empty-${index}`}
                />
              );
            }

            const dayRecords = getDayRecords(date);
            const isToday = dateKey(date) === dateKey(new Date());

            return (
              <div
                className={`month-cell ${getWeekendClass(date)} ${
                  isToday ? "today-cell" : ""
                }`}
                key={dateKey(date)}
                onClick={() => openCreate(date)}
              >
                <div className="cell-date">
                  <span className={isToday ? "today-number" : ""}>
                    {date.getDate()}
                  </span>

                  <button
                    type="button"
                    className="calendar-cell-add"
                    title="Add record"
                    onClick={(e) => {
                      e.stopPropagation();
                      openCreate(date);
                    }}
                  >
                    <Plus size={14} />
                  </button>
                </div>

                <div className="cell-events">
                  {dayRecords.slice(0, 3).map((record) =>
                    renderEvent(record, date)
                  )}

                  {dayRecords.length > 3 && (
                    <div className="more-events">
                      +{dayRecords.length - 3} more
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  function renderWeek() {
    const days = getWeekDays();

    return (
      <div className="week-calendar">
        {days.map((day) => {
          const dayRecords = getDayRecords(day);
          const isToday = dateKey(day) === dateKey(new Date());

          return (
            <div
              key={dateKey(day)}
              className={`week-column ${getWeekendClass(day)} ${
                isToday ? "today-cell" : ""
              }`}
              onClick={() => openCreate(day)}
            >
              <div className="week-column-heading">
                <span>
                  {day.toLocaleDateString("en-US", {
                    weekday: "short",
                  })}
                </span>

                <strong>{day.getDate()}</strong>
              </div>

              <div className="week-events">
                {dayRecords.map((record) => renderEvent(record, day))}
              </div>

              <button
                type="button"
                className="week-add-button"
                onClick={(e) => {
                  e.stopPropagation();
                  openCreate(day);
                }}
              >
                <Plus size={14} /> Add
              </button>
            </div>
          );
        })}
      </div>
    );
  }

  function renderDay() {
    const dayRecords = getDayRecords(currentDate);

    return (
      <div className={`day-calendar ${getWeekendClass(currentDate)}`}>
        <div className="day-heading">
          {currentDate.toLocaleDateString("en-US", {
            weekday: "long",
            month: "long",
            day: "numeric",
            year: "numeric",
          })}
        </div>

        {dayRecords.length ? (
          dayRecords.map((record) => renderEvent(record, currentDate))
        ) : (
          <div className="calendar-empty">
            <p>No records scheduled for this day.</p>

            <button
              className="calendar-create-button"
              onClick={() => openCreate(currentDate)}
            >
              <Plus size={16} /> Add Record
            </button>
          </div>
        )}
      </div>
    );
  }

  function renderAgenda() {
    const sorted = [...filteredRecords].sort((a, b) => {
      const aRange = getRecordDateRange(a);
      const bRange = getRecordDateRange(b);

      return (aRange.start || "").localeCompare(bRange.start || "");
    });

    return (
      <div className="agenda-calendar">
        {sorted.length ? (
          sorted.map((record) => {
            const { start, end } = getRecordDateRange(record);

            return (
              <div className="agenda-item" key={record.id}>
                <div className="agenda-date">
                  {start
                    ? new Date(`${start}T00:00:00`).toLocaleDateString(
                        "en-US",
                        {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        }
                      )
                    : "Not scheduled"}

                  {end && end !== start && (
                    <>
                      {" – "}
                      {new Date(`${end}T00:00:00`).toLocaleDateString(
                        "en-US",
                        {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        }
                      )}
                    </>
                  )}
                </div>

                <div className="agenda-record">
                  {renderEvent(record)}

                  <div className="agenda-meta">
                    {record.type} · {record.status} · {record.priority}
                  </div>

                  {record.description && (
                    <p className="agenda-description">
                      {record.description}
                    </p>
                  )}
                </div>
              </div>
            );
          })
        ) : (
          <div className="calendar-empty">
            No records match the current filters.
          </div>
        )}
      </div>
    );
  }

  return (
    <section className="calendar-module">
      <div className="calendar-toolbar">
        <div className="calendar-date-navigation">
          <button
            type="button"
            onClick={() => changeDate(-1)}
            title="Previous"
          >
            <ChevronLeft size={18} />
          </button>

          <button
            type="button"
            onClick={() => changeDate(1)}
            title="Next"
          >
            <ChevronRight size={18} />
          </button>

          <button className="today-button" onClick={goToday}>
            Today
          </button>

          <h2>{getTitle()}</h2>
        </div>

        <button
          className="calendar-create-button"
          onClick={() => openCreate(currentDate)}
        >
          <Plus size={17} />
          New Record
        </button>
      </div>

      <div className="calendar-controls">
        <div className="calendar-view-switch">
          {views.map((item) => (
            <button
              key={item}
              className={view === item ? "selected-view" : ""}
              onClick={() => setView(item)}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="calendar-filters">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="All">All Types</option>

            {types.map((type) => (
              <option value={type} key={type}>
                {type}s
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="All">All Statuses</option>

            {RECORD_STATUS_FILTERS.map((status) => (
              <option value={status} key={status}>
                {status}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
          >
            <option value="All">All Priorities</option>

            {priorities.map((priority) => (
              <option value={priority} key={priority}>
                {priority}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="calendar-content-layout">
        <div className="calendar-surface">
          {view === "Month" && renderMonth()}
          {view === "Week" && renderWeek()}
          {view === "Day" && renderDay()}
          {view === "Agenda" && renderAgenda()}
        </div>

        {renderUpcomingDays()}
      </div>

      <div className="calendar-legend">
        <span><i className="legend-issue" /> Issues</span>
        <span><i className="legend-task" /> Tasks</span>
      </div>

      {modalOpen && (
        <div
          className="calendar-modal-overlay"
          onClick={closeModal}
        >
          <div
            className="calendar-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="calendar-modal-header">
              <h3>Create Record</h3>

              <button
                type="button"
                className="calendar-modal-close"
                onClick={closeModal}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="calendar-form-group">
                <label>Title *</label>

                <input
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleFormChange}
                  placeholder="Enter record title"
                  required
                />
              </div>

              <div className="calendar-form-row">
                <div className="calendar-form-group">
                  <label>Record Type</label>

                  <select
                    name="type"
                    value={formData.type}
                    onChange={handleFormChange}
                  >
                    {types.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="calendar-form-group">
                  <label>Status</label>

                  <select
                    name="status"
                    value={formData.status}
                    onChange={handleFormChange}
                  >
                    {RECORD_STATUS_OPTIONS.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {formData.type === "Issue" && (
                <div className="calendar-form-group">
                  <label>Department *</label>
                  <select
                    name="department"
                    value={formData.department}
                    onChange={handleFormChange}
                    required
                  >
                    <option value="">Select Department</option>
                    {DEPARTMENTS.map((department) => (
                      <option key={department} value={department}>
                        {department}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="calendar-form-row">
                <div className="calendar-form-group">
                  <label>Priority</label>

                  <select
                    name="priority"
                    value={formData.priority}
                    onChange={handleFormChange}
                  >
                    {priorities.map((priority) => (
                      <option key={priority} value={priority}>
                        {priority}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="calendar-form-row">
                <div className="calendar-form-group">
                  <label>Start Date *</label>

                  <input
                    type="date"
                    name="startDate"
                    value={formData.startDate}
                    max={formData.dueDate}
                    onChange={handleFormChange}
                    required
                  />
                </div>

                <div className="calendar-form-group">
                  <label>Due Date *</label>

                  <input
                    type="date"
                    name="dueDate"
                    value={formData.dueDate}
                    min={formData.startDate}
                    onChange={handleFormChange}
                    required
                  />
                </div>
              </div>

              <div className="calendar-form-row">
                <div className="calendar-form-group">
                  <label>Scheduled Time</label>
                  <input
                    type="time"
                    name="dueTime"
                    required={formData.reminderMode !== "disabled"}
                    value={formData.dueTime}
                    onChange={handleFormChange}
                  />
                  <small>Time zone: {formData.scheduledTimezone}</small>
                </div>
                <div className="calendar-form-group">
                  <label>Reminder</label>
                  <select
                    name="reminderMode"
                    value={formData.reminderMode}
                    onChange={handleFormChange}
                  >
                    <option value="disabled">Disabled</option>
                    <option value="offset">Before scheduled time</option>
                    <option value="custom">Custom reminder date/time</option>
                  </select>
                </div>
                {formData.reminderMode === "offset" && (
                  <div className="calendar-form-group">
                    <label>Reminder offset</label>
                    <select
                      name="reminderOffsetChoice"
                      required
                      value={formData.reminderOffsetChoice}
                      onChange={handleFormChange}
                    >
                      <option value="">Choose offset</option>
                      {reminderOffsets.map((minutes) => (
                        <option key={minutes} value={minutes}>
                          {minutes} minutes before
                        </option>
                      ))}
                      <option value="custom">Custom interval</option>
                    </select>
                    {formData.reminderOffsetChoice === "custom" && (
                      <input
                        type="number"
                        name="customReminderOffsetMinutes"
                        aria-label="Custom reminder minutes"
                        min="1"
                        max="525600"
                        required
                        value={formData.customReminderOffsetMinutes}
                        onChange={handleFormChange}
                        placeholder="Minutes before"
                      />
                    )}
                  </div>
                )}
                {formData.reminderMode === "custom" && (
                  <div className="calendar-form-group">
                    <label>Custom reminder date and time</label>
                    <input
                      type="datetime-local"
                      name="reminderAt"
                      required
                      value={formData.reminderAt}
                      onChange={handleFormChange}
                    />
                  </div>
                )}
              </div>

              <div className="calendar-form-group">
                <label>Assigned To</label>
                <input
                  type="text"
                  name="assignedTo"
                  value={formData.assignedTo}
                  onChange={handleFormChange}
                  placeholder="Assignee name or registered email"
                />
              </div>

              <div className="calendar-form-group">
                <label>Description</label>

                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleFormChange}
                  placeholder="Additional details..."
                  rows={3}
                />
              </div>

              <div className="calendar-modal-actions">
                <button
                  type="button"
                  className="calendar-cancel-button"
                  onClick={closeModal}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="calendar-create-button"
                >
                  Create Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedRecord && (
        <div
          className="quick-drawer-layer"
          onClick={() => setSelectedRecord(null)}
        >
          <aside
            className="quick-drawer"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="quick-drawer-header">
              <div>
                <span className="drawer-id">
                  {selectedRecord.id}
                </span>

                <span
                  className={`drawer-type ${recordColor(selectedRecord.type)}`}
                >
                  {selectedRecord.type}
                </span>
              </div>

              <button onClick={() => setSelectedRecord(null)}>
                <X size={18} />
              </button>
            </header>

            <div className="quick-drawer-body">
              <div>
                <div className="drawer-badges">
                  <span>{selectedRecord.status}</span>
                  <span>{selectedRecord.priority} priority</span>
                </div>

                <h2>{selectedRecord.title}</h2>
              </div>

              <div className="drawer-info">
                <p>
                  <span>Start Date</span>

                  <strong>
                    {selectedRecord.startDate ||
                      selectedRecord.start_date ||
                      selectedRecord.dueDate ||
                      selectedRecord.due_date ||
                      selectedRecord.date ||
                      "Not set"}
                  </strong>
                </p>

                <p>
                  <span>Due Date</span>

                  <strong>
                    {selectedRecord.dueDate ||
                      selectedRecord.due_date ||
                      selectedRecord.date ||
                      "Not scheduled"}
                  </strong>
                </p>

                <p>
                  <span>Assigned person</span>
                  <strong>{selectedRecord.assignedTo || "Unassigned"}</strong>
                </p>

                <p>
                  <span>Team</span>
                  <strong>{selectedRecord.team || "Not set"}</strong>
                </p>

                <p>
                  <span>Contact</span>
                  <strong>{selectedRecord.contactPerson || "Not set"}</strong>
                </p>

                {selectedRecord.contactEmail && (
                  <p>
                    <span>Contact email</span>

                    <a href={`mailto:${selectedRecord.contactEmail}`}>
                      {selectedRecord.contactEmail}
                    </a>
                  </p>
                )}
              </div>

              <section>
                <label>Next planned action</label>

                <div className="drawer-action-text">
                  {selectedRecord.nextAction ||
                    "No next action has been added."}
                </div>
              </section>

              <section>
                <label>Latest update</label>

                <div className="drawer-latest-update">
                  {selectedRecord.updates?.[0]?.note ||
                    selectedRecord.description ||
                    "No updates recorded yet."}
                </div>
              </section>
            </div>

            <footer className="quick-drawer-footer">
              <div>
                <button
                  onClick={() => {
                    addEmail({
                      id: `EMAIL-${Date.now()}`,
                      subject: `Follow-up: [${selectedRecord.id}] ${selectedRecord.title}`,
                      recipient: selectedRecord.contactEmail || "",
                      recordId: selectedRecord.id,
                      direction: "Outgoing",
                      status: "Draft",
                      emailDate: dateKey(new Date()),
                      notes: "Draft created from calendar detail.",
                    });
                  }}
                >
                  <Mail size={15} /> Send Email
                </button>

                <button
                  onClick={() => {
                    setUpdateNote("");
                    setUpdateOpen(true);
                  }}
                >
                  <MessageSquarePlus size={15} /> Add Update
                </button>
              </div>

              <button
                className="drawer-open-full"
                onClick={() => onOpenRecord?.(selectedRecord.id)}
              >
                Open Full Record <ExternalLink size={15} />
              </button>
            </footer>
          </aside>
        </div>
      )}

      {updateOpen && selectedRecord && (
        <div
          className="calendar-modal-overlay"
          onClick={() => setUpdateOpen(false)}
        >
          <div
            className="calendar-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="calendar-modal-header">
              <h3>Add Update · {selectedRecord.id}</h3>

              <button
                className="calendar-modal-close"
                onClick={() => setUpdateOpen(false)}
              >
                <X size={20} />
              </button>
            </div>

            <form
              onSubmit={(event) => {
                event.preventDefault();

                addRecordUpdate(selectedRecord.id, {
                  note: updateNote,
                  author: "Workspace User",
                  status: selectedRecord.status,
                });

                setSelectedRecord({
                  ...selectedRecord,
                  updates: [
                    {
                      id: `UPD-${Date.now()}`,
                      createdAt: new Date().toISOString(),
                      author: "Workspace User",
                      note: updateNote,
                    },
                    ...(selectedRecord.updates || []),
                  ],
                });

                setUpdateOpen(false);
              }}
            >
              <div className="calendar-form-group">
                <label>Progress update</label>

                <textarea
                  value={updateNote}
                  onChange={(event) => setUpdateNote(event.target.value)}
                  required
                  rows={4}
                  placeholder="Describe what changed and the next follow-up."
                />
              </div>

              <div className="calendar-modal-actions">
                <button
                  type="button"
                  className="calendar-cancel-button"
                  onClick={() => setUpdateOpen(false)}
                >
                  Cancel
                </button>

                <button className="calendar-create-button">
                  Save Update
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

export default CalendarView;
