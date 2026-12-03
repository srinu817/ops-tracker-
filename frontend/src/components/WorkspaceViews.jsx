import { useEffect, useMemo, useState } from "react";
import { Bell, Mail, Plus, Search, Trash2 } from "lucide-react";
import { apiRequest } from "../services/api";

const contacts = [
  { name: "Maya Patel", email: "maya.patel@northstar.example", team: "Platform", role: "Engineering Manager" },
  { name: "Daniel Brooks", email: "daniel.brooks@northstar.example", team: "Customer Ops", role: "Operations Lead" },
  { name: "Elena Rossi", email: "elena.rossi@northstar.example", team: "Security", role: "Security Analyst" },
];

export function ContactsView() {
  const [query, setQuery] = useState(""); const [items, setItems] = useState(contacts); const [adding, setAdding] = useState(false); const [form, setForm] = useState({ name: "", email: "", team: "", role: "" });
  const shown = useMemo(() => items.filter((contact) => Object.values(contact).join(" ").toLowerCase().includes(query.toLowerCase())), [items, query]);
  function save(e) { e.preventDefault(); if (!form.name || !form.email) return; setItems((prev) => [...prev, form]); setAdding(false); setForm({ name: "", email: "", team: "", role: "" }); }
  function remove(email) { if (window.confirm("Remove this contact?")) setItems((prev) => prev.filter((contact) => contact.email !== email)); }
  if (items) return <section className="workspace-view"><header className="workspace-header"><div><span className="page-eyebrow">DIRECTORY</span><h2>Contacts</h2><p>People and teams linked to operational work.</p></div><button className="workspace-primary" onClick={() => setAdding(true)}><Plus size={17} /> Add contact</button></header><div className="workspace-search"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search contacts" /></div><div className="contact-grid">{shown.map((contact) => <article className="contact-card" key={contact.email}><div className="contact-avatar">{contact.name.split(" ").map((part) => part[0]).join("")}</div><div className="contact-card-body"><h3>{contact.name}</h3><p>{contact.role} · {contact.team}</p><a href={`mailto:${contact.email}`}><Mail size={15} /> {contact.email}</a></div><button type="button" className="contact-delete" title={`Delete ${contact.name}`} onClick={() => remove(contact.email)}><Trash2 size={15} /></button></article>)}</div>{adding && <div className="workspace-dialog-backdrop"><form className="workspace-dialog" onSubmit={save}><h3>Add contact</h3>{Object.keys(form).map((field) => <label key={field}>{field === "name" ? "Full name" : field[0].toUpperCase() + field.slice(1)}<input type={field === "email" ? "email" : "text"} value={form[field]} onChange={(event) => setForm({ ...form, [field]: event.target.value })} required={field === "name" || field === "email"} /></label>)}<div className="dialog-actions"><button type="button" onClick={() => setAdding(false)}>Cancel</button><button className="workspace-primary">Save contact</button></div></form></div>}</section>;
  return <section className="workspace-view"><header className="workspace-header"><div><span className="page-eyebrow">DIRECTORY</span><h2>Contacts</h2><p>People and teams linked to operational work.</p></div><button className="workspace-primary" onClick={() => setAdding(true)}><Plus size={17} /> Add contact</button></header><div className="workspace-search"><Search size={17} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search contacts" /></div><div className="contact-grid">{shown.map((contact) => <article className="contact-card" key={contact.email}><div className="contact-avatar">{contact.name.split(" ").map((part) => part[0]).join("")}</div><div><h3>{contact.name}</h3><p>{contact.role} · {contact.team}</p><a href={`mailto:${contact.email}`}><Mail size={15} /> {contact.email}</a></div></article>)}</div>{adding && <div className="workspace-dialog-backdrop"><form className="workspace-dialog" onSubmit={save}><h3>Add contact</h3>{Object.keys(form).map((field) => <label key={field}>{field === "name" ? "Full name" : field[0].toUpperCase() + field.slice(1)}<input type={field === "email" ? "email" : "text"} value={form[field]} onChange={(e) => setForm({ ...form, [field]: e.target.value })} required={field === "name" || field === "email"} /></label>)}<div className="dialog-actions"><button type="button" onClick={() => setAdding(false)}>Cancel</button><button className="workspace-primary">Save contact</button></div></form></div>}</section>;
}

export function NotificationsView() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function loadNotifications() {
      try {
        const items = await apiRequest("/notifications/");
        if (mounted) setNotifications(items);
      } catch (error) {
        console.error("Failed to load notifications:", error);
      } finally {
        if (mounted) setLoading(false);
      }
    }

    loadNotifications();
    const interval = window.setInterval(loadNotifications, 30000);

    return () => {
      mounted = false;
      window.clearInterval(interval);
    };
  }, []);

  const markRead = async (notification) => {
    if (notification.is_read) return;
    await apiRequest(`/notifications/${notification.id}/read`, { method: "PATCH" });
    setNotifications((items) =>
      items.map((item) => item.id === notification.id ? { ...item, is_read: true } : item)
    );
  };

  const markAllRead = async () => {
    await apiRequest("/notifications/read-all", { method: "PATCH" });
    setNotifications((items) => items.map((item) => ({ ...item, is_read: true })));
  };

  return <section className="workspace-view"><header className="workspace-header"><div><span className="page-eyebrow">ACTIVITY CENTER</span><h2>Notifications</h2><p>Due-date reminders and items requiring attention.</p></div>{notifications.some((item) => !item.is_read) && <button className="workspace-primary" onClick={markAllRead}>Mark all read</button>}</header><div className="notification-list">{loading ? <div className="workspace-empty"><p>Loading notifications...</p></div> : notifications.length ? notifications.map((notice) => <article className={`notice ${!notice.is_read ? "notice-urgent" : ""}`} key={notice.id} onClick={() => markRead(notice)}><Bell size={19} /><div><h3>{notice.title}</h3><p>{notice.message}</p><small>{notice.created_at ? new Date(notice.created_at).toLocaleString() : ""}</small></div><span>{notice.is_read ? "Read" : "New"}</span></article>) : <div className="workspace-empty"><Bell size={28} /><h3>You’re all caught up</h3><p>New reminder activity will appear here.</p></div>}</div></section>;
}

export function ProfileView({ user }) {
  const name = user.full_name || "Workspace User"; const [saved, setSaved] = useState(false);
  return <section className="workspace-view"><header className="workspace-header"><div><span className="page-eyebrow">ACCOUNT</span><h2>My Profile</h2><p>Personal information and workspace preferences.</p></div></header><div className="profile-page"><div className="profile-identity"><div className="profile-avatar-large">{name[0]}</div><h3>{name}</h3><p>{user.email || "workspace.user@opstrack.example"}</p><span>Operations workspace member</span></div><form className="profile-form" onSubmit={(e) => { e.preventDefault(); setSaved(true); }}><h3>Personal information</h3><label>Full name<input defaultValue={name} /></label><label>Work email<input type="email" defaultValue={user.email || "workspace.user@opstrack.example"} /></label><label>Job title<input defaultValue="Operations Specialist" /></label><label>Calendar preference<select defaultValue="Week starts Monday"><option>Week starts Monday</option><option>Week starts Sunday</option></select></label><button className="workspace-primary">Save changes</button>{saved && <p className="save-note">Changes saved in this prototype.</p>}</form></div></section>;
}
