import { ArrowLeft, Mail, PlusCircle, Clock3 } from "lucide-react";

function formatDate(value) {
  return value
    ? new Date(`${value}T00:00:00`).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "Not scheduled";
}

export default function RecordWorkspace({
  record,
  emails,
  onBack,
  onEdit,
  onAddUpdate,
  onEmail,
}) {
  const linkedEmails = emails.filter((email) => email.recordId === record.id);
  const updates = record.updates || [];

  return (
    <section className="record-workspace">
      <header className="record-workspace-actions">
        <button onClick={onBack}>
          <ArrowLeft size={14} /> Back to Records
        </button>
        <div>
          <button className="outline-action" onClick={onEmail}>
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
              <Clock3 size={12} /> {formatDate(record.dueDate)}
            </strong>
          </div>
          <div>
            <span>Last Activity</span>
            <strong>
              {record.updatedAt
                ? new Date(record.updatedAt).toLocaleDateString()
                : "—"}
            </strong>
          </div>
        </div>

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
                          ? new Date(update.createdAt).toLocaleString()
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
            <button onClick={onEmail}>+ New Email</button>
          </header>
          <div>
            {linkedEmails.length ? (
              linkedEmails.map((email) => (
                <div className="record-email-entry" key={email.id}>
                  <div>
                    <span>To: {email.recipient}</span>
                    <time>
                      {email.emailDate || email.createdAt?.slice(0, 10)}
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
