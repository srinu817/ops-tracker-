
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Eye,
  X,
  ArrowUpDown,
} from "lucide-react";
import { useOpsTrack } from "../context/OpsTrackContext";
import {
  DEPARTMENTS,
  RECORD_STATUS_FILTERS,
  RECORD_STATUS_OPTIONS,
  RECORD_SUBTYPES,
} from "../constants/recordOptions";
import "../styles/records.css";
import RecordWorkspace from "./RecordWorkspace";
import {
  formatDateTimeForTimeZone,
  getBrowserTimeZone,
} from "../utils/timeZone";
import { apiRequest } from "../services/api";
import { formatDate, formatDateTime } from "../utils/dateFormat";
import DdMmDateInput from "./DdMmDateInput";

const types = ["Issue", "Task"];

const indianStates = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
];

const unionTerritories = [
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
];

const priorities = ["Critical", "High", "Medium", "Low"];
const reminderOffsets = ["5", "10", "15", "30", "60"];
const browserTimeZone = getBrowserTimeZone();

function getFollowUpEmailDraft(record) {
  const deadline = record.extendedDueDate || record.dueDate;
  return {
    subject: `Follow-up Required: [${record.id}] ${record.title}`,
    body: `Hello ${record.contactPerson || "there"},\n\nThis is a follow-up regarding the operational item below.\n\nReference: ${record.id}\nSubject: ${record.title}\nCurrent status: ${record.status}\nPriority: ${record.priority}\n${deadline ? `Target date: ${formatDate(deadline)}\n` : ""}\nRequired action: ${record.nextAction || "Please share an update on the current status and next steps."}\n\nPlease reply to this email with the latest update at your earliest convenience.\n\nThank you,\n${record.createdBy || "OpsTrack Operations Team"}\nOpsTrack Operations Workspace`,
  };
}

const emptyForm = {
  title: "",
  type: "Task",
  subType: "",
  state: "",
  department: "",
  status: "Open",
  priority: "Medium",
  startDate: "",
  dueDate: "",
  dueTime: "",
  reminderFrequency: "",
  reminderEnabled: false,
  reminderMode: "disabled",
  reminderAt: "",
  reminderOffsetChoice: "",
  customReminderOffsetMinutes: "",
  scheduledTimezone: browserTimeZone,
  extendedDueDate: "",
  description: "",
  assignedTo: "",
  team: "",
  contactPerson: "",
  contactEmail: "",
  contactId: null,
  nextAction: "",
};

export default function RecordsView({
  initialType = "All",
  title = "Records",
  initialSearchValue = "",
  searchValue,
  onSearchChange,
}) {
  const {
    records,
    emails,
    addRecord,
    updateRecord,
    deleteRecord,
    getNextRecordId,
    addRecordUpdate,
    addFollowUp,
    sendRecordEmail,
    selectedRecordId,
    closeRecord,
  } = useOpsTrack();

  const [localSearch, setLocalSearch] = useState(initialSearchValue);
  const search = searchValue ?? localSearch;
  const updateSearch = onSearchChange ?? setLocalSearch;
  const [typeFilter, setTypeFilter] = useState(
    types.includes(initialType) ? initialType : "All"
  );
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [sortNewest, setSortNewest] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [viewRecord, setViewRecord] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [isSaving, setIsSaving] = useState(false);
  const saveInProgress = useRef(false);
  const [contacts, setContacts] = useState([]);
  const [contactQuery, setContactQuery] = useState("");

  useEffect(() => {
    apiRequest("/api/contacts/")
      .then(setContacts)
      .catch(() => setContacts([]));
  }, []);

  const activeRecords = useMemo(
    () => records.filter((record) => types.includes(record.type)),
    [records]
  );

  const filteredRecords = useMemo(() => {
    return activeRecords
      .filter((record) => {
        const text = `${record.title} ${record.id} ${
          record.description || ""
        } ${record.assignedTo || ""} ${record.state || ""}`.toLowerCase();

        return (
          text.includes(search.toLowerCase()) &&
          (typeFilter === "All" || record.type === typeFilter) &&
          (statusFilter === "All" || record.status === statusFilter) &&
          (priorityFilter === "All" || record.priority === priorityFilter)
        );
      })
      .sort((a, b) =>
        sortNewest
          ? (b.createdAt || "").localeCompare(a.createdAt || "")
          : (a.createdAt || "").localeCompare(b.createdAt || "")
      );
  }, [
    activeRecords,
    search,
    typeFilter,
    statusFilter,
    priorityFilter,
    sortNewest,
  ]);
  const showDepartmentColumn =
    typeFilter === "Issue" ||
    (typeFilter === "All" &&
      filteredRecords.some((record) => record.type === "Issue"));

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (record) => {
    setEditingId(record.id);

    setForm({
      title: record.title || "",
      type: types.includes(record.type) ? record.type : "Task",
      subType: record.subType || "",
      state: record.state || "",
      department: record.department || "",
      status: record.status || "Open",
      priority: record.priority || "Medium",
      startDate: record.startDate || "",
      dueDate: record.dueDate || "",
      dueTime: record.dueTime || "",
      reminderFrequency: record.reminderFrequency || "",
      reminderEnabled: record.reminderEnabled !== false,
      reminderMode:
        record.reminderMode ||
        (record.reminderFrequency ? "legacy" : "disabled"),
      reminderAt: formatDateTimeForTimeZone(
        record.reminderAt,
        record.scheduledTimezone
      ),
      reminderOffsetChoice: reminderOffsets.includes(
        String(record.reminderOffsetMinutes)
      )
        ? String(record.reminderOffsetMinutes)
        : record.reminderOffsetMinutes
          ? "custom"
          : "",
      customReminderOffsetMinutes: reminderOffsets.includes(
        String(record.reminderOffsetMinutes)
      )
        ? ""
        : record.reminderOffsetMinutes
          ? String(record.reminderOffsetMinutes)
          : "",
      scheduledTimezone: record.scheduledTimezone || browserTimeZone,
      extendedDueDate: record.extendedDueDate || "",
      description: record.description || "",
      assignedTo: record.assignedTo || "",
      team: record.team || "",
      contactPerson: record.contactPerson || "",
      contactEmail: record.contactEmail || "",
      contactId: record.contactId ?? null,
      nextAction: record.nextAction || "",
    });

    setModalOpen(true);
  };

  // CREATE / UPDATE RECORD
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.title.trim() || saveInProgress.current) return;
    saveInProgress.current = true;
    setIsSaving(true);

    try {
      if (editingId) {
        await updateRecord(editingId, {
          ...form,
          title: form.title.trim(),
          updatedAt: new Date().toISOString(),
        });
      } else {
        const record = {
          ...form,
          title: form.title.trim(),
          id: getNextRecordId(form.type),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          updates: [
            {
              id: `UPD-${Date.now()}`,
              createdAt: new Date().toISOString(),
              author: "Workspace User",
              note: "Record registered and initial follow-up scheduled.",
              status: form.status,
            },
          ],
        };

        await addRecord(record);
      }

      setModalOpen(false);
      setEditingId(null);
      setForm(emptyForm);
    } catch (error) {
      window.alert(error.message || "Record could not be saved.");
    } finally {
      saveInProgress.current = false;
      setIsSaving(false);
    }
  };

  // DELETE RECORD
  const handleDelete = async (record) => {
    const confirmed = window.confirm(
      `Delete "${record.title}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    try {
      await deleteRecord(record.id);
    } catch (error) {
      window.alert(error.message || "Record could not be deleted.");
    }
  };

  const resetFilters = () => {
    updateSearch("");
    setTypeFilter("All");
    setStatusFilter("All");
    setPriorityFilter("All");
  };

  // SEND FOLLOW-UP EMAIL
  const sendFollowUp = async ({
    subject,
    body,
    dueDate,
    department,
    title: followUpTitle,
    attachments = [],
  }, record) => {
    if (!record.contactEmail) {
      throw new Error("Add a contact email to this record before sending a follow-up.");
    }

    await sendRecordEmail({
      recordId: record.id,
      to: record.contactEmail,
      subject: subject.trim(),
      body: body.trim(),
      attachments,
    });

    try {
      await addFollowUp({
        recordId: record.id,
        title: followUpTitle.trim(),
        dueDate,
        department,
        status: "Pending",
        priority: record.priority || "Medium",
        notes: `Waiting for a response from ${record.contactEmail}. Email subject: ${subject.trim()}`,
      });
    } catch (error) {
      const followUpError = new Error(
        `Email sent, but the follow-up could not be created: ${error.message}`,
      );
      followUpError.emailSent = true;
      throw followUpError;
    }

    try {
      await addRecordUpdate(record.id, {
        author: "Workspace User",
        note: `Follow-up email sent to ${record.contactEmail}${attachments.length ? ` with ${attachments.length} attachment(s)` : ""}. A pending follow-up was created for ${dueDate}.`,
        status: record.status,
      });
    } catch (error) {
      const activityError = new Error(
        `Email sent and follow-up created, but the record timeline could not be updated: ${error.message}`,
      );
      activityError.emailSent = true;
      throw activityError;
    }
    window.alert("Follow-up email sent and a pending follow-up was created.");
  };

  const selectedRecord = selectedRecordId
    ? records.find(
        (record) =>
          record.id === selectedRecordId ||
          String(record.backendId) === String(selectedRecordId)
      )
    : null;
  const workspaceRecord = selectedRecordId
    ? selectedRecord
    : viewRecord;
  const detailRecord =
    selectedRecord && !types.includes(selectedRecord.type)
      ? selectedRecord
      : viewRecord;

  if (workspaceRecord && types.includes(workspaceRecord.type)) {
    const activeRecord = workspaceRecord;

    return (
      <RecordWorkspace
        record={activeRecord}
        emails={emails}
        onBack={() => {
          closeRecord();
          setViewRecord(null);
        }}
        onEdit={() => {
          closeRecord();
          setViewRecord(null);
          openEdit(activeRecord);
        }}
        onAddUpdate={() =>
          addRecordUpdate(activeRecord.id, {
            author: "Workspace User",
            note: "Progress update logged from the record workspace.",
            status: activeRecord.status,
          })
        }
        emailDraft={getFollowUpEmailDraft(activeRecord)}
        onEmail={(email) => sendFollowUp(email, activeRecord)}
      />
    );
  }

  return (
    <div className="records-module">
      <div className="records-header">
        <div>
          <h2>{title}</h2>
          <p>Manage tasks and issues.</p>
        </div>

        <button className="records-create-button" onClick={openCreate}>
          <Plus size={18} />
          Create Record
        </button>
      </div>

      <div className="records-type-tabs">
        {["All", ...types].map((type) => (
          <button
            key={type}
            className={typeFilter === type ? "active" : ""}
            onClick={() => setTypeFilter(type)}
          >
            {type}
            {type !== "All" && (
              <span>
                {activeRecords.filter((r) => r.type === type).length}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="records-toolbar">
        <div className="records-search">
          <Search size={18} />
          <input
            value={search}
            onChange={(e) => updateSearch(e.target.value)}
            placeholder="Search records..."
          />
        </div>

        <div className="records-filters">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="All">All Statuses</option>
            {RECORD_STATUS_FILTERS.map((status) => (
              <option key={status} value={status}>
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
              <option key={priority} value={priority}>
                {priority}
              </option>
            ))}
          </select>

          <button
            className="records-sort-button"
            onClick={() => setSortNewest((prev) => !prev)}
            title="Toggle sorting"
          >
            <ArrowUpDown size={16} />
            {sortNewest ? "Newest" : "Oldest"}
          </button>
        </div>
      </div>

      <div className="records-table-wrapper">
        <table className="records-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Title</th>
              <th>Type</th>
              <th>Sub Type</th>
              <th>State / UT</th>
              {showDepartmentColumn && <th>Department</th>}
              <th>Status</th>
              <th>Priority</th>
              <th>Assigned To</th>
              <th>Start Date</th>
              <th>Due Date</th>
              <th>Created By</th>
              <th>Updated By</th>
              <th>Actions</th>
            </tr>
          </thead>

          <tbody>
            {filteredRecords.map((record) => (
              <tr
                key={record.id}
                onClick={() => setViewRecord(record)}
                className="record-table-row"
              >
                <td className="record-id">{record.id}</td>

                <td>
                  <div className="record-title">{record.title}</div>
                  {record.description && (
                    <div className="record-description">
                      {record.description}
                    </div>
                  )}
                </td>

                <td>{record.type}</td>
                <td>{record.subType || "—"}</td>
                <td>{record.state || "—"}</td>
                {showDepartmentColumn && (
                  <td>
                    {record.type === "Issue" ? record.department || "—" : "—"}
                  </td>
                )}

                <td>
                  <span
                    className={`record-status status-${(record.status || "open")
                      .toLowerCase()
                      .replace(/\s+/g, "-")}`}
                  >
                    {record.status}
                  </span>
                </td>

                <td>
                  <span
                    className={`record-priority priority-${(
                      record.priority || "medium"
                    ).toLowerCase()}`}
                  >
                    {record.priority}
                  </span>
                </td>

                <td>{record.assignedTo || "—"}</td>
                <td>{record.startDate ? formatDate(record.startDate) : "—"}</td>
                <td>{record.dueDate ? formatDate(record.dueDate) : "—"}</td>
                <td>{record.createdBy || "Unknown"}</td>
                <td>{record.updatedBy || "—"}</td>

                <td>
                  <div className="record-actions">
                    <button
                      title="View"
                      onClick={(event) => {
                        event.stopPropagation();
                        setViewRecord(record);
                      }}
                    >
                      <Eye size={16} />
                    </button>

                    <button
                      title="Edit"
                      onClick={(event) => {
                        event.stopPropagation();
                        openEdit(record);
                      }}
                    >
                      <Pencil size={16} />
                    </button>

                    <button
                      title="Delete"
                      onClick={(event) => {
                        event.stopPropagation();
                        handleDelete(record);
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {filteredRecords.length === 0 && (
          <div className="records-empty-state">
            <ClipboardEmpty />
            <h3>No records found</h3>
            <p>
              Create a record or change your filters to see existing records.
            </p>

            <div className="records-empty-actions">
              <button onClick={openCreate}>
                <Plus size={16} />
                Create Record
              </button>

              {(search ||
                statusFilter !== "All" ||
                priorityFilter !== "All" ||
                typeFilter !== "All") && (
                <button
                  className="records-reset-button"
                  onClick={resetFilters}
                >
                  Reset Filters
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="records-modal-overlay">
          <div className="records-modal">
            <div className="records-modal-header">
              <h3>{editingId ? "Edit Record" : "Create Record"}</h3>

              <button
                className="records-close-button"
                onClick={() => setModalOpen(false)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="records-form-group">
                <label>Title *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) =>
                    setForm({ ...form, title: e.target.value })
                  }
                  placeholder="Enter record title"
                />
              </div>

              <div className="records-form-row">
                <div className="records-form-group">
                  <label>Type</label>
                  <select
                    value={form.type}
                    onChange={(e) => {
                      const type = e.target.value;
                      setForm({
                        ...form,
                        type,
                        department: type === "Issue" ? form.department : "",
                      });
                    }}
                  >
                    {types.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="records-form-group">
                  <label>Sub Type</label>
                  <select
                    value={form.subType}
                    onChange={(e) =>
                      setForm({ ...form, subType: e.target.value })
                    }
                  >
                    <option value="">Select Sub Type</option>
                    {form.subType &&
                      !RECORD_SUBTYPES.includes(form.subType) && (
                        <option value={form.subType}>
                          Existing subtype: {form.subType}
                        </option>
                      )}
                    {RECORD_SUBTYPES.map((subType) => (
                      <option key={subType} value={subType}>
                        {subType}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {form.type === "Issue" && (
                <div className="records-form-group">
                  <label>Department *</label>
                  <select
                    required
                    value={form.department}
                    onChange={(e) =>
                      setForm({ ...form, department: e.target.value })
                    }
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

              <div className="records-form-row records-form-row-single">
                <div className="records-form-group">
                  <label>State / Union Territory (optional)</label>
                  <select
                    value={form.state}
                    onChange={(e) =>
                      setForm({ ...form, state: e.target.value })
                    }
                  >
                    <option value="">Select a state or union territory</option>
                    <optgroup label="States">
                      {indianStates.map((state) => (
                        <option key={state} value={state}>
                          {state}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Union Territories">
                      {unionTerritories.map((state) => (
                        <option key={state} value={state}>
                          {state}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>
              </div>

              <div className="records-form-row">
                <div className="records-form-group">
                  <label>Status</label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value })
                    }
                  >
                    {editingId &&
                      !RECORD_STATUS_OPTIONS.includes(form.status) && (
                        <option value={form.status}>
                          Existing status: {form.status}
                        </option>
                      )}
                    {RECORD_STATUS_OPTIONS.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="records-form-group">
                  <label>Priority</label>
                  <select
                    value={form.priority}
                    onChange={(e) =>
                      setForm({ ...form, priority: e.target.value })
                    }
                  >
                    {priorities.map((priority) => (
                      <option key={priority} value={priority}>
                        {priority}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="records-form-row">
                <div className="records-form-group">
                  <label>Start Date</label>
                  <DdMmDateInput
                    value={form.startDate}
                    onChange={(event) =>
                      setForm({ ...form, startDate: event.target.value })
                    }
                  />
                </div>

                <div className="records-form-group">
                  <label>Scheduled Record Date</label>
                  <DdMmDateInput
                    required={["offset", "custom"].includes(form.reminderMode)}
                    value={form.dueDate}
                    onChange={(event) =>
                      setForm({ ...form, dueDate: event.target.value })
                    }
                  />
                </div>

                <div className="records-form-group">
                  <label>Extended Due Date</label>
                  <DdMmDateInput
                    min={form.dueDate || ""}
                    value={form.extendedDueDate}
                    onChange={(event) =>
                      setForm({ ...form, extendedDueDate: event.target.value })
                    }
                  />
                </div>
              </div>

              <div className="records-form-row">
                <div className="records-form-group">
                  <label>Scheduled Record Time</label>
                  <input
                    type="time"
                    required={["offset", "custom"].includes(form.reminderMode)}
                    value={form.dueTime}
                    onChange={(e) =>
                      setForm({ ...form, dueTime: e.target.value })
                    }
                  />
                  <small>Event and reminder time zone: {form.scheduledTimezone}</small>
                </div>

                <div className="records-form-group">
                  <label>Reminder</label>
                  <select
                    value={form.reminderMode}
                    onChange={(e) => {
                      const reminderMode = e.target.value;
                      setForm({
                        ...form,
                        reminderMode,
                        reminderEnabled: reminderMode !== "disabled",
                        reminderFrequency:
                          reminderMode === "legacy"
                            ? form.reminderFrequency
                            : "",
                        reminderAt:
                          reminderMode === "custom" ? form.reminderAt : "",
                        reminderOffsetChoice:
                          reminderMode === "offset"
                            ? form.reminderOffsetChoice
                            : "",
                      });
                    }}
                  >
                    <option value="disabled">Disabled</option>
                    <option value="offset">Before scheduled time</option>
                    <option value="custom">Custom reminder date/time</option>
                    {editingId && form.reminderFrequency && (
                      <option value="legacy">Keep existing repeat interval</option>
                    )}
                  </select>
                </div>

                {form.reminderMode === "offset" && (
                  <div className="records-form-group">
                    <label>Reminder offset</label>
                    <select
                      required
                      value={form.reminderOffsetChoice}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          reminderOffsetChoice: e.target.value,
                          customReminderOffsetMinutes:
                            e.target.value === "custom"
                              ? form.customReminderOffsetMinutes
                              : "",
                        })
                      }
                    >
                      <option value="">Choose offset</option>
                      {reminderOffsets.map((minutes) => (
                        <option key={minutes} value={minutes}>
                          {minutes} minutes before
                        </option>
                      ))}
                      <option value="custom">Custom interval</option>
                    </select>
                    {form.reminderOffsetChoice === "custom" && (
                      <input
                        aria-label="Custom reminder minutes"
                        type="number"
                        min="1"
                        max="525600"
                        required
                        value={form.customReminderOffsetMinutes}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            customReminderOffsetMinutes: e.target.value,
                          })
                        }
                        placeholder="Minutes before"
                      />
                    )}
                  </div>
                )}

                {form.reminderMode === "custom" && (
                  <div className="records-form-group">
                    <label>Custom reminder date and time</label>
                    <input
                      type="datetime-local"
                      required
                      value={form.reminderAt}
                      onChange={(e) =>
                        setForm({ ...form, reminderAt: e.target.value })
                      }
                    />
                  </div>
                )}

                {form.reminderMode === "legacy" && (
                  <div className="records-form-group">
                    <label>Existing repeat interval</label>
                    <select
                      required
                      value={form.reminderFrequency}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          reminderFrequency: e.target.value,
                        })
                      }
                    >
                      <option value="">Choose repeat interval</option>
                      <option value="1">Every 1 hour</option>
                      <option value="3">Every 3 hours</option>
                      <option value="6">Every 6 hours</option>
                      <option value="12">Every 12 hours</option>
                      <option value="24">Every 24 hours</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="records-form-group">
                <label>Assigned To</label>
                <input
                  value={form.assignedTo}
                  onChange={(e) =>
                    setForm({ ...form, assignedTo: e.target.value })
                  }
                  placeholder="Assignee name or registered email"
                />
              </div>

              <div className="records-form-row">
                {editingId && (
                  <div className="records-form-group">
                    <label>Team / Department</label>
                    <input
                      value={form.team}
                      onChange={(e) =>
                        setForm({ ...form, team: e.target.value })
                      }
                      placeholder="Core Platform Engineering"
                    />
                  </div>
                )}

                <div className="records-form-group">
                  <label>Linked Contact</label>
                  <input
                    list="record-contact-list"
                    value={contactQuery}
                    onChange={(event) => setContactQuery(event.target.value)}
                    placeholder="Search existing contacts"
                  />
                  <datalist id="record-contact-list">
                    {contacts.map((contact) => (
                      <option key={contact.id} value={`${contact.name} — ${contact.email}`} />
                    ))}
                  </datalist>
                  <select
                    value={form.contactId ?? ""}
                    onChange={(event) => {
                      const contactId = event.target.value ? Number(event.target.value) : null;
                      const contact = contacts.find((item) => item.id === contactId);
                      setContactQuery(contact ? `${contact.name} — ${contact.email}` : "");
                      setForm({
                        ...form,
                        contactId,
                        contactPerson: contact?.name || "",
                        contactEmail: contact?.email || "",
                      });
                    }}
                  >
                    <option value="">No linked contact</option>
                    {contacts
                      .filter((contact) =>
                        `${contact.name} ${contact.email} ${contact.team || ""}`
                          .toLowerCase()
                          .includes(contactQuery.toLowerCase())
                      )
                      .map((contact) => (
                        <option key={contact.id} value={contact.id}>
                          {contact.name} — {contact.email}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="records-form-row">
                <div className="records-form-group">
                  <label>Contact Email</label>
                  <input
                    type="email"
                    value={form.contactEmail}
                    onChange={(e) =>
                      setForm({ ...form, contactEmail: e.target.value })
                    }
                    placeholder="contact@company.com"
                  />
                </div>

                {editingId && (
                  <div className="records-form-group">
                    <label>Next Action</label>
                    <input
                      value={form.nextAction}
                      onChange={(e) =>
                        setForm({ ...form, nextAction: e.target.value })
                      }
                      placeholder="Describe the next follow-up"
                    />
                  </div>
                )}
              </div>

              <div className="records-form-group">
                <label>Description</label>
                <textarea
                  rows={4}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="Describe the record..."
                />
              </div>

              <div className="records-modal-actions">
                <button
                  type="button"
                  className="records-cancel-button"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>

                <button type="submit" className="records-submit-button" disabled={isSaving}>
                  {isSaving ? "Saving..." : editingId ? "Update Record" : "Save Record"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {detailRecord && !modalOpen && (
        <div className="records-modal-overlay">
          <div className="records-modal records-view-modal">
            <div className="records-modal-header">
              <h3>Record Details</h3>
              <button
                className="records-close-button"
                onClick={() => {
                  closeRecord();
                  setViewRecord(null);
                }}
              >
                <X size={20} />
              </button>
            </div>

            <div className="records-detail-list">
              <div>
                <label>Record ID</label>
                <p>{detailRecord.id}</p>
              </div>

              <div>
                <label>Title</label>
                <p>{detailRecord.title}</p>
              </div>

              <div>
                <label>Type</label>
                <p>{detailRecord.type}</p>
              </div>

              <div>
                <label>Sub Type</label>
                <p>{detailRecord.subType || "—"}</p>
              </div>

              {detailRecord.type === "Issue" && (
                <div>
                  <label>Department</label>
                  <p>{detailRecord.department || "—"}</p>
                </div>
              )}

              <div>
                <label>State / Union Territory</label>
                <p>{detailRecord.state || "—"}</p>
              </div>

              <div>
                <label>Status</label>
                <p>{detailRecord.status}</p>
              </div>

              <div>
                <label>Priority</label>
                <p>{detailRecord.priority}</p>
              </div>

              <div>
                <label>Assigned To</label>
                <p>{detailRecord.assignedTo || "—"}</p>
              </div>

              <div>
                <label>Start Date</label>
                <p>{detailRecord.startDate ? formatDate(detailRecord.startDate) : "—"}</p>
              </div>

              <div>
                <label>Due Date</label>
                <p>{detailRecord.dueDate ? formatDate(detailRecord.dueDate) : "—"}</p>
              </div>

              <div>
                <label>Extended Due Date</label>
                <p>{detailRecord.extendedDueDate ? formatDate(detailRecord.extendedDueDate) : "Not extended"}</p>
              </div>

              <div>
                <label>Description</label>
                <p>{detailRecord.description || "No description"}</p>
              </div>

              <div>
                <label>Created</label>
                <p>
                  {detailRecord.createdAt
                    ? formatDateTime(detailRecord.createdAt)
                    : "—"}
                </p>
              </div>

              <div>
                <label>Created By</label>
                <p>{detailRecord.createdBy || "Unknown"}</p>
              </div>

              <div>
                <label>Last Updated</label>
                <p>
                  {detailRecord.updatedAt
                    ? formatDateTime(detailRecord.updatedAt)
                    : "—"}
                </p>
              </div>

              <div>
                <label>Last Updated By</label>
                <p>{detailRecord.updatedBy || "—"}</p>
              </div>
            </div>

            <div className="records-modal-actions">
              <button
                className="records-cancel-button"
                onClick={() => {
                  closeRecord();
                  setViewRecord(null);
                }}
              >
                Close
              </button>

              {types.includes(detailRecord.type) && (
                <button
                  className="records-submit-button"
                  onClick={() => {
                    setViewRecord(null);
                    openEdit(detailRecord);
                  }}
                >
                  Edit Record
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ClipboardEmpty() {
  return <div className="records-empty-icon">📋</div>;
}
