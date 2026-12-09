
import { useMemo, useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  CheckCircle2,
  X,
} from "lucide-react";
import { useOpsTrack } from "../context/OpsTrackContext";
import { DEPARTMENTS } from "../constants/recordOptions";
import "../styles/followups.css";
import { formatDate } from "../utils/dateFormat";
import { localDateKey } from "../utils/todos";
import DdMmDateInput from "./DdMmDateInput";

const emptyForm = {
  recordId: "",
  title: "",
  dueDate: "",
  department: "",
  status: "Pending",
  priority: "Medium",
  notes: "",
};

const followUpStatuses = ["Pending", "Completed", "Cancelled"];
const priorities = ["Critical", "High", "Medium", "Low"];

export default function FollowUpsView() {
  const { records, followUps, addFollowUp, updateFollowUp, deleteFollowUp } =
    useOpsTrack();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const filteredFollowUps = useMemo(() => {
    return followUps
      .filter((item) => {
        const linkedRecord = records.find((r) => r.id === item.recordId);

        const text = `${item.title} ${item.notes} ${item.recordId} ${
          linkedRecord?.title || ""
        }`.toLowerCase();

        return (
          text.includes(search.toLowerCase()) &&
          (statusFilter === "All" || item.status === statusFilter)
        );
      })
      .sort((a, b) => (a.dueDate || "").localeCompare(b.dueDate || ""));
  }, [followUps, records, search, statusFilter]);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditingId(item.id);
    setForm({
      recordId: item.recordId || "",
      title: item.title || "",
      dueDate: item.dueDate || "",
      department: item.department || "",
      status: item.status || "Pending",
      priority: item.priority || "Medium",
      notes: item.notes || "",
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.title.trim()) return;

    const payload = {
      ...form,
      title: form.title.trim(),
      updatedAt: new Date().toISOString(),
    };

    try {
      if (editingId) await updateFollowUp(editingId, payload);
      else await addFollowUp(payload);
      setModalOpen(false); setForm(emptyForm); setEditingId(null);
    } catch (error) { window.alert(error.message || "Follow-up could not be saved."); }
  };

  const toggleComplete = async (item) => {
    try { await updateFollowUp(item.id, {
      status: item.status === "Completed" ? "Pending" : "Completed",
      updatedAt: new Date().toISOString(),
    }); } catch (error) { window.alert(error.message || "Follow-up could not be updated."); }
  };

  const handleDelete = async (item) => {
    if (window.confirm(`Delete follow-up "${item.title}"?`)) {
      try { await deleteFollowUp(item.id); } catch (error) { window.alert(error.message || "Follow-up could not be deleted."); }
    }
  };

  const getRecordTitle = (recordId) => {
    const record = records.find((r) => r.id === recordId);
    return record ? `${record.id} — ${record.title}` : "Unlinked";
  };

  const isOverdue = (item) => {
    return (
      item.dueDate &&
      item.dueDate < localDateKey(new Date()) &&
      item.status !== "Completed" &&
      item.status !== "Cancelled"
    );
  };

  return (
    <div className="followups-module">
      <div className="followups-header">
        <div>
          <h2>Follow-ups</h2>
          <p>Track reminders, actions and follow-up dates.</p>
        </div>

        <button className="followups-create-button" onClick={openCreate}>
          <Plus size={18} />
          Add Follow-up
        </button>
      </div>

      <div className="followups-summary">
        <div className="followups-summary-card">
          <span>Total Follow-ups</span>
          <strong>{followUps.length}</strong>
        </div>

        <div className="followups-summary-card">
          <span>Pending</span>
          <strong>
            {followUps.filter((f) => f.status === "Pending").length}
          </strong>
        </div>

        <div className="followups-summary-card">
          <span>Completed</span>
          <strong>
            {followUps.filter((f) => f.status === "Completed").length}
          </strong>
        </div>

        <div className="followups-summary-card">
          <span>Overdue</span>
          <strong>{followUps.filter(isOverdue).length}</strong>
        </div>
      </div>

      <div className="followups-toolbar">
        <div className="followups-search">
          <Search size={18} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search follow-ups..."
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="All">All Statuses</option>
          {followUpStatuses.map((status) => (
            <option key={status}>{status}</option>
          ))}
        </select>
      </div>

      <div className="followups-table-wrapper">
        <table className="followups-table">
          <thead>
            <tr>
              <th>Follow-up</th>
              <th>Related Record</th>
              <th>Due Date</th>
              <th>Department</th>
              <th>Priority</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>

          <tbody>
            {filteredFollowUps.map((item) => (
              <tr key={item.id}>
                <td>
                  <div className="followup-title">{item.title}</div>
                  {item.notes && (
                    <div className="followup-notes">{item.notes}</div>
                  )}
                </td>

                <td>{getRecordTitle(item.recordId)}</td>

                <td>
                  <span className={isOverdue(item) ? "followup-overdue" : ""}>
                    {item.dueDate ? formatDate(item.dueDate) : "—"}
                    {isOverdue(item) && (
                      <span className="followup-overdue-label"> Overdue</span>
                    )}
                  </span>
                </td>

                <td>{item.department || "—"}</td>

                <td>
                  <span
                    className={`followup-priority priority-${item.priority.toLowerCase()}`}
                  >
                    {item.priority}
                  </span>
                </td>

                <td>
                  <span
                    className={`followup-status status-${item.status.toLowerCase()}`}
                  >
                    {item.status}
                  </span>
                </td>

                <td>
                  <div className="followup-actions">
                    {item.status !== "Cancelled" && (
                      <button
                        title={
                          item.status === "Completed"
                            ? "Mark Pending"
                            : "Mark Completed"
                        }
                        onClick={() => toggleComplete(item)}
                      >
                        <CheckCircle2 size={16} />
                      </button>
                    )}

                    <button title="Edit" onClick={() => openEdit(item)}>
                      <Pencil size={16} />
                    </button>

                    <button title="Delete" onClick={() => handleDelete(item)}>
                      <Trash2 size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {filteredFollowUps.length === 0 && (
          <div className="followups-empty">
            <h3>No follow-ups found</h3>
            <p>Create a follow-up to start tracking your actions.</p>
            <button onClick={openCreate}>
              <Plus size={16} />
              Add Follow-up
            </button>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="followups-modal-overlay">
          <div className="followups-modal">
            <div className="followups-modal-header">
              <h3>{editingId ? "Edit Follow-up" : "Add Follow-up"}</h3>
              <button
                className="followups-close"
                onClick={() => setModalOpen(false)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="followups-form-group">
                <label>Follow-up Title *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) =>
                    setForm({ ...form, title: e.target.value })
                  }
                  placeholder="What needs to be followed up?"
                />
              </div>

              <div className="followups-form-group">
                <label>Related Record</label>
                <select
                  value={form.recordId}
                  onChange={(e) =>
                    setForm({ ...form, recordId: e.target.value })
                  }
                >
                  <option value="">Not linked to a record</option>
                  {records.map((record) => (
                    <option key={record.id} value={record.id}>
                      {record.id} — {record.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="followups-form-row">
                <div className="followups-form-group">
                  <label>Due Date</label>
                  <DdMmDateInput
                    value={form.dueDate}
                    onChange={(event) =>
                      setForm({ ...form, dueDate: event.target.value })
                    }
                  />
                </div>

                <div className="followups-form-group">
                  <label>Priority</label>
                  <select
                    value={form.priority}
                    onChange={(e) =>
                      setForm({ ...form, priority: e.target.value })
                    }
                  >
                    {priorities.map((priority) => (
                      <option key={priority}>{priority}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="followups-form-group">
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

              <div className="followups-form-group">
                <label>Status</label>
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm({ ...form, status: e.target.value })
                  }
                >
                  {followUpStatuses.map((status) => (
                    <option key={status}>{status}</option>
                  ))}
                </select>
              </div>

              <div className="followups-form-group">
                <label>Notes</label>
                <textarea
                  rows={4}
                  value={form.notes}
                  onChange={(e) =>
                    setForm({ ...form, notes: e.target.value })
                  }
                  placeholder="Additional details..."
                />
              </div>

              <div className="followups-modal-actions">
                <button
                  type="button"
                  className="followups-cancel"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>

                <button type="submit" className="followups-submit">
                  {editingId ? "Update Follow-up" : "Save Follow-up"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
