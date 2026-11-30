
import { useEffect, useState } from "react";
import {
  Settings,
  Bell,
  Palette,
  Database,
  Trash2,
  Sun,
  Moon,
  ShieldCheck,
} from "lucide-react";
import { useOpsTrack } from "../context/OpsTrackContext";
import "../styles/settings.css";

export default function SettingsView() {
  const { records = [], followUps = [], emails = [], settings = {}, updateSettings, resetData } =
    useOpsTrack();

  const [resetMessage, setResetMessage] = useState("");

  const theme = settings.theme || "light";
  const notifications = settings.notifications !== false;

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  function changeTheme(value) {
    updateSettings({ theme: value });
  }

  function toggleNotifications() {
    updateSettings({ notifications: !notifications });
  }

  function handleReset() {
    const confirmed = window.confirm(
      "Are you sure you want to reset all OpsTrack data? This will delete your records, follow-ups, emails and settings stored in this browser."
    );

    if (!confirmed) return;

    resetData();
    setResetMessage("Local data reset successfully.");
    document.documentElement.setAttribute("data-theme", "light");
  }

  return (
    <div className="settings-module">
      <div className="settings-header">
        <div>
          <h2>Settings</h2>
          <p>Manage your OpsTrack preferences and local application data.</p>
        </div>
        <div className="settings-header-icon">
          <Settings size={22} />
        </div>
      </div>

      {/* Appearance */}
      <section className="settings-section">
        <div className="settings-section-heading">
          <div className="settings-heading-icon">
            <Palette size={20} />
          </div>
          <div>
            <h3>Appearance</h3>
            <p>Customize the visual appearance of OpsTrack.</p>
          </div>
        </div>

        <div className="settings-option-row">
          <div className="settings-option-info">
            <strong>Theme</strong>
            <span>Choose your preferred display theme.</span>
          </div>

          <div className="settings-theme-options">
            <button
              className={`settings-theme-btn ${
                theme === "light" ? "active" : ""
              }`}
              onClick={() => changeTheme("light")}
            >
              <Sun size={17} />
              Light
            </button>

            <button
              className={`settings-theme-btn ${
                theme === "dark" ? "active" : ""
              }`}
              onClick={() => changeTheme("dark")}
            >
              <Moon size={17} />
              Dark
            </button>
          </div>
        </div>
      </section>

      {/* Notifications */}
      <section className="settings-section">
        <div className="settings-section-heading">
          <div className="settings-heading-icon">
            <Bell size={20} />
          </div>
          <div>
            <h3>Notifications</h3>
            <p>Manage your application notification preference.</p>
          </div>
        </div>

        <div className="settings-option-row">
          <div className="settings-option-info">
            <strong>Enable notifications</strong>
            <span>
              Notification preference for the application. Actual notifications
              will be implemented later.
            </span>
          </div>

          <button
            className={`settings-toggle ${notifications ? "enabled" : ""}`}
            onClick={toggleNotifications}
            aria-label="Toggle notifications"
            role="switch"
            aria-checked={notifications}
          >
            <span />
          </button>
        </div>
      </section>

      {/* Storage */}
      <section className="settings-section">
        <div className="settings-section-heading">
          <div className="settings-heading-icon">
            <Database size={20} />
          </div>
          <div>
            <h3>Data & Storage</h3>
            <p>Overview of the data currently stored in this browser.</p>
          </div>
        </div>

        <div className="settings-storage-grid">
          <div className="settings-storage-card">
            <span>Records</span>
            <strong>{records.length}</strong>
          </div>

          <div className="settings-storage-card">
            <span>Follow-ups</span>
            <strong>{followUps.length}</strong>
          </div>

          <div className="settings-storage-card">
            <span>Email Entries</span>
            <strong>{emails.length}</strong>
          </div>

          <div className="settings-storage-card">
            <span>Total Entries</span>
            <strong>{records.length + followUps.length + emails.length}</strong>
          </div>
        </div>

        <div className="settings-storage-note">
          <ShieldCheck size={18} />
          <p>
            Your current frontend data is stored locally in this browser using
            localStorage. It is not yet stored in a server database.
          </p>
        </div>
      </section>

      {/* Reset */}
      <section className="settings-section settings-danger-section">
        <div className="settings-section-heading">
          <div className="settings-heading-icon danger-icon">
            <Trash2 size={20} />
          </div>
          <div>
            <h3>Reset Application Data</h3>
            <p>Delete the data saved in your local OpsTrack application.</p>
          </div>
        </div>

        <div className="settings-reset-row">
          <div className="settings-option-info">
            <strong>Reset local data</strong>
            <span>
              Removes records, follow-ups, email entries and preferences stored
              in this browser.
            </span>
          </div>

          <button className="settings-reset-btn" onClick={handleReset}>
            <Trash2 size={16} />
            Reset Data
          </button>
        </div>

        {resetMessage && (
          <p className="settings-reset-message">{resetMessage}</p>
        )}
      </section>

      <div className="settings-footer">
        <p>OpsTrack Frontend Settings</p>
        <span>Data persistence: Browser localStorage</span>
      </div>
    </div>
  );
}
