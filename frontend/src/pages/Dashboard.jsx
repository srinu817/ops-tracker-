
// import { useEffect, useState } from "react";
// import { apiRequest } from "../services/api";
// import {
//   LayoutDashboard,
//   CalendarDays,
//   ClipboardList,
//   Clock,
//   Mail,
//   ChartColumn,
//   Settings,
//   Search,
//   Bell,
//   Menu,
//   ChevronDown,
//   Plus,
//   AlertCircle,
//   CheckCircle2,
//   X,
//   ArrowRight,
//   UserCircle,
//   LogOut,
//   Users,
//   UserRound,
// } from "lucide-react";

// import "../styles/dashboard.css";
// import CalendarView from "../components/CalendarView";
// import "../styles/calendar.css";
// import RecordsView from "../components/RecordsView";
// import "../styles/records.css";
// import FollowUpsView from "../components/FollowUpsView";
// import "../styles/followups.css";
// import EmailsView from "../components/EmailsView";
// import "../styles/emails.css";
// import ReportsView from "../components/ReportsView";
// import "../styles/reports.css";
// import SettingsView from "../components/SettingsView";
// import { NotificationsView, ProfileView } from "../components/WorkspaceViews";
// import ContactsView from "../components/ContactsView";
// import "../styles/workspace.css";
// import { useOpsTrack } from "../context/OpsTrackContext";

// const navigation = [
//   { label: "Dashboard", icon: LayoutDashboard },
//   { label: "Calendar", icon: CalendarDays },
//   { label: "Records", icon: ClipboardList },
//   { label: "Patches", icon: ClipboardList },
//   { label: "Issues", icon: AlertCircle },
//   { label: "Follow-ups", icon: Clock },
//   { label: "Contacts", icon: Users },
//   { label: "Emails", icon: Mail },
//   { label: "Reports", icon: ChartColumn },
//   { label: "Notifications", icon: Bell },
//   { label: "My Profile", icon: UserRound },
//   { label: "Settings", icon: Settings },
// ];

// function getLocalDate() {
//   const date = new Date();
//   const year = date.getFullYear();
//   const month = String(date.getMonth() + 1).padStart(2, "0");
//   const day = String(date.getDate()).padStart(2, "0");
//   return `${year}-${month}-${day}`;
// }

// function Dashboard() {
//   const {
//     records = [],
//     followUps = [],
//     addRecord,
//     getNextRecordId,
//     openRecord,
//   } = useOpsTrack();

//   const [activePage, setActivePage] = useState("Dashboard");
//   const [sidebarOpen, setSidebarOpen] = useState(false);
//   const [createModalOpen, setCreateModalOpen] = useState(false);
//   const [searchValue, setSearchValue] = useState("");
//   const [notificationOpen, setNotificationOpen] = useState(false);
//   const [notifications, setNotifications] = useState([]);

//   useEffect(() => {
//     let mounted = true;

//     async function loadNotifications() {
//       try {
//         const items = await apiRequest("/notifications/");
//         if (mounted) setNotifications(items);
//       } catch (error) {
//         console.error("Failed to load notifications:", error);
//       }
//     }

//     loadNotifications();
//     const interval = window.setInterval(loadNotifications, 30000);
//     return () => {
//       mounted = false;
//       window.clearInterval(interval);
//     };
//   }, []);

//   // Profile state
//   const [profileMenuOpen, setProfileMenuOpen] = useState(false);
//   const [profileOpen, setProfileOpen] = useState(false);
//   const [profileData, setProfileData] = useState(null);
//   const [profileLoading, setProfileLoading] = useState(false);
//   const [profileError, setProfileError] = useState("");

//   const [createForm, setCreateForm] = useState({
//     title: "",
//     type: "Task",
//     priority: "Medium",
//     dueDate: "",
//     description: "",
//   });

//   const user = (() => {
//     try {
//       return JSON.parse(localStorage.getItem("user") || "{}");
//     } catch {
//       return {};
//     }
//   })();

//   const displayName = user.full_name || "User";
//   const avatarLetter = displayName.charAt(0).toUpperCase();
//   const today = getLocalDate();

//   const openRecords = records.filter(
//     (item) => !["Completed", "Cancelled"].includes(item.status)
//   );

//   const dueTodayRecords = records.filter(
//     (item) =>
//       (item.extendedDueDate || item.dueDate) === today &&
//       !["Completed", "Cancelled"].includes(item.status)
//   );

//   const overdueRecords = records.filter(
//     (item) =>
//       (item.extendedDueDate || item.dueDate) &&
//       (item.extendedDueDate || item.dueDate) < today &&
//       !["Completed", "Cancelled"].includes(item.status)
//   );

//   const todayFollowUps = followUps.filter(
//     (item) =>
//       item.dueDate === today &&
//       item.status !== "Completed" &&
//       item.status !== "Cancelled"
//   );

//   const overdueFollowUps = followUps.filter(
//     (item) =>
//       item.dueDate &&
//       item.dueDate < today &&
//       item.status !== "Completed" &&
//       item.status !== "Cancelled"
//   );

//   const allOverdueItems = [
//     ...overdueRecords.map((item) => ({
//       ...item,
//       itemType: "Record",
//     })),
//     ...overdueFollowUps.map((item) => ({
//       ...item,
//       itemType: "Follow-up",
//     })),
//   ];

//   const recentRecords = [...records]
//     .sort(
//       (a, b) =>
//         new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
//     )
//     .slice(0, 5);

//   const dashboardCards = [
//     {
//       label: "Total Records",
//       value: records.length,
//       description: "All tracked work items",
//       icon: ClipboardList,
//       className: "overview-indigo",
//     },
//     {
//       label: "Open Records",
//       value: openRecords.length,
//       description: "Records awaiting completion",
//       icon: ClipboardList,
//       className: "overview-teal",
//     },
//     {
//       label: "Due Today",
//       value: dueTodayRecords.length + todayFollowUps.length,
//       description: "Records and follow-ups due today",
//       icon: CalendarDays,
//       className: "overview-amber",
//     },
//     {
//       label: "Overdue",
//       value: overdueRecords.length + overdueFollowUps.length,
//       description: "Items past their due date",
//       icon: AlertCircle,
//       className: "overview-red",
//     },
//   ];

//   function navigateTo(page) {
//     setActivePage(page);
//     setSidebarOpen(false);
//     setNotificationOpen(false);
//     setProfileMenuOpen(false);
//   }

//   function openCreateModal() {
//     setCreateForm({
//       title: "",
//       type: "Task",
//       priority: "Medium",
//       dueDate: "",
//       description: "",
//     });
//     setCreateModalOpen(true);
//   }

//   function handleCreateChange(e) {
//     const { name, value } = e.target;
//     setCreateForm((prev) => ({ ...prev, [name]: value }));
//   }

//   async function handleCreateSubmit(e) {
//     e.preventDefault();

//     const newRecord = {
//       id: getNextRecordId(createForm.type),
//       title: createForm.title.trim(),
//       type: createForm.type,
//       status: "Open",
//       priority: createForm.priority,
//       dueDate: createForm.dueDate,
//       description: createForm.description.trim(),
//       assignedTo: "",
//       team: "",
//       contactPerson: "",
//       contactEmail: "",
//       nextAction: "",
//       updates: [],
//       createdAt: new Date().toISOString(),
//     };

//     try { await addRecord(newRecord); setCreateModalOpen(false); setActivePage("Records"); }
//     catch (error) { window.alert(error.message || "Record could not be saved."); }
//   }

//   function handleSearchSubmit(e) {
//     e.preventDefault();
//     navigateTo("Records");
//   }

//   // Fetch profile from backend
//   async function handleProfileOpen() {
//     setProfileMenuOpen(false);
//     setProfileOpen(true);
//     setProfileLoading(true);
//     setProfileError("");
//     setProfileData(null);

//     try {
//       const data = await apiRequest("/api/auth/me");
//       setProfileData(data);
//     } catch (error) {
//       setProfileError(error.message || "Unable to load profile.");
//     } finally {
//       setProfileLoading(false);
//     }
//   }

//   // Logout
//   function handleLogout() {
//     if (!window.confirm("Log out of OpsTrack?")) return;
//     localStorage.removeItem("access_token");
//     localStorage.removeItem("user");
//     localStorage.removeItem("opstrack_token");
//     localStorage.removeItem("opstrack_user");

//     window.location.href = "/login";
//   }

//   function toggleProfileMenu() {
//     setProfileMenuOpen((prev) => !prev);
//   }

//   const pageDescription = {
//     Dashboard: "Your operations overview and work activity.",
//     Calendar: "Schedule, track and manage operational activities.",
//     Records: "Manage patches, issues and tasks.",
//     "Follow-ups": "Track scheduled follow-ups and pending actions.",
//     Emails: "Manage operational email communications.",
//     Reports: "Review operational reports and performance.",
//     Settings: "Configure your workspace.",
//     Contacts: "Manage the people and teams connected to your work.",
//     Notifications: "Review activity that needs your attention.",
//     "My Profile": "Manage your workspace preferences.",
//   };
//   void pageDescription;

//   return (
//     <div className="ops-layout">
//       {sidebarOpen && (
//         <div
//           className="sidebar-overlay"
//           onClick={() => setSidebarOpen(false)}
//         />
//       )}

//       <aside className={`ops-sidebar ${sidebarOpen ? "open" : ""}`}>
//         <div className="ops-brand">
//           <div className="brand-icon">O</div>

//           <div className="brand-text">
//             <h2>OpsTrack</h2>
//             <span>Operations Workspace</span>
//           </div>

//           <button
//             type="button"
//             className="sidebar-close"
//             aria-label="Close sidebar"
//             onClick={() => setSidebarOpen(false)}
//           >
//             <X size={18} />
//           </button>
//         </div>

//         <div className="sidebar-section-label">WORKSPACE</div>

//         <nav className="ops-navigation">
//           {navigation.map((item) => {
//             const Icon = item.icon;

//             return (
//               <button
//                 type="button"
//                 key={item.label}
//                 className={`nav-item ${
//                   activePage === item.label ? "active" : ""
//                 }`}
//                 onClick={() => navigateTo(item.label)}
//               >
//                 <Icon size={18} />
//                 <span>{item.label}</span>
//               </button>
//             );
//           })}
//           <button type="button" className="nav-item nav-logout" onClick={handleLogout}>
//             <LogOut size={18} />
//             <span>Logout</span>
//           </button>
//         </nav>

//         <div className="sidebar-bottom sidebar-bottom-hidden">
//           <div className="sidebar-help">
//             <div className="help-icon">
//               <AlertCircle size={18} />
//             </div>

//             <div>
//               <strong>Stay on track</strong>
//               <p>Keep your tasks and follow-ups organized.</p>
//             </div>
//           </div>

//           {/* Sidebar profile menu */}
//           <div className="profile-menu-wrapper">
//             <button
//               type="button"
//               className="sidebar-user profile-trigger"
//               onClick={toggleProfileMenu}
//             >
//               <div className="user-avatar">{avatarLetter}</div>

//               <div className="user-info">
//                 <strong>{displayName}</strong>
//                 <span>{user.email || "Workspace user"}</span>
//               </div>

//               <ChevronDown size={16} />
//             </button>

//             {profileMenuOpen && (
//               <div className="profile-dropdown">
//                 <button
//                   type="button"
//                   onClick={handleProfileOpen}
//                 >
//                   <UserCircle size={17} />
//                   <span>My Profile</span>
//                 </button>

//                 <button
//                   type="button"
//                   onClick={handleLogout}
//                   className="profile-logout-option"
//                 >
//                   <LogOut size={17} />
//                   <span>Logout</span>
//                 </button>
//               </div>
//             )}
//           </div>
//         </div>
//       </aside>

//       <main className="ops-main">
//         <header className="ops-topbar">
//           <button
//             type="button"
//             className="menu-toggle"
//             aria-label="Open sidebar"
//             onClick={() => setSidebarOpen(true)}
//           >
//             <Menu size={21} />
//           </button>

//           <form className="topbar-search" onSubmit={handleSearchSubmit}>
//             <Search size={17} />

//             <input
//               value={searchValue}
//               onChange={(e) => setSearchValue(e.target.value)}
//               placeholder="Search records..."
//               aria-label="Search records"
//             />

//             {searchValue && (
//               <button
//                 type="button"
//                 className="search-clear"
//                 aria-label="Clear search"
//                 onClick={() => setSearchValue("")}
//               >
//                 <X size={15} />
//               </button>
//             )}
//           </form>

//           <div className="topbar-actions">
//             <div className="notification-wrapper">
//               <button
//                 type="button"
//                 className="notification-button"
//                 aria-label="Notifications"
//                 onClick={() => setNotificationOpen((prev) => !prev)}
//               >
//                 <Bell size={19} />
//                 {notifications.some((item) => !item.is_read) && (
//                   <span className="notification-badge">
//                     {notifications.filter((item) => !item.is_read).length}
//                   </span>
//                 )}
//               </button>

//               {notificationOpen && (
//                 <div className="notification-dropdown">
//                   <div className="notification-dropdown-header">
//                     <strong>Notifications</strong>
//                     <button
//                       type="button"
//                       onClick={() => setNotificationOpen(false)}
//                     >
//                       <X size={16} />
//                     </button>
//                   </div>

//                   {notifications.length ? (
//                     <div className="notification-dropdown-list">
//                       {notifications.slice(0, 8).map((item) => (
//                         <button
//                           type="button"
//                           className={`notification-dropdown-item${item.is_read ? "" : " unread"}`}
//                           key={item.id}
//                           onClick={async () => {
//                             if (!item.is_read) {
//                               await apiRequest(`/notifications/${item.id}/read`, { method: "PATCH" });
//                               setNotifications((current) =>
//                                 current.map((notice) =>
//                                   notice.id === item.id ? { ...notice, is_read: true } : notice
//                                 )
//                               );
//                             }
//                             setNotificationOpen(false);
//                           }}
//                         >
//                           <strong>{item.title}</strong>
//                           <p>{item.message}</p>
//                         </button>
//                       ))}
//                     </div>
//                   ) : (
//                     <div className="notification-empty">
//                       <Bell size={23} />
//                       <p>No notifications available.</p>
//                     </div>
//                   )}
//                 </div>
//               )}
//             </div>

//             {/* Topbar profile menu */}
//             <div className="profile-menu-wrapper">
//               <button
//                 type="button"
//                 className="topbar-avatar profile-trigger"
//                 aria-label="Open profile menu"
//                 onClick={toggleProfileMenu}
//               >
//                 {avatarLetter}
//               </button>

//               {profileMenuOpen && (
//                 <div className="profile-dropdown profile-dropdown-topbar">
//                   <div className="profile-dropdown-user">
//                     <strong>{displayName}</strong>
//                     <span>{user.email || "Workspace user"}</span>
//                   </div>

//                   <button
//                     type="button"
//                     onClick={handleProfileOpen}
//                   >
//                     <UserCircle size={17} />
//                     <span>My Profile</span>
//                   </button>

//                   <button
//                     type="button"
//                     onClick={handleLogout}
//                     className="profile-logout-option"
//                   >
//                     <LogOut size={17} />
//                     <span>Logout</span>
//                   </button>
//                 </div>
//               )}
//             </div>
//           </div>
//         </header>

//         <div className="dashboard-content">
//           {/* Dashboard owns its page heading. Other modules own their headers. */}
//           {activePage === "Dashboard" && (
//             <div className="page-heading">
//               <div>
//                 <span className="page-eyebrow">OPERATIONS FOLLOW-UP COMMAND CENTER</span>
//                 <h1>Operations Follow-up Command Center</h1>
//                 <p>Centralized daily tracker for tasks, security patches, production issues, and stakeholder responses.</p>
//               </div>
//               <div className="command-actions">
//                 <button type="button" onClick={openCreateModal}>Create Task</button>
//                 <button type="button" onClick={openCreateModal}>Create Issue</button>
//                 <button type="button" onClick={openCreateModal}>Create Patch</button>
//                 <button type="button" onClick={() => navigateTo("Follow-ups")}>Schedule Follow-up</button>
//                 <button type="button" className="command-email" onClick={() => navigateTo("Emails")}>Send Email</button>
//               </div>
//             </div>
//           )}

//           {/* DASHBOARD */}
//           {activePage === "Dashboard" && (
//             <div className="dashboard-overview">
//               <section className="stats-grid">
//                 {dashboardCards.map((card) => {
//                   const Icon = card.icon;

//                   return (
//                     <div className="stat-card" key={card.label}>
//                       <div className="stat-card-top">
//                         <span>{card.label}</span>

//                         <div className={`stat-icon ${card.className}`}>
//                           <Icon size={19} />
//                         </div>
//                       </div>

//                       <div className="stat-value-placeholder">
//                         {card.value}
//                       </div>

//                       <p>{card.description}</p>
//                     </div>
//                   );
//                 })}
//               </section>

//               <section className="dashboard-grid">
//                 {/* TODAY'S FOLLOW-UPS */}
//                 <div className="dashboard-panel">
//                   <div className="panel-header">
//                     <div>
//                       <h3>Today's Follow-ups</h3>
//                       <p>Scheduled actions for today</p>
//                     </div>

//                     <button
//                       type="button"
//                       className="text-button"
//                       onClick={() => navigateTo("Follow-ups")}
//                     >
//                       View all <ArrowRight size={14} />
//                     </button>
//                   </div>

//                   {todayFollowUps.length === 0 ? (
//                     <div className="empty-state">
//                       <div className="empty-state-icon empty-indigo">
//                         <CalendarDays size={25} />
//                       </div>

//                       <h4>No follow-ups for today</h4>

//                       <p>
//                         Follow-ups scheduled for today will appear here.
//                       </p>
//                     </div>
//                   ) : (
//                     <div className="dashboard-list">
//                       {todayFollowUps.slice(0, 5).map((item) => (
//                         <div className="dashboard-list-item" key={item.id}>
//                           <div className="dashboard-list-icon">
//                             <Clock size={17} />
//                           </div>

//                           <div className="dashboard-list-info">
//                             <strong>{item.title}</strong>
//                             <span>
//                               {item.recordId || "Unlinked"} ·{" "}
//                               {item.priority || "No priority"}
//                             </span>
//                           </div>
//                         </div>
//                       ))}
//                     </div>
//                   )}
//                 </div>

//                 {/* OVERDUE ITEMS */}
//                 <div className="dashboard-panel">
//                   <div className="panel-header">
//                     <div>
//                       <h3>Overdue Items</h3>
//                       <p>Items requiring attention</p>
//                     </div>

//                     <button
//                       type="button"
//                       className="text-button"
//                       onClick={() => navigateTo("Follow-ups")}
//                     >
//                       View all <ArrowRight size={14} />
//                     </button>
//                   </div>

//                   {allOverdueItems.length === 0 ? (
//                     <div className="empty-state">
//                       <div className="empty-state-icon empty-red">
//                         <AlertCircle size={25} />
//                       </div>

//                       <h4>No overdue items</h4>

//                       <p>Items past their due date will appear here.</p>
//                     </div>
//                   ) : (
//                     <div className="dashboard-list">
//                       {allOverdueItems.slice(0, 5).map((item, index) => (
//                         <div
//                           className="dashboard-list-item"
//                           key={`${item.itemType}-${item.id}-${index}`}
//                         >
//                           <div className="dashboard-list-icon overdue-list-icon">
//                             <AlertCircle size={17} />
//                           </div>

//                           <div className="dashboard-list-info">
//                             <strong>{item.title}</strong>
//                             <span>
//                               {item.itemType} · Due {item.dueDate}
//                             </span>
//                           </div>
//                         </div>
//                       ))}
//                     </div>
//                   )}
//                 </div>

//                 {/* RECENT ACTIVITY */}
//                 <div className="dashboard-panel recent-panel">
//                   <div className="panel-header">
//                     <div>
//                       <h3>Recent Activity</h3>
//                       <p>Latest created records</p>
//                     </div>

//                     <button
//                       type="button"
//                       className="text-button"
//                       onClick={() => navigateTo("Records")}
//                     >
//                       View records <ArrowRight size={14} />
//                     </button>
//                   </div>

//                   {recentRecords.length === 0 ? (
//                     <div className="empty-state recent-empty">
//                       <div className="empty-state-icon empty-green">
//                         <CheckCircle2 size={25} />
//                       </div>

//                       <h4>No recent activity</h4>

//                       <p>Created records will appear here.</p>
//                     </div>
//                   ) : (
//                     <div className="dashboard-list">
//                       {recentRecords.map((item) => (
//                         <div className="dashboard-list-item" key={item.id}>
//                           <div className="dashboard-list-icon recent-list-icon">
//                             <ClipboardList size={17} />
//                           </div>

//                           <div className="dashboard-list-info">
//                             <strong>{item.title}</strong>
//                             <span>
//                               {item.type} · {item.status} · {item.id}
//                             </span>
//                           </div>
//                         </div>
//                       ))}
//                     </div>
//                   )}
//                 </div>

//                 {/* QUICK ACTIONS */}
//                 <div className="dashboard-panel quick-actions-panel">
//                   <div className="panel-header">
//                     <div>
//                       <h3>Quick Actions</h3>
//                       <p>Navigate to commonly used areas</p>
//                     </div>
//                   </div>

//                   <div className="quick-actions-list">
//                     <button
//                       type="button"
//                       className="quick-action"
//                       onClick={openCreateModal}
//                     >
//                       <div className="quick-action-icon quick-indigo">
//                         <Plus size={19} />
//                       </div>

//                       <div>
//                         <strong>Create Record</strong>
//                         <span>Start tracking a new item</span>
//                       </div>

//                       <ArrowRight size={16} />
//                     </button>

//                     <button
//                       type="button"
//                       className="quick-action"
//                       onClick={() => navigateTo("Calendar")}
//                     >
//                       <div className="quick-action-icon quick-blue">
//                         <CalendarDays size={19} />
//                       </div>

//                       <div>
//                         <strong>Open Calendar</strong>
//                         <span>View scheduled work</span>
//                       </div>

//                       <ArrowRight size={16} />
//                     </button>

//                     <button
//                       type="button"
//                       className="quick-action"
//                       onClick={() => navigateTo("Follow-ups")}
//                     >
//                       <div className="quick-action-icon quick-amber">
//                         <Clock size={19} />
//                       </div>

//                       <div>
//                         <strong>Follow-ups</strong>
//                         <span>Review pending actions</span>
//                       </div>

//                       <ArrowRight size={16} />
//                     </button>

//                     <button
//                       type="button"
//                       className="quick-action"
//                       onClick={() => navigateTo("Reports")}
//                     >
//                       <div className="quick-action-icon quick-teal">
//                         <ChartColumn size={19} />
//                       </div>

//                       <div>
//                         <strong>Reports</strong>
//                         <span>Open reports workspace</span>
//                       </div>

//                       <ArrowRight size={16} />
//                     </button>
//                   </div>
//                 </div>
//               </section>

//               <section className="dashboard-bottom-note">
//                 <div className="bottom-note-icon">
//                   <AlertCircle size={18} />
//                 </div>

//                 <div>
//                   <strong>Persisted workspace data</strong>
//                   <p>
//                     Dashboard information is loaded from your authenticated
//                     OpsTrack backend workspace.
//                   </p>
//                 </div>
//               </section>
//             </div>
//           )}

//           {/* MODULES */}
//           {activePage === "Calendar" && <CalendarView onOpenRecord={(id) => { openRecord(id); navigateTo("Records"); }} />}
//           {activePage === "Records" && <RecordsView />}
//           {activePage === "Patches" && <RecordsView initialType="Patch" title="Patches" />}
//           {activePage === "Issues" && <RecordsView initialType="Issue" title="Issues" />}
//           {activePage === "Follow-ups" && <FollowUpsView />}
//           {activePage === "Contacts" && <ContactsView />}
//           {activePage === "Emails" && <EmailsView />}
//           {activePage === "Reports" && <ReportsView />}
//           {activePage === "Notifications" && <NotificationsView />}
//           {activePage === "My Profile" && <ProfileView user={user} />}
//           {activePage === "Settings" && <SettingsView />}
//         </div>
//       </main>

//       {/* CREATE RECORD MODAL */}
//       {createModalOpen && (
//         <div
//           className="dashboard-modal-overlay"
//           onClick={() => setCreateModalOpen(false)}
//         >
//           <div
//             className="dashboard-modal"
//             onClick={(e) => e.stopPropagation()}
//           >
//             <div className="dashboard-modal-header">
//               <div>
//                 <h3>Create Record</h3>
//                 <p>Enter the initial details of your record.</p>
//               </div>

//               <button
//                 type="button"
//                 className="dashboard-modal-close"
//                 onClick={() => setCreateModalOpen(false)}
//               >
//                 <X size={20} />
//               </button>
//             </div>

//             <form onSubmit={handleCreateSubmit}>
//               <div className="dashboard-form-group">
//                 <label htmlFor="dashboard-record-title">Title *</label>

//                 <input
//                   id="dashboard-record-title"
//                   name="title"
//                   value={createForm.title}
//                   onChange={handleCreateChange}
//                   placeholder="Enter record title"
//                   required
//                 />
//               </div>

//               <div className="dashboard-form-row">
//                 <div className="dashboard-form-group">
//                   <label htmlFor="dashboard-record-type">Type</label>

//                   <select
//                     id="dashboard-record-type"
//                     name="type"
//                     value={createForm.type}
//                     onChange={handleCreateChange}
//                   >
//                     <option>Task</option>
//                     <option>Patch</option>
//                     <option>Issue</option>
//                   </select>
//                 </div>

//                 <div className="dashboard-form-group">
//                   <label htmlFor="dashboard-record-priority">Priority</label>

//                   <select
//                     id="dashboard-record-priority"
//                     name="priority"
//                     value={createForm.priority}
//                     onChange={handleCreateChange}
//                   >
//                     <option>Critical</option>
//                     <option>High</option>
//                     <option>Medium</option>
//                     <option>Low</option>
//                   </select>
//                 </div>
//               </div>

//               <div className="dashboard-form-group">
//                 <label htmlFor="dashboard-record-date">Due Date</label>

//                 <input
//                   id="dashboard-record-date"
//                   type="date"
//                   name="dueDate"
//                   value={createForm.dueDate}
//                   onChange={handleCreateChange}
//                 />
//               </div>

//               <div className="dashboard-form-group">
//                 <label htmlFor="dashboard-record-description">
//                   Description
//                 </label>

//                 <textarea
//                   id="dashboard-record-description"
//                   name="description"
//                   value={createForm.description}
//                   onChange={handleCreateChange}
//                   placeholder="Additional details..."
//                   rows={3}
//                 />
//               </div>

//               <div className="dashboard-modal-footer">
//                 <button
//                   type="button"
//                   className="dashboard-cancel-button"
//                   onClick={() => setCreateModalOpen(false)}
//                 >
//                   Cancel
//                 </button>

//                 <button type="submit" className="create-button">
//                   Save Record
//                 </button>
//               </div>
//             </form>
//           </div>
//         </div>
//       )}

//       {/* PROFILE MODAL */}
//       {profileOpen && (
//         <div
//           className="dashboard-modal-overlay"
//           onClick={() => setProfileOpen(false)}
//         >
//           <div
//             className="dashboard-modal"
//             onClick={(e) => e.stopPropagation()}
//           >
//             <div className="dashboard-modal-header">
//               <div>
//                 <h3>My Profile</h3>
//                 <p>Your account information</p>
//               </div>

//               <button
//                 type="button"
//                 className="dashboard-modal-close"
//                 onClick={() => setProfileOpen(false)}
//               >
//                 <X size={20} />
//               </button>
//             </div>

//             {profileLoading && (
//               <div className="profile-loading">
//                 Loading profile...
//               </div>
//             )}

//             {profileError && (
//               <div className="profile-error">
//                 <AlertCircle size={18} />
//                 <p>{profileError}</p>
//               </div>
//             )}

//             {profileData && (
//               <div className="profile-details">
//                 <div className="profile-large-avatar">
//                   {(profileData.full_name || "U")
//                     .charAt(0)
//                     .toUpperCase()}
//                 </div>

//                 <div className="profile-detail-row">
//                   <label>Full Name</label>
//                   <strong>
//                     {profileData.full_name || "Not available"}
//                   </strong>
//                 </div>

//                 <div className="profile-detail-row">
//                   <label>Email</label>
//                   <strong>
//                     {profileData.email || "Not available"}
//                   </strong>
//                 </div>

//                 {profileData.id !== undefined && (
//                   <div className="profile-detail-row">
//                     <label>User ID</label>
//                     <strong>{profileData.id}</strong>
//                   </div>
//                 )}

//                 {profileData.is_active !== undefined && (
//                   <div className="profile-detail-row">
//                     <label>Account Status</label>
//                     <strong>
//                       {profileData.is_active ? "Active" : "Inactive"}
//                     </strong>
//                   </div>
//                 )}
//               </div>
//             )}

//             <div className="dashboard-modal-footer">
//               <button
//                 type="button"
//                 className="dashboard-cancel-button"
//                 onClick={() => setProfileOpen(false)}
//               >
//                 Close
//               </button>

//               <button
//                 type="button"
//                 className="create-button"
//                 onClick={handleLogout}
//               >
//                 <LogOut size={17} />
//                 Logout
//               </button>
//             </div>
//           </div>
//         </div>
//       )}
//     </div>
//   );
// }

// export default Dashboard;




import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { apiRequest } from "../services/api";
import {
  LayoutDashboard,
  CalendarDays,
  ClipboardList,
  Clock,
  Mail,
  ChartColumn,
  Settings,
  Search,
  Bell,
  Menu,
  ChevronDown,
  AlertCircle,
  CheckCircle2,
  X,
  ArrowRight,
  UserCircle,
  LogOut,
  Users,
  UserRound,
} from "lucide-react";

import "../styles/dashboard.css";
import CalendarView from "../components/CalendarView";
import "../styles/calendar.css";
import RecordsView from "../components/RecordsView";
import "../styles/records.css";
import TodosView from "../components/TodosView";
import FollowUpsView from "../components/FollowUpsView";
import "../styles/followups.css";
import EmailsView from "../components/EmailsView";
import "../styles/emails.css";
import ReportsView from "../components/ReportsView";
import "../styles/reports.css";
import SettingsView from "../components/SettingsView";
import { AdminUsersView, NotificationsView, ProfileView } from "../components/WorkspaceViews";
import ContactsView from "../components/ContactsView";
import "../styles/workspace.css";
import { useOpsTrack } from "../context/OpsTrackContext";
import { formatDate } from "../utils/dateFormat";

const navigation = [
  { label: "Dashboard", icon: LayoutDashboard },
  { label: "Calendar", icon: CalendarDays },
  { label: "Records", icon: ClipboardList },
  { label: "Todos", icon: CheckCircle2 },
  { label: "Issues", icon: AlertCircle },
  { label: "Follow-ups", icon: Clock },
  { label: "Contacts", icon: Users },
  { label: "Emails", icon: Mail },
  { label: "Reports", icon: ChartColumn },
  { label: "Notifications", icon: Bell },
  { label: "My Profile", icon: UserRound },
  { label: "User Management", icon: Users },
  { label: "Settings", icon: Settings },
];

function getLocalDate() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatActivityTime(value) {
  if (!value) return "—";

  const timestamp = new Date(value);
  if (Number.isNaN(timestamp.getTime())) return "—";

  const seconds = Math.round((timestamp.getTime() - Date.now()) / 1000);
  const absoluteSeconds = Math.abs(seconds);
  const relativeTime = new Intl.RelativeTimeFormat(undefined, {
    numeric: "auto",
  });

  if (absoluteSeconds < 60) return "Just now";
  if (absoluteSeconds < 3600) {
    return relativeTime.format(Math.round(seconds / 60), "minute");
  }
  if (absoluteSeconds < 86400) {
    return relativeTime.format(Math.round(seconds / 3600), "hour");
  }
  if (absoluteSeconds < 604800) {
    return relativeTime.format(Math.round(seconds / 86400), "day");
  }

  return formatDate(timestamp);
}

function Dashboard() {
  const {
    records = [],
    followUps = [],
    openRecord,
  } = useOpsTrack();

  const [searchParams, setSearchParams] = useSearchParams();
  const [activePage, setActivePage] = useState(() => {
    const view = searchParams.get("view");
    if (view === "users") return "User Management";
    if (view === "notifications") return "Notifications";
    return "Dashboard";
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [notificationError, setNotificationError] = useState("");
  const requestedRecordId = searchParams.get("recordId");
  const deepLinkedRecord = requestedRecordId
    ? records.find(
        (item) =>
          String(item.backendId) === requestedRecordId ||
          String(item.id) === requestedRecordId
      )
    : null;
  const activeView = deepLinkedRecord ? "Records" : activePage;

  useEffect(() => {
    if (deepLinkedRecord) openRecord(deepLinkedRecord.id);
  }, [deepLinkedRecord, openRecord]);

  useEffect(() => {
    let mounted = true;

    async function loadNotifications() {
      try {
        const items = await apiRequest("/notifications/");
        if (mounted) {
          setNotifications(Array.isArray(items) ? items : []);
          setNotificationError("");
        }
      } catch (error) {
        console.error("Failed to load notifications:", error);
        if (mounted) {
          setNotificationError(error.message);
        }
      }
    }

    loadNotifications();
    const handlePushMessage = (event) => {
      if (event.data?.type === "opstrack-push") loadNotifications();
    };
    const handleNotificationUpdate = () => loadNotifications();
    navigator.serviceWorker?.addEventListener("message", handlePushMessage);
    window.addEventListener("opstrack-notifications-updated", handleNotificationUpdate);
    const interval = window.setInterval(loadNotifications, 30000);

    return () => {
      mounted = false;
      navigator.serviceWorker?.removeEventListener("message", handlePushMessage);
      window.removeEventListener("opstrack-notifications-updated", handleNotificationUpdate);
      window.clearInterval(interval);
    };
  }, []);

  // Profile state
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileData, setProfileData] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState("");

  const user = (() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  })();

  const displayName = user.full_name || "User";
  const avatarLetter = displayName.charAt(0).toUpperCase();
  const today = getLocalDate();
  const currentDate = formatDate(new Date());

  const openRecords = records.filter(
    (item) => !["Completed", "Closed", "Cancelled"].includes(item.status)
  );

  const dueTodayRecords = records.filter(
    (item) =>
      (item.extendedDueDate || item.dueDate) === today &&
      !["Completed", "Closed", "Cancelled"].includes(item.status)
  );

  const overdueRecords = records.filter(
    (item) =>
      (item.extendedDueDate || item.dueDate) &&
      (item.extendedDueDate || item.dueDate) < today &&
    !["Completed", "Closed", "Cancelled"].includes(item.status)
  );

  const todayFollowUps = followUps.filter(
    (item) =>
      item.dueDate === today &&
      item.status !== "Completed" &&
      item.status !== "Cancelled"
  );

  const overdueFollowUps = followUps.filter(
    (item) =>
      item.dueDate &&
      item.dueDate < today &&
      item.status !== "Completed" &&
      item.status !== "Cancelled"
  );

  const allOverdueItems = [
    ...overdueRecords.map((item) => ({
      ...item,
      itemType: "Record",
    })),
    ...overdueFollowUps.map((item) => ({
      ...item,
      itemType: "Follow-up",
    })),
  ];

  const recentRecords = [...records]
    .sort(
      (a, b) =>
        new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
    )
    .slice(0, 5);

  const dashboardCards = [
    {
      label: "Total Records",
      value: records.length,
      description: "All tracked work items",
      icon: ClipboardList,
      className: "overview-blue",
    },
    {
      label: "Open Records",
      value: openRecords.length,
      description: "Records awaiting completion",
      icon: CheckCircle2,
      className: "overview-green",
    },
    {
      label: "Due Today",
      value: dueTodayRecords.length + todayFollowUps.length,
      description: "Records and follow-ups due today",
      icon: CalendarDays,
      className: "overview-orange",
    },
    {
      label: "Overdue",
      value: overdueRecords.length + overdueFollowUps.length,
      description: "Items past their due date",
      icon: AlertCircle,
      className: "overview-purple",
    },
  ];

  function navigateTo(page) {
    setActivePage(page);
    if (searchParams.has("recordId")) {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          next.delete("recordId");
          return next;
        },
        { replace: true }
      );
    }
    setSidebarOpen(false);
    setNotificationOpen(false);
    setProfileMenuOpen(false);
  }

  function openNotificationRecord(recordId) {
    if (!recordId) {
      setActivePage("Notifications");
      setSearchParams({ view: "notifications" });
      setSidebarOpen(false);
      setNotificationOpen(false);
      setProfileMenuOpen(false);
      return;
    }

    const record = records.find(
      (item) =>
        String(item.backendId) === String(recordId) ||
        String(item.id) === String(recordId)
    );
    if (!record) {
      setActivePage("Notifications");
      setSearchParams({ view: "notifications" });
      setNotificationOpen(false);
      return;
    }
    openRecord(record.id);
    setActivePage("Records");
    setSidebarOpen(false);
    setNotificationOpen(false);
    setProfileMenuOpen(false);
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.set("recordId", String(record.backendId));
        return next;
      },
      { replace: true }
    );
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    navigateTo("Records");
  }

  // Fetch profile from backend
  async function handleProfileOpen() {
    setProfileMenuOpen(false);
    setProfileOpen(true);
    setProfileLoading(true);
    setProfileError("");
    setProfileData(null);

    try {
      const data = await apiRequest("/api/auth/me");
      setProfileData(data);
    } catch (error) {
      setProfileError(error.message || "Unable to load profile.");
    } finally {
      setProfileLoading(false);
    }
  }

  // Logout
  function handleLogout() {
    if (!window.confirm("Log out of OpsTrack?")) return;

    localStorage.removeItem("access_token");
    localStorage.removeItem("user");
    localStorage.removeItem("opstrack_token");
    localStorage.removeItem("opstrack_user");

    window.location.href = "/login";
  }

  function toggleProfileMenu() {
    setProfileMenuOpen((prev) => !prev);
  }

  return (
    <div className="ops-layout">
      {sidebarOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`ops-sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="ops-brand">
          <div className="brand-icon">O</div>

          <div className="brand-text">
            <h2>Workspace</h2>
            <span>Operations Workspace</span>
          </div>

          <button
            type="button"
            className="sidebar-close"
            aria-label="Close sidebar"
            onClick={() => setSidebarOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        <div className="sidebar-section-label">WORKSPACE</div>

        <nav className="ops-navigation">
          {navigation
            .filter((item) => item.label !== "User Management" || user.role === "Admin")
            .map((item) => {
            const Icon = item.icon;

            return (
              <button
                type="button"
                key={item.label}
                className={`nav-item ${
                  activeView === item.label ? "active" : ""
                }`}
                onClick={() => navigateTo(item.label)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            className="nav-item nav-logout"
            onClick={handleLogout}
          >
            <LogOut size={18} />
            <span>Logout</span>
          </button>
        </nav>

        <div className="sidebar-bottom sidebar-bottom-hidden">
          <div className="sidebar-help">
            <div className="help-icon">
              <AlertCircle size={18} />
            </div>

            <div>
              <strong>Stay on track</strong>
              <p>Keep your tasks and follow-ups organized.</p>
            </div>
          </div>

          {/* Sidebar profile menu */}
          <div className="profile-menu-wrapper">
            <button
              type="button"
              className="sidebar-user profile-trigger"
              onClick={toggleProfileMenu}
            >
              <div className="user-avatar">{avatarLetter}</div>

              <div className="user-info">
                <strong>{displayName}</strong>
                <span>{user.email || "Workspace user"}</span>
              </div>

              <ChevronDown size={16} />
            </button>

            {profileMenuOpen && (
              <div className="profile-dropdown">
                <button
                  type="button"
                  onClick={handleProfileOpen}
                >
                  <UserCircle size={17} />
                  <span>My Profile</span>
                </button>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="profile-logout-option"
                >
                  <LogOut size={17} />
                  <span>Logout</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>

      <main className="ops-main">
        <header className="ops-topbar">
          <button
            type="button"
            className="menu-toggle"
            aria-label="Open sidebar"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu size={21} />
          </button>

          <form className="topbar-search" onSubmit={handleSearchSubmit}>
            <Search size={17} />

            <input
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              placeholder="Search records..."
              aria-label="Search records"
            />

            {searchValue && (
              <button
                type="button"
                className="search-clear"
                aria-label="Clear search"
                onClick={() => setSearchValue("")}
              >
                <X size={15} />
              </button>
            )}
          </form>

          <div className="topbar-actions">
            <div className="notification-wrapper">
              <button
                type="button"
                className="notification-button"
                aria-label="Notifications"
                onClick={() => setNotificationOpen((prev) => !prev)}
              >
                <Bell size={19} />

                {notifications.some((item) => !item.is_read) && (
                  <span className="notification-badge">
                    {notifications.filter((item) => !item.is_read).length}
                  </span>
                )}
              </button>

              {notificationOpen && (
                <div className="notification-dropdown">
                  <div className="notification-dropdown-header">
                    <strong>Notifications</strong>
                    <button
                      type="button"
                      onClick={() => setNotificationOpen(false)}
                    >
                      <X size={16} />
                    </button>
                  </div>

                  {notifications.length ? (
                    <div className="notification-dropdown-list">
                      {notifications.slice(0, 8).map((item) => (
                        <button
                          type="button"
                          className={`notification-dropdown-item${
                            item.is_read ? "" : " unread"
                          }`}
                          key={item.id}
                          onClick={async () => {
                            if (!item.is_read) {
                              try {
                                await apiRequest(
                                  `/notifications/${item.id}/read`,
                                  { method: "PATCH" }
                                );
                                setNotifications((current) =>
                                  current.map((notice) =>
                                    notice.id === item.id
                                      ? { ...notice, is_read: true }
                                      : notice
                                  )
                                );
                                setNotificationError("");
                              } catch (error) {
                                setNotificationError(error.message);
                              }
                            }

                            openNotificationRecord(item.record_id);
                            setNotificationOpen(false);
                          }}
                        >
                          <strong>{item.title}</strong>
                          <p>{item.message}</p>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="notification-empty">
                      <Bell size={23} />
                      <p>No notifications available.</p>
                    </div>
                  )}
                  {notificationError && (
                    <p className="settings-error" role="alert">
                      {notificationError}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Topbar profile menu */}
            <div className="profile-menu-wrapper">
              <button
                type="button"
                className="topbar-avatar profile-trigger"
                aria-label="Open profile menu"
                onClick={toggleProfileMenu}
              >
                {avatarLetter}
              </button>

              {profileMenuOpen && (
                <div className="profile-dropdown profile-dropdown-topbar">
                  <div className="profile-dropdown-user">
                    <strong>{displayName}</strong>
                    <span>{user.email || "Workspace user"}</span>
                  </div>

                  <button
                    type="button"
                    onClick={handleProfileOpen}
                  >
                    <UserCircle size={17} />
                    <span>My Profile</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="profile-logout-option"
                  >
                    <LogOut size={17} />
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="dashboard-content">
          {activeView === "Dashboard" && (
            <div className="dashboard-overview">
              <section className="welcome-panel">
                <div className="welcome-art" aria-hidden="true">
                  <svg viewBox="0 0 360 128" preserveAspectRatio="none">
                    <defs>
                      <linearGradient id="welcome-chart-fill" x1="0" x2="0" y1="0" y2="1">
                        <stop offset="0%" stopColor="#73a8ff" stopOpacity=".24" />
                        <stop offset="100%" stopColor="#73a8ff" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M0 104 C44 95 59 81 99 86 S156 61 197 68 S262 25 360 18 V128 H0 Z"
                      fill="url(#welcome-chart-fill)"
                    />
                    <path
                      d="M0 104 C44 95 59 81 99 86 S156 61 197 68 S262 25 360 18"
                      fill="none"
                      stroke="#75a7f8"
                      strokeOpacity=".52"
                      strokeWidth="2"
                    />
                    <rect x="268" y="73" width="12" height="55" rx="3" fill="#72a3f4" fillOpacity=".42" />
                    <rect x="291" y="57" width="12" height="71" rx="3" fill="#72a3f4" fillOpacity=".52" />
                    <rect x="314" y="39" width="12" height="89" rx="3" fill="#72a3f4" fillOpacity=".62" />
                    <rect x="337" y="20" width="12" height="108" rx="3" fill="#72a3f4" fillOpacity=".72" />
                    <circle cx="262" cy="27" r="4" fill="#ffffff" stroke="#75a7f8" strokeWidth="2" />
                  </svg>
                </div>
                <div className="welcome-copy">
                  <span className="welcome-greeting">
                    <span aria-hidden="true">👋</span>
                    Welcome back, {displayName}!
                  </span>
                  <h1>Operations Follow-up Command Center</h1>
                  <p>Track, manage, and follow-up efficiently.</p>
                </div>

                <time className="welcome-date" dateTime={today}>
                  <CalendarDays size={17} />
                  <span>{currentDate}</span>
                </time>
              </section>

              <section className="stats-grid">
                {dashboardCards.map((card) => {
                  const Icon = card.icon;

                  return (
                    <div className="stat-card" key={card.label}>
                      <div className="stat-card-top">
                        <div className={`stat-icon ${card.className}`}>
                          <Icon size={19} />
                        </div>
                        <span>{card.label}</span>
                      </div>

                      <div className="stat-value-placeholder">
                        {card.value}
                      </div>

                      <p>{card.description}</p>
                    </div>
                  );
                })}
              </section>

              <section className="dashboard-grid">
                <div className="dashboard-panel">
                  <div className="panel-header">
                    <div>
                      <h3>Today's Follow-ups</h3>
                      <p>Scheduled actions for today</p>
                    </div>

                    <button
                      type="button"
                      className="text-button"
                      onClick={() => navigateTo("Follow-ups")}
                    >
                      View All <ArrowRight size={14} />
                    </button>
                  </div>

                  {todayFollowUps.length === 0 ? (
                    <div className="empty-state">
                      <div className="empty-state-icon empty-indigo">
                        <CalendarDays size={25} />
                      </div>

                      <h4>No follow-ups for today</h4>
                      <p>Great! You're all caught up today.</p>
                    </div>
                  ) : (
                    <div className="dashboard-list">
                      {todayFollowUps.slice(0, 5).map((item) => (
                        <div className="dashboard-list-item" key={item.id}>
                          <div className="dashboard-list-icon">
                            <Clock size={17} />
                          </div>

                          <div className="dashboard-list-info">
                            <strong>{item.title}</strong>
                            <span>
                              {item.recordId || "Unlinked"} ·{" "}
                              {item.priority || "No priority"}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="dashboard-panel">
                  <div className="panel-header">
                    <div>
                      <h3>Overdue Items</h3>
                      <p>Items requiring attention</p>
                    </div>

                    <button
                      type="button"
                      className="text-button"
                      onClick={() => navigateTo("Follow-ups")}
                    >
                      View All <ArrowRight size={14} />
                    </button>
                  </div>

                  {allOverdueItems.length === 0 ? (
                    <div className="empty-state">
                      <div className="empty-state-icon empty-red">
                        <Bell size={25} />
                      </div>

                      <h4>No overdue items</h4>
                      <p>Keep up the good work!</p>
                    </div>
                  ) : (
                    <div className="dashboard-list">
                      {allOverdueItems.slice(0, 5).map((item, index) => (
                        <div
                          className="dashboard-list-item"
                          key={`${item.itemType}-${item.id}-${index}`}
                        >
                          <div className="dashboard-list-icon overdue-list-icon">
                            <AlertCircle size={17} />
                          </div>

                          <div className="dashboard-list-info">
                            <strong>{item.title}</strong>
                            <span>
                              {item.itemType} · Due {item.dueDate ? formatDate(item.dueDate) : "—"}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

              </section>

              <section className="dashboard-recent">
                <div className="dashboard-panel recent-panel">
                  <div className="panel-header">
                    <div>
                      <h3>Recent Activity</h3>
                      <p>Your latest records and updates</p>
                    </div>

                    <button
                      type="button"
                      className="text-button"
                      onClick={() => navigateTo("Records")}
                    >
                      View Records <ArrowRight size={14} />
                    </button>
                  </div>

                  {recentRecords.length === 0 ? (
                    <div className="empty-state recent-empty">
                      <div className="empty-state-icon empty-green">
                        <CheckCircle2 size={25} />
                      </div>

                      <h4>No recent activity</h4>
                      <p>Your latest records will appear here.</p>
                    </div>
                  ) : (
                    <div className="dashboard-list">
                      {recentRecords.map((item) => (
                        <div
                          className="dashboard-list-item recent-activity-item"
                          key={item.id}
                        >
                          <div className="dashboard-list-icon recent-list-icon">
                            <ClipboardList size={17} />
                          </div>

                          <div className="dashboard-list-info">
                            <strong>{item.title}</strong>
                            <div className="recent-activity-meta">
                              <span>{item.type}</span>
                              <span className="activity-status">{item.status}</span>
                              <span>Record ID: {item.id}</span>
                            </div>
                          </div>
                          <time
                            className="activity-time"
                            dateTime={item.updatedAt || item.createdAt}
                          >
                            {formatActivityTime(
                              item.updatedAt || item.createdAt
                            )}
                          </time>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}

          {/* MODULES */}
          {activeView === "Calendar" && (
            <CalendarView
              onOpenRecord={(id) => {
                openRecord(id);
                navigateTo("Records");
              }}
            />
          )}

          {activeView === "Records" && (
            <RecordsView
              searchValue={searchValue}
              onSearchChange={setSearchValue}
            />
          )}

          {activeView === "Todos" && (
            <TodosView
              onOpenRecord={(id) => {
                openRecord(id);
                navigateTo("Records");
              }}
            />
          )}

          {activeView === "Issues" && (
            <RecordsView initialType="Issue" title="Issues" />
          )}

          {activeView === "Follow-ups" && <FollowUpsView />}
          {activeView === "Contacts" && <ContactsView />}
          {activeView === "Emails" && <EmailsView />}
          {activeView === "Reports" && <ReportsView />}
          {activeView === "Notifications" && (
            <NotificationsView onOpenRecord={openNotificationRecord} />
          )}
          {activeView === "My Profile" && <ProfileView user={user} />}
          {activeView === "User Management" && user.role === "Admin" && <AdminUsersView />}
          {activeView === "Settings" && <SettingsView />}
        </div>
      </main>

      {/* PROFILE MODAL */}
      {profileOpen && (
        <div
          className="dashboard-modal-overlay"
          onClick={() => setProfileOpen(false)}
        >
          <div
            className="dashboard-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="dashboard-modal-header">
              <div>
                <h3>My Profile</h3>
                <p>Your account information</p>
              </div>

              <button
                type="button"
                className="dashboard-modal-close"
                onClick={() => setProfileOpen(false)}
              >
                <X size={20} />
              </button>
            </div>

            {profileLoading && (
              <div className="profile-loading">
                Loading profile...
              </div>
            )}

            {profileError && (
              <div className="profile-error">
                <AlertCircle size={18} />
                <p>{profileError}</p>
              </div>
            )}

            {profileData && (
              <div className="profile-details">
                <div className="profile-large-avatar">
                  {(profileData.full_name || "U")
                    .charAt(0)
                    .toUpperCase()}
                </div>

                <div className="profile-detail-row">
                  <label>Full Name</label>
                  <strong>
                    {profileData.full_name || "Not available"}
                  </strong>
                </div>

                <div className="profile-detail-row">
                  <label>Email</label>
                  <strong>
                    {profileData.email || "Not available"}
                  </strong>
                </div>

                {profileData.id !== undefined && (
                  <div className="profile-detail-row">
                    <label>User ID</label>
                    <strong>{profileData.id}</strong>
                  </div>
                )}

                {profileData.is_active !== undefined && (
                  <div className="profile-detail-row">
                    <label>Account Status</label>
                    <strong>
                      {profileData.is_active ? "Active" : "Inactive"}
                    </strong>
                  </div>
                )}
              </div>
            )}

            <div className="dashboard-modal-footer">
              <button
                type="button"
                className="dashboard-cancel-button"
                onClick={() => setProfileOpen(false)}
              >
                Close
              </button>

              <button
                type="button"
                className="create-button"
                onClick={handleLogout}
              >
                <LogOut size={17} />
                Logout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Dashboard;
