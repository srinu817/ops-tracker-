import { useState } from "react";
import { ArrowLeft, Mail, PlusCircle, Clock3, X, Paperclip, Trash2 } from "lucide-react";
import { formatDate, formatDateTime } from "../utils/dateFormat";

const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
const ALLOWED_ATTACHMENT_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "text/plain",
  "text/csv",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

function formatScheduledDate(value) {
  return value ? formatDate(value) : "Not scheduled";
}

export default function RecordWorkspace({
  record,
  emails,
  onBack,
  onEdit,
  onAddUpdate,
  onEmail,
}) {
  const [emailComposerOpen, setEmailComposerOpen] = useState(false);
  const [attachments, setAttachments] = useState([]);
  const [emailError, setEmailError] = useState("");
  const [sendingEmail, setSendingEmail] = useState(false);
  const linkedEmails = emails.filter((email) => email.recordId === record.id);
  const updates = record.updates || [];

  function addAttachments(event) {
    const selected = Array.from(event.target.files || []);
    event.target.value = "";
    setEmailError("");

    const next = [...attachments, ...selected];
    if (next.reduce((size, file) => size + file.size, 0) > MAX_ATTACHMENT_BYTES) {
      setEmailError("Combined attachment size must not exceed 5 MB.");
      return;
    }
    const unsupported = selected.find(
      (file) => !ALLOWED_ATTACHMENT_TYPES.has(file.type),
    );
    if (unsupported) {
      setEmailError(`Unsupported attachment type: ${unsupported.name}`);
      return;
    }
    setAttachments(next);
  }

  async function submitEmail(event) {
    event.preventDefault();
    setSendingEmail(true);
    setEmailError("");
    try {
      await onEmail(attachments);
      setEmailComposerOpen(false);
      setAttachments([]);
    } catch (error) {
      setEmailError(error.message || "Email could not be sent.");
    } finally {
      setSendingEmail(false);
    }
  }

  return (
    <section className="record-workspace">
      <header className="record-workspace-actions">
        <button onClick={onBack}>
          <ArrowLeft size={14} /> Back to Records
        </button>
        <div>
          <button className="outline-action" onClick={() => setEmailComposerOpen(true)}>
            <Mail size={14} /> Send Follow-up Email
          </button>
          <button className="primary-action" onClick={onAddUpdate}>
            <PlusCircle size={14} /> Log Progress Update
          </button>
        </div>
      </header>

      <article className="record-summary-card">
        <div className="record-summary-badges">
          <span className="record-workspace-id">{record.id}</span>
          <span className={`record-type-chip type-${record.type.toLowerCase()}`}>
            {record.type}
          </span>
          <span className="record-status-chip">{record.status}</span>
          <span
            className={`record-priority-dot priority-${record.priority.toLowerCase()}`}
          >
            ● {record.priority}
          </span>
        </div>
        <h1>{record.title}</h1>
        <p>{record.description || "No technical description has been added."}</p>

        <div className="record-meta-grid">
          <div>
            <span>Assigned Owner</span>
            <strong>{record.assignedTo || "Unassigned"}</strong>
            <small>{record.team || "No team"}</small>
          </div>
          {record.type === "Issue" && (
            <div>
              <span>Department</span>
              <strong>{record.department || "Unassigned"}</strong>
            </div>
          )}
          <div>
            <span>Stakeholder Contact</span>
            <strong>{record.contactPerson || "Not set"}</strong>
            <a href={`mailto:${record.contactEmail}`}>
              {record.contactEmail || "No email"}
            </a>
          </div>
          <div>
            <span>Next Scheduled Follow-up</span>
            <strong className="followup-date">
              <Clock3 size={12} /> {formatScheduledDate(record.dueDate)}
            </strong>
          </div>
          <div>
            <span>Last Activity</span>
            <strong>
              {record.updatedAt
                ? formatDateTime(record.updatedAt)
                : "—"}
            </strong>
          </div>
        </div>

        {emailComposerOpen && (
          <div className="records-modal-overlay" role="presentation">
            <form className="records-modal" onSubmit={submitEmail}>
              <div className="records-modal-header">
                <h3>Send follow-up email</h3>
                <button
                  type="button"
                  className="records-close-button"
                  aria-label="Close email composer"
                  onClick={() => {
                    setEmailComposerOpen(false);
                    setAttachments([]);
                    setEmailError("");
                  }}
                >
                  <X size={20} />
                </button>
              </div>
              <div className="records-form-group">
                <label>To</label>
                <input value={record.contactEmail || ""} readOnly />
              </div>
              <div className="records-form-group">
                <label>Record</label>
                <input value={`${record.id} — ${record.title}`} readOnly />
              </div>
              <div className="records-form-group">
                <label htmlFor="record-email-attachments">Attachments (up to 5 MB total)</label>
                <input
                  id="record-email-attachments"
                  type="file"
                  multiple
                  accept=".pdf,.png,.jpg,.jpeg,.txt,.csv,.xls,.xlsx,.doc,.docx"
                  onChange={addAttachments}
                />
              </div>
              {attachments.length > 0 && (
                <ul className="record-attachment-list">
                  {attachments.map((file, index) => (
                    <li key={`${file.name}-${file.lastModified}-${index}`}>
                      <span><Paperclip size={15} /> {file.name} ({(file.size / 1024).toFixed(0)} KB)</span>
                      <button
                        type="button"
                        aria-label={`Remove ${file.name}`}
                        onClick={() => setAttachments((current) => current.filter((_, fileIndex) => fileIndex !== index))}
                      >
                        <Trash2 size={15} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <p>{(attachments.reduce((size, file) => size + file.size, 0) / 1024 / 1024).toFixed(2)} MB selected</p>
              {!record.contactEmail && <p className="settings-error" role="alert">Add a contact with an email address to this record before sending.</p>}
              {emailError && <p className="settings-error" role="alert">{emailError}</p>}
              <div className="records-modal-actions">
                <button type="button" className="records-cancel-button" onClick={() => { setEmailComposerOpen(false); setAttachments([]); }}>
                  Cancel
                </button>
                <button type="submit" className="records-submit-button" disabled={sendingEmail || !record.contactEmail}>
                  {sendingEmail ? "Sending..." : "Send email"}
                </button>
              </div>
            </form>
          </div>
        )}

        <div className="next-action-banner">
          <span>
            <b>Next Planned Action:</b>{" "}
            {record.nextAction || "No next action has been set."}
          </span>
          <button onClick={onEdit}>Reschedule / Edit</button>
        </div>
      </article>

      <div className="record-workspace-grid">
        <article className="timeline-card">
          <header>ACTIVITY &amp; FOLLOW-UP TIMELINE ({updates.length})</header>
          <div className="timeline-list">
            {updates.length ? (
              updates.map((update) => (
                <div className="timeline-entry" key={update.id || update.createdAt}>
                  <i />
                  <div>
                    <div>
                      <strong>{update.author || "Workspace User"}</strong>
                      <time>
                        {update.createdAt
                          ? formatDateTime(update.createdAt)
                          : "Just now"}
                      </time>
                    </div>
                    <p>{update.note || "Record updated."}</p>
                    <span>Status: {update.status || record.status}</span>
                  </div>
                </div>
              ))
            ) : (
              <p className="timeline-empty">No timeline activity yet.</p>
            )}
          </div>
        </article>

        <article className="record-email-card">
          <header>
            EMAIL LOG ({linkedEmails.length}){" "}
            <button onClick={() => setEmailComposerOpen(true)}>+ New Email</button>
          </header>
          <div>
            {linkedEmails.length ? (
              linkedEmails.map((email) => (
                <div className="record-email-entry" key={email.id}>
                  <div>
                    <span>To: {email.recipient}</span>
                    <time>
                      {formatDate(email.emailDate || email.createdAt)}
                    </time>
                  </div>
                  <strong>{email.subject}</strong>
                  <p>{email.notes || "No message preview available."}</p>
                </div>
              ))
            ) : (
              <p className="timeline-empty">No emails logged for this record yet.</p>
            )}
          </div>
        </article>
      </div>
    </section>
  );
}
