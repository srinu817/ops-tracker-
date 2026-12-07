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
import { apiRequest } from "../services/api";
import "../styles/settings.css";

const DEFAULT_NOTIFICATION_PREFERENCES = {
  record_created: true,
  record_updated: true,
  scheduled_reminders: true,
  assignment_notifications: true,
  browser_push: false,
  in_app: true,
};

const NOTIFICATION_OPTIONS = [
  {
    key: "record_created",
    label: "Record created",
    description: "Notify me when a relevant record is created.",
  },
  {
    key: "record_updated",
    label: "Record updated",
    description: "Notify me when a record I own or am assigned to changes.",
  },
  {
    key: "scheduled_reminders",
    label: "Scheduled reminders",
    description: "Notify me when a record reminder is due.",
  },
  {
    key: "assignment_notifications",
    label: "Assignments",
    description: "Notify me when a record is assigned to me.",
  },
  {
    key: "in_app",
    label: "In-app notifications",
    description: "Show notifications in the OpsTrack activity center.",
  },
  {
    key: "browser_push",
    label: "Browser / desktop push",
    description: "Show notifications when OpsTrack is in another tab or closed.",
  },
];

function decodeVapidKey(value) {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = `${value}${padding}`.replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  return Uint8Array.from(raw, (character) => character.charCodeAt(0));
}

export default function SettingsView() {
  const {
    records = [],
    followUps = [],
    emails = [],
    settings = {},
    updateSettings,
    resetData,
  } = useOpsTrack();

  const [resetMessage, setResetMessage] = useState("");
  const [notificationPreferences, setNotificationPreferences] = useState(
    DEFAULT_NOTIFICATION_PREFERENCES
  );
  const [preferencesLoading, setPreferencesLoading] = useState(true);
  const [preferencesSaving, setPreferencesSaving] = useState(false);
  const [preferencesLoadFailed, setPreferencesLoadFailed] = useState(false);
  const [preferencesError, setPreferencesError] = useState("");
  const [pushConfiguration, setPushConfiguration] = useState(null);
  const [pushConfigurationError, setPushConfigurationError] = useState("");
  const [pushSubscriptions, setPushSubscriptions] = useState([]);
  const [pushTestLoading, setPushTestLoading] = useState(false);
  const [pushTestMessage, setPushTestMessage] = useState("");

  const theme = settings.theme || "light";
  const supportsBrowserPush =
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window;

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    let mounted = true;
    apiRequest("/notifications/preferences")
      .then((preferences) => {
        if (mounted) {
          setNotificationPreferences(preferences);
          setPreferencesLoadFailed(false);
        }
      })
      .catch((error) => {
        if (mounted) {
          setPreferencesError(error.message);
          setPreferencesLoadFailed(true);
        }
      })
      .finally(() => {
        if (mounted) setPreferencesLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      apiRequest("/notifications/push/status"),
      apiRequest("/notifications/push/subscriptions"),
    ])
      .then(([configuration, subscriptions]) => {
        if (mounted) {
          setPushConfiguration(configuration);
          setPushSubscriptions(subscriptions);
          setPushConfigurationError("");
        }
      })
      .catch((error) => {
        if (mounted) setPushConfigurationError(error.message);
      });
    return () => {
      mounted = false;
    };
  }, []);

  function changeTheme(value) {
    updateSettings({ theme: value });
  }

  async function savePreferences(nextPreferences) {
    setPreferencesSaving(true);
    setPreferencesError("");
    try {
      const saved = await apiRequest("/notifications/preferences", {
        method: "PUT",
        body: JSON.stringify(nextPreferences),
      });
      setNotificationPreferences(saved);
      return saved;
    } catch (error) {
      setPreferencesError(error.message);
      throw error;
    } finally {
      setPreferencesSaving(false);
    }
  }

  async function reloadPreferences() {
    setPreferencesLoading(true);
    setPreferencesError("");
    try {
      const preferences = await apiRequest("/notifications/preferences");
      setNotificationPreferences(preferences);
      setPreferencesLoadFailed(false);
    } catch (error) {
      setPreferencesError(error.message);
      setPreferencesLoadFailed(true);
    } finally {
      setPreferencesLoading(false);
    }
  }

  async function togglePreference(key) {
    if (preferencesLoading || preferencesSaving || preferencesLoadFailed) return;
    const enabled = !notificationPreferences[key];

    try {
      if (key !== "browser_push" || !enabled) {
        await savePreferences({
          ...notificationPreferences,
          [key]: enabled,
        });
        if (key === "browser_push" && !enabled && supportsBrowserPush) {
          const registration = await navigator.serviceWorker.getRegistration(
            "/"
          );
          const subscription = await registration?.pushManager.getSubscription();
          if (subscription) {
            await apiRequest("/notifications/push/subscriptions", {
              method: "DELETE",
              body: JSON.stringify({ endpoint: subscription.endpoint }),
            });
            await subscription.unsubscribe();
          }
          const currentSubscriptions = await apiRequest(
            "/notifications/push/subscriptions",
          );
          setPushSubscriptions(currentSubscriptions);
        }
        return;
      }

      if (!supportsBrowserPush) {
        throw new Error("This browser does not support Web Push notifications.");
      }
      const { public_key: publicKey } = await apiRequest(
        "/notifications/push/public-key",
      );
      const permission = await window.Notification.requestPermission();
      if (permission !== "granted") {
        throw new Error("Allow browser notifications to enable desktop push.");
      }

      const registration = await navigator.serviceWorker.register(
        "/service-worker.js"
      );
      await navigator.serviceWorker.ready;
      const subscription =
        (await registration.pushManager.getSubscription()) ||
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: decodeVapidKey(publicKey),
        }));

      await apiRequest("/notifications/push/subscriptions", {
        method: "POST",
        body: JSON.stringify(subscription.toJSON()),
      });
      await savePreferences({
        ...notificationPreferences,
        browser_push: true,
      });
      setPushSubscriptions(
        await apiRequest("/notifications/push/subscriptions"),
      );
      setPushConfiguration({ configured: true });
    } catch (error) {
      setPreferencesError(error.message);
    }
  }

  async function sendTestPush() {
    setPushTestLoading(true);
    setPushTestMessage("");
    try {
      const result = await apiRequest("/notifications/push/test", {
        method: "POST",
      });
      setPushTestMessage(
        `Delivered to ${result.delivered} device(s). Check your browser notification.`,
      );
    } catch (error) {
      setPushTestMessage(error.message);
    } finally {
      setPushTestLoading(false);
    }
  }

  function handleReset() {
    const confirmed = window.confirm(
      "Are you sure you want to reset local OpsTrack preferences? Server records, reminders and notifications will not be deleted."
    );

    if (!confirmed) return;

    resetData();
    setResetMessage("Local preferences reset successfully.");
    document.documentElement.setAttribute("data-theme", "light");
  }

  return (
    <div className="settings-module">
      <div className="settings-header">
        <div>
          <h2>Settings</h2>
          <p>Manage your OpsTrack preferences and notification delivery.</p>
        </div>
        <div className="settings-header-icon">
          <Settings size={22} />
        </div>
      </div>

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
              className={`settings-theme-btn ${theme === "light" ? "active" : ""}`}
              onClick={() => changeTheme("light")}
              type="button"
            >
              <Sun size={17} />
              Light
            </button>

            <button
              className={`settings-theme-btn ${theme === "dark" ? "active" : ""}`}
              onClick={() => changeTheme("dark")}
              type="button"
            >
              <Moon size={17} />
              Dark
            </button>
          </div>
        </div>
      </section>

      <section className="settings-section">
        <div className="settings-section-heading">
          <div className="settings-heading-icon">
            <Bell size={20} />
          </div>
          <div>
            <h3>Notifications</h3>
            <p>Choose which events and delivery channels can notify you.</p>
          </div>
        </div>

        {preferencesLoading ? (
          <p className="settings-notification-status">
            Loading notification preferences...
          </p>
        ) : (
          <div className="settings-notification-grid">
            {NOTIFICATION_OPTIONS.map((option) => {
              const isBrowserPush = option.key === "browser_push";
              const disabled =
                preferencesSaving ||
                preferencesLoadFailed ||
                (isBrowserPush && !supportsBrowserPush);
              return (
                <label
                  className="settings-notification-card"
                  key={option.key}
                >
                  <span>
                    <strong>{option.label}</strong>
                    <small>{option.description}</small>
                  </span>
                  <input
                    type="checkbox"
                    checked={Boolean(notificationPreferences[option.key])}
                    disabled={disabled}
                    onChange={() => togglePreference(option.key)}
                    aria-label={option.label}
                  />
                </label>
              );
            })}
          </div>
        )}
        {!supportsBrowserPush && (
          <p className="settings-notification-status">
            Browser push requires a supported browser and a secure HTTPS
            connection.
          </p>
        )}
        {supportsBrowserPush && (
          <div className="settings-notification-status" aria-live="polite">
            <p>
              API configuration:{" "}
              {pushConfiguration === null
                ? "checking..."
                : pushConfiguration.configured
                  ? "ready"
                  : "not configured"}
              {" · "}
              Active devices:{" "}
              {pushSubscriptions.filter((item) => item.is_active).length}
            </p>
            {pushConfigurationError && (
              <p className="settings-error" role="alert">
                {pushConfigurationError}
              </p>
            )}
            {notificationPreferences.browser_push && (
              <button
                className="settings-theme-btn"
                type="button"
                disabled={pushTestLoading || preferencesSaving}
                onClick={sendTestPush}
              >
                {pushTestLoading ? "Sending test..." : "Send test notification"}
              </button>
            )}
            {pushTestMessage && (
              <p role="status">{pushTestMessage}</p>
            )}
          </div>
        )}
        {preferencesSaving && (
          <p className="settings-notification-status">Saving preferences...</p>
        )}
        {preferencesError && (
          <p className="settings-error" role="alert">
            {preferencesError}
          </p>
        )}
        {preferencesLoadFailed && (
          <button
            className="settings-theme-btn"
            onClick={reloadPreferences}
            type="button"
          >
            Retry loading preferences
          </button>
        )}
      </section>

      <section className="settings-section">
        <div className="settings-section-heading">
          <div className="settings-heading-icon">
            <Database size={20} />
          </div>
          <div>
            <h3>Data & Storage</h3>
            <p>Current records loaded from your OpsTrack workspace.</p>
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
            Records, reminders and notification preferences are stored in the
            OpsTrack server database. Theme preference is stored in this
            browser.
          </p>
        </div>
      </section>

      <section className="settings-section settings-danger-section">
        <div className="settings-section-heading">
          <div className="settings-heading-icon danger-icon">
            <Trash2 size={20} />
          </div>
          <div>
            <h3>Reset Application Preferences</h3>
            <p>Reset the theme and other local preferences in this browser.</p>
          </div>
        </div>

        <div className="settings-reset-row">
          <div className="settings-option-info">
            <strong>Reset local preferences</strong>
            <span>This does not delete server records or notification settings.</span>
          </div>
          <button className="settings-reset-btn" onClick={handleReset} type="button">
            <Trash2 size={16} />
            Reset Preferences
          </button>
        </div>

        {resetMessage && (
          <p className="settings-reset-message">{resetMessage}</p>
        )}
      </section>

      <div className="settings-footer">
        <p>OpsTrack Frontend Settings</p>
        <span>Operational data and notification preferences: server database</span>
      </div>
    </div>
  );
}
