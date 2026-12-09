import { useEffect, useMemo, useRef, useState } from "react";
import { Bell, Mail, Plus, Search, Trash2 } from "lucide-react";
import { apiRequest } from "../services/api";
import { formatDateTime } from "../utils/dateFormat";

export function ContactsView() {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState([]);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", team: "", role: "" });
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest("/api/contacts/")
      .then(setItems)
      .catch((loadError) => setError(loadError.message));
  }, []);

  const shown = useMemo(() => items.filter((contact) => Object.values(contact).join(" ").toLowerCase().includes(query.toLowerCase())), [items, query]);
  async function save(e) {
    e.preventDefault();
    setError("");
    try {
      const created = await apiRequest("/api/contacts/", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setItems((prev) => [created, ...prev]);
      setAdding(false);
      setForm({ name: "", email: "", team: "", role: "" });
    } catch (saveError) {
      setError(saveError.message);
    }
  }
  async function remove(contact) {
    if (!window.confirm("Remove this contact?")) return;
    setError("");
    try {
      await apiRequest(`/api/contacts/${contact.id}`, { method: "DELETE" });
      setItems((prev) => prev.filter((item) => item.id !== contact.id));
    } catch (removeError) {
      setError(removeError.message);
    }
  }
  if (items) return <section className="workspace-view"><header className="workspace-header"><div><span className="page-eyebrow">DIRECTORY</span><h2>Contacts</h2><p>People and teams linked to operational work.</p></div><button className="workspace-primary" onClick={() => setAdding(true)}><Plus size={17} /> Add contact</button></header>{error && <p className="settings-error" role="alert">{error}</p>}<div className="workspace-search"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search contacts" /></div><div className="contact-grid">{shown.map((contact) => <article className="contact-card" key={contact.email}><div className="contact-avatar">{contact.name.split(" ").map((part) => part[0]).join("")}</div><div className="contact-card-body"><h3>{contact.name}</h3><p>{contact.role} · {contact.team}</p><a href={`mailto:${contact.email}`}><Mail size={15} /> {contact.email}</a></div><button type="button" className="contact-delete" title={`Delete ${contact.name}`} onClick={() => remove(contact)}><Trash2 size={15} /></button></article>)}</div>{adding && <div className="workspace-dialog-backdrop"><form className="workspace-dialog" onSubmit={save}><h3>Add contact</h3>{Object.keys(form).map((field) => <label key={field}>{field === "name" ? "Full name" : field[0].toUpperCase() + field.slice(1)}<input type={field === "email" ? "email" : "text"} value={form[field]} onChange={(event) => setForm({ ...form, [field]: event.target.value })} required={field === "name" || field === "email"} /></label>)}<div className="dialog-actions"><button type="button" onClick={() => setAdding(false)}>Cancel</button><button className="workspace-primary">Save contact</button></div></form></div>}</section>;
  return <section className="workspace-view"><header className="workspace-header"><div><span className="page-eyebrow">DIRECTORY</span><h2>Contacts</h2><p>People and teams linked to operational work.</p></div><button className="workspace-primary" onClick={() => setAdding(true)}><Plus size={17} /> Add contact</button></header><div className="workspace-search"><Search size={17} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search contacts" /></div><div className="contact-grid">{shown.map((contact) => <article className="contact-card" key={contact.email}><div className="contact-avatar">{contact.name.split(" ").map((part) => part[0]).join("")}</div><div><h3>{contact.name}</h3><p>{contact.role} · {contact.team}</p><a href={`mailto:${contact.email}`}><Mail size={15} /> {contact.email}</a></div></article>)}</div>{adding && <div className="workspace-dialog-backdrop"><form className="workspace-dialog" onSubmit={save}><h3>Add contact</h3>{Object.keys(form).map((field) => <label key={field}>{field === "name" ? "Full name" : field[0].toUpperCase() + field.slice(1)}<input type={field === "email" ? "email" : "text"} value={form[field]} onChange={(e) => setForm({ ...form, [field]: e.target.value })} required={field === "name" || field === "email"} /></label>)}<div className="dialog-actions"><button type="button" onClick={() => setAdding(false)}>Cancel</button><button className="workspace-primary">Save contact</button></div></form></div>}</section>;
}

export function NotificationsView({ onOpenRecord }) {
  const [notifications, setNotifications] = useState([]);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState("");
  const loadRequestId = useRef(0);

  useEffect(() => {
    let mounted = true;

    async function loadNotifications() {
      const requestId = ++loadRequestId.current;
      try {
        const items = await apiRequest("/notifications/");
        if (mounted && requestId === loadRequestId.current) {
          const currentItems = Array.isArray(items) ? items : [];
          setNotifications(currentItems);
          setSelectedIds((selected) => new Set(
            [...selected].filter((id) => currentItems.some((item) => item.id === id))
          ));
          setActionError("");
        }
      } catch (error) {
        if (mounted && requestId === loadRequestId.current) setActionError(error.message);
      } finally {
        if (mounted && requestId === loadRequestId.current) setLoading(false);
      }
    }

    loadNotifications();
    const handlePushMessage = (event) => {
      if (event.data?.type === "opstrack-push") loadNotifications();
    };
    navigator.serviceWorker?.addEventListener("message", handlePushMessage);
    const interval = window.setInterval(loadNotifications, 30000);

    return () => {
      mounted = false;
      loadRequestId.current += 1;
      navigator.serviceWorker?.removeEventListener("message", handlePushMessage);
      window.clearInterval(interval);
    };
  }, []);

  const changeSelection = (notificationId, selected) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (selected) next.add(notificationId);
      else next.delete(notificationId);
      return next;
    });
  };

  const selectAll = () => setSelectedIds(new Set(notifications.map((item) => item.id)));
  const deselectAll = () => setSelectedIds(new Set());

  const finishDelete = (deletedIds) => {
    loadRequestId.current += 1;
    setNotifications((items) => items.filter((item) => !deletedIds.has(item.id)));
    setSelectedIds((items) => new Set([...items].filter((id) => !deletedIds.has(id))));
    window.dispatchEvent(new Event("opstrack-notifications-updated"));
  };

  const deleteNotification = async (notice) => {
    setActionError("");
    setDeleting(true);
    try {
      await apiRequest(`/notifications/${notice.id}`, { method: "DELETE" });
      finishDelete(new Set([notice.id]));
    } catch (error) {
      setActionError(error.message);
    } finally {
      setDeleting(false);
    }
  };

  const deleteSelected = async () => {
    const ids = [...selectedIds];
    if (!ids.length) return;
    setActionError("");
    setDeleting(true);
    try {
      await apiRequest("/notifications/bulk", {
        method: "DELETE",
        body: JSON.stringify({ notification_ids: ids }),
      });
      finishDelete(new Set(ids));
    } catch (error) {
      setActionError(error.message);
    } finally {
      setDeleting(false);
    }
  };

  const deleteAll = async () => {
    if (!notifications.length || !window.confirm("Delete all notifications? This cannot be undone.")) return;
    setActionError("");
    setDeleting(true);
    try {
      await apiRequest("/notifications/all", { method: "DELETE" });
      finishDelete(new Set(notifications.map((item) => item.id)));
    } catch (error) {
      setActionError(error.message);
    } finally {
      setDeleting(false);
    }
  };

  const markRead = async (notification) => {
    if (notification.is_read) return;
    setActionError("");
    try {
      await apiRequest(`/notifications/${notification.id}/read`, { method: "PATCH" });
      setNotifications((items) =>
        items.map((item) => item.id === notification.id ? { ...item, is_read: true } : item)
      );
      window.dispatchEvent(new Event("opstrack-notifications-updated"));
    } catch (error) {
      setActionError(error.message);
      throw error;
    }
  };

  const markAllRead = async () => {
    setActionError("");
    try {
      await apiRequest("/notifications/read-all", { method: "PATCH" });
      setNotifications((items) => items.map((item) => ({ ...item, is_read: true })));
      window.dispatchEvent(new Event("opstrack-notifications-updated"));
    } catch (error) {
      setActionError(error.message);
    }
  };

  const openNotification = async (notice) => {
    try {
      await markRead(notice);
    } catch {
      // The record is still useful to open even if marking it read failed.
    }
    if (notice.record_id) onOpenRecord?.(notice.record_id);
  };

  return (
    <section className="workspace-view">
      <header className="workspace-header">
        <div>
          <span className="page-eyebrow">ACTIVITY CENTER</span>
          <h2>Notifications</h2>
          <p>Record changes and scheduled reminders.</p>
        </div>
        <div className="notification-toolbar">
          {notifications.length > 0 && (
            <>
              <button type="button" className="workspace-secondary" onClick={selectAll} disabled={deleting}>
                Select All
              </button>
              <button type="button" className="workspace-secondary" onClick={deselectAll} disabled={deleting}>
                Deselect All
              </button>
            </>
          )}
          {notifications.some((item) => !item.is_read) && (
            <button type="button" className="workspace-primary" onClick={markAllRead} disabled={deleting}>
              Mark all read
            </button>
          )}
          {notifications.length > 0 && (
            <>
              <button type="button" className="notification-delete-selected" onClick={deleteSelected} disabled={!selectedIds.size || deleting}>
                <Trash2 size={15} /> Delete Selected
              </button>
              <button type="button" className="notification-delete-all" onClick={deleteAll} disabled={deleting}>
                Delete All
              </button>
            </>
          )}
        </div>
      </header>
      {notifications.length > 0 && (
        <p className="notification-selection-count" role="status">
          {selectedIds.size} selected
        </p>
      )}
      {actionError && (
        <p className="settings-error" role="alert">
          {actionError}
        </p>
      )}
      <div className="notification-list">
        {loading ? (
          <div className="workspace-empty">
            <p>Loading notifications...</p>
          </div>
        ) : notifications.length ? (
          notifications.map((notice) => (
            <article
              className={`notice ${!notice.is_read ? "notice-urgent" : ""}`}
              key={notice.id}
            >
              <input
                type="checkbox"
                aria-label={`Select notification: ${notice.title}`}
                checked={selectedIds.has(notice.id)}
                disabled={deleting}
                onChange={(event) => changeSelection(notice.id, event.target.checked)}
              />
              <Bell size={19} />
              <div className="notice-content">
                <button
                  type="button"
                  className="notice-open"
                  onClick={() => openNotification(notice)}
                >
                  {notice.title}
                </button>
                <p>{notice.message}</p>
                <small>
                  {notice.created_at
                    ? formatDateTime(notice.created_at)
                    : ""}
                </small>
              </div>
              <span>{notice.is_read ? "Read" : "New"}</span>
              <button
                type="button"
                className="notification-delete-one"
                aria-label={`Delete notification: ${notice.title}`}
                disabled={deleting}
                onClick={() => deleteNotification(notice)}
              >
                <Trash2 size={16} />
              </button>
            </article>
          ))
        ) : (
          <div className="workspace-empty">
            <Bell size={28} />
            <h3>You’re all caught up</h3>
            <p>New reminder activity will appear here.</p>
          </div>
        )}
      </div>
    </section>
  );
}

export function ProfileView({ user }) {
  const name = user.full_name || "Workspace User";
  const [fullName, setFullName] = useState(name);
  const [department, setDepartment] = useState(user.department || "");
  const [password, setPassword] = useState("");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  async function saveProfile(event) {
    event.preventDefault();
    setSaved(false); setError("");
    try {
      const payload = { full_name: fullName, department };
      if (password) payload.password = password;
      const updated = await apiRequest("/api/auth/me", { method: "PUT", body: JSON.stringify(payload) });
      localStorage.setItem("user", JSON.stringify({ ...user, ...updated }));
      setPassword("");
      setSaved(true);
    } catch (saveError) { setError(saveError.message); }
  }
  return <section className="workspace-view"><header className="workspace-header"><div><span className="page-eyebrow">ACCOUNT</span><h2>My Profile</h2><p>Personal information and account security.</p></div></header><div className="profile-page"><div className="profile-identity"><div className="profile-avatar-large">{fullName?.[0] || "U"}</div><h3>{fullName}</h3><p>{user.email}</p><span>{department || "Workspace member"}</span></div><form className="profile-form" onSubmit={saveProfile}><h3>Personal information</h3><label>Full name<input value={fullName} onChange={(event) => setFullName(event.target.value)} required /></label><label>Work email<input type="email" value={user.email || ""} disabled /></label><label>Department/team<input value={department} onChange={(event) => setDepartment(event.target.value)} /></label><label>New password (optional)<input type="password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} /></label><button className="workspace-primary">Save changes</button>{error && <p className="settings-error" role="alert">{error}</p>}{saved && <p className="save-note">Profile changes saved.</p>}</form></div></section>;
}

export function AdminUsersView() {
  const [users, setUsers] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({ full_name: "", email: "", role: "User", department: "", password: "", is_active: true });
  const [adding, setAdding] = useState(false);
  const [savingCreate, setSavingCreate] = useState(false);
  const [savingUserId, setSavingUserId] = useState(null);

  useEffect(() => {
    apiRequest("/api/auth/users")
      .then(setUsers)
      .catch((loadError) => setError(loadError.message));
  }, []);

  async function createUser(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (form.full_name.trim().length < 2) {
      setError("Enter a full name with at least two characters.");
      return;
    }
    setSavingCreate(true);
    try {
      const created = await apiRequest("/api/auth/users", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          full_name: form.full_name.trim(),
          email: form.email.trim(),
        }),
      });
      setUsers((current) =>
        [...current, created].sort((left, right) =>
          left.full_name.localeCompare(right.full_name),
        ),
      );
      setAdding(false);
      setForm({ full_name: "", email: "", role: "User", department: "", password: "", is_active: true });
      setMessage(`Account created for ${created.full_name}.`);
    } catch (createError) {
      setError(createError.message);
    } finally {
      setSavingCreate(false);
    }
  }

  async function updateUser(user, changes) {
    setError("");
    setMessage("");
    setSavingUserId(user.id);
    try {
      const updated = await apiRequest(`/api/auth/users/${user.id}`, {
        method: "PUT",
        body: JSON.stringify(changes),
      });
      setUsers((current) =>
        current.map((item) => item.id === updated.id ? updated : item),
      );
      setMessage(`Changes saved for ${updated.full_name}.`);
    } catch (updateError) {
      setError(updateError.message);
    } finally {
      setSavingUserId(null);
    }
  }

  return <section className="workspace-view">
    <header className="workspace-header"><div><span className="page-eyebrow">ADMINISTRATION</span><h2>User Management</h2><p>Create and manage authenticated workspace accounts.</p></div><button type="button" className="workspace-primary" onClick={() => { setError(""); setMessage(""); setAdding(true); }}><Plus size={17} /> Add user</button></header>
    {error && !adding && <p className="settings-error" role="alert">{error}</p>}
    {message && <p className="save-note" role="status">{message}</p>}
    <div className="notification-list admin-user-list">{users.map((user) => <article className="admin-user-card" key={user.id}><div className="admin-user-details"><h3>{user.full_name}</h3><p>{user.email} · {user.department || "No department"}</p><small>{user.is_active ? "Active" : "Inactive"}</small></div><div className="admin-user-actions"><label>Role<select aria-label={`Role for ${user.full_name}`} value={user.role} disabled={savingUserId !== null} onChange={(event) => updateUser(user, { role: event.target.value })}><option>User</option><option>Manager</option><option>Admin</option></select></label><button type="button" className="workspace-primary" disabled={savingUserId !== null} onClick={() => { if (user.is_active && !window.confirm(`Deactivate ${user.full_name}?`)) return; updateUser(user, { is_active: !user.is_active }); }}>{savingUserId === user.id ? "Saving…" : user.is_active ? "Deactivate" : "Reactivate"}</button></div></article>)}</div>
    {adding && <div className="workspace-dialog-backdrop"><form className="workspace-dialog admin-user-dialog" onSubmit={createUser} role="dialog" aria-modal="true" aria-labelledby="create-user-heading"><h3 id="create-user-heading">Create user</h3>{error && <p className="settings-error" role="alert">{error}</p>}<label>Full name<input autoComplete="name" minLength={2} maxLength={100} value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required /></label><label>Email<input type="email" autoComplete="email" maxLength={255} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></label><label>Role<select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}><option>User</option><option>Manager</option><option>Admin</option></select></label><label>Department<input maxLength={100} value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} /></label><label>Password<input type="password" autoComplete="new-password" minLength={8} maxLength={128} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required /></label><div className="dialog-actions"><button type="button" disabled={savingCreate} onClick={() => setAdding(false)}>Cancel</button><button type="submit" className="workspace-primary" disabled={savingCreate}>{savingCreate ? "Creating…" : "Create user"}</button></div></form></div>}
  </section>;
}
