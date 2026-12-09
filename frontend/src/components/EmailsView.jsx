
import { useMemo, useState } from "react";
import { Plus, Search, Pencil, Trash2, X } from "lucide-react";
import { useOpsTrack } from "../context/OpsTrackContext";
import "../styles/emails.css";
import { formatDate } from "../utils/dateFormat";
import DdMmDateInput from "./DdMmDateInput";

const emptyForm = {
  subject: "",
  recipient: "",
  recordId: "",
  direction: "Outgoing",
  status: "Draft",
  emailDate: "",
  notes: "",
};

const directions = ["Incoming", "Outgoing"];
const statuses = ["Draft", "Sent", "Received", "Archived"];

export default function EmailsView() {
  const { records, emails, addEmail, updateEmail, deleteEmail } = useOpsTrack();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [directionFilter, setDirectionFilter] = useState("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const filteredEmails = useMemo(() => {
    return emails
      .filter((email) => {
        const linkedRecord = records.find((r) => r.id === email.recordId);

        const text = `${email.subject} ${email.recipient} ${email.notes} ${
          email.recordId || ""
        } ${linkedRecord?.title || ""}`.toLowerCase();

        return (
          text.includes(search.toLowerCase()) &&
          (statusFilter === "All" || email.status === statusFilter) &&
          (directionFilter === "All" || email.direction === directionFilter)
        );
      })
      .sort((a, b) =>
        (b.emailDate || b.createdAt || "").localeCompare(
          a.emailDate || a.createdAt || ""
        )
      );
  }, [emails, records, search, statusFilter, directionFilter]);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (email) => {
    setEditingId(email.id);
    setForm({
      subject: email.subject || "",
      recipient: email.recipient || "",
      recordId: email.recordId || "",
      direction: email.direction || "Outgoing",
      status: email.status || "Draft",
      emailDate: email.emailDate || "",
      notes: email.notes || "",
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.subject.trim() || !form.recipient.trim()) return;

    const payload = {
      ...form,
      subject: form.subject.trim(),
      recipient: form.recipient.trim(),
      updatedAt: new Date().toISOString(),
    };

    try {
      if (editingId) await updateEmail(editingId, payload);
      else await addEmail(payload);
      setModalOpen(false); setForm(emptyForm); setEditingId(null);
    } catch (error) { window.alert(error.message || "Email entry could not be saved."); }
  };

  const handleDelete = async (email) => {
    if (window.confirm(`Delete email entry "${email.subject}"?`)) {
      try { await deleteEmail(email.id); } catch (error) { window.alert(error.message || "Email entry could not be deleted."); }
    }
  };

  const getRecordTitle = (recordId) => {
    const record = records.find((r) => r.id === recordId);
    return record ? `${record.id} — ${record.title}` : "Unlinked";
  };

  return (
    <div className="emails-module">
      <div className="emails-header">
        <div>
          <h2>Email Tracking</h2>
          <p>Track email communications related to your records.</p>
        </div>

        <button className="emails-create-button" onClick={openCreate}>
          <Plus size={18} />
          Add Email
        </button>
      </div>

      <div className="emails-summary">
        <div className="emails-summary-card">
          <span>Total Emails</span>
          <strong>{emails.length}</strong>
        </div>

        <div className="emails-summary-card">
          <span>Outgoing</span>
          <strong>{emails.filter((e) => e.direction === "Outgoing").length}</strong>
        </div>

        <div className="emails-summary-card">
          <span>Incoming</span>
          <strong>{emails.filter((e) => e.direction === "Incoming").length}</strong>
        </div>

        <div className="emails-summary-card">
          <span>Drafts</span>
          <strong>{emails.filter((e) => e.status === "Draft").length}</strong>
        </div>
      </div>

      <div className="emails-toolbar">
        <div className="emails-search">
          <Search size={18} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search emails..."
          />
        </div>

        <div className="emails-filters">
          <select
            value={directionFilter}
            onChange={(e) => setDirectionFilter(e.target.value)}
          >
            <option value="All">All Directions</option>
            {directions.map((direction) => (
              <option key={direction}>{direction}</option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="All">All Statuses</option>
            {statuses.map((status) => (
              <option key={status}>{status}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="emails-table-wrapper">
        <table className="emails-table">
          <thead>
            <tr>
              <th>Subject</th>
              <th>Recipient</th>
              <th>Related Record</th>
              <th>Direction</th>
              <th>Date</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>

          <tbody>
            {filteredEmails.map((email) => (
              <tr key={email.id}>
                <td>
                  <div className="email-subject">{email.subject}</div>
                  {email.notes && (
                    <div className="email-notes">{email.notes}</div>
                  )}
                </td>

                <td>{email.recipient}</td>

                <td>{getRecordTitle(email.recordId)}</td>

                <td>
                  <span
                    className={`email-direction direction-${email.direction.toLowerCase()}`}
                  >
                    {email.direction}
                  </span>
                </td>

                <td>{email.emailDate ? formatDate(email.emailDate) : "—"}</td>

                <td>
                  <span
                    className={`email-status email-status-${email.status.toLowerCase()}`}
                  >
                    {email.status}
                  </span>
                </td>

                <td>
                  <div className="email-actions">
                    <button title="Edit" onClick={() => openEdit(email)}>
                      <Pencil size={16} />
                    </button>

                    <button title="Delete" onClick={() => handleDelete(email)}>
                      <Trash2 size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {filteredEmails.length === 0 && (
          <div className="emails-empty">
            <h3>No email entries found</h3>
            <p>Track your email communications here.</p>
            <button onClick={openCreate}>
              <Plus size={16} />
              Add Email
            </button>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="emails-modal-overlay">
          <div className="emails-modal">
            <div className="emails-modal-header">
              <h3>{editingId ? "Edit Email" : "Add Email Entry"}</h3>

              <button
                className="emails-close"
                onClick={() => setModalOpen(false)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="emails-form-group">
                <label>Subject *</label>
                <input
                  required
                  value={form.subject}
                  onChange={(e) =>
                    setForm({ ...form, subject: e.target.value })
                  }
                  placeholder="Email subject"
                />
              </div>

              <div className="emails-form-group">
                <label>Recipient / Sender *</label>
                <input
                  required
                  value={form.recipient}
                  onChange={(e) =>
                    setForm({ ...form, recipient: e.target.value })
                  }
                  placeholder="Email address or name"
                />
              </div>

              <div className="emails-form-group">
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

              <div className="emails-form-row">
                <div className="emails-form-group">
                  <label>Direction</label>
                  <select
                    value={form.direction}
                    onChange={(e) =>
                      setForm({ ...form, direction: e.target.value })
                    }
                  >
                    {directions.map((direction) => (
                      <option key={direction}>{direction}</option>
                    ))}
                  </select>
                </div>

                <div className="emails-form-group">
                  <label>Status</label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value })
                    }
                  >
                    {statuses.map((status) => (
                      <option key={status}>{status}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="emails-form-group">
                <label>Email Date</label>
                <DdMmDateInput
                  value={form.emailDate}
                  onChange={(event) =>
                    setForm({ ...form, emailDate: event.target.value })
                  }
                />
              </div>

              <div className="emails-form-group">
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

              <div className="emails-modal-actions">
                <button
                  type="button"
                  className="emails-cancel"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>

                <button type="submit" className="emails-submit">
                  {editingId ? "Update Email" : "Save Email"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
