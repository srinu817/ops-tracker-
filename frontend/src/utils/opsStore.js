const STORAGE_KEY = "opstrack_workspace_data";

const initialData = {
  records: [],
  followups: [],
  emails: [],
};

export function getWorkspaceData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (!saved) return initialData;

    const parsed = JSON.parse(saved);

    return {
      records: Array.isArray(parsed.records) ? parsed.records : [],
      followups: Array.isArray(parsed.followups) ? parsed.followups : [],
      emails: Array.isArray(parsed.emails) ? parsed.emails : [],
    };
  } catch {
    return initialData;
  }
}

export function saveWorkspaceData(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export function updateWorkspaceData(updater) {
  const current = getWorkspaceData();
  const updated = updater(current);

  saveWorkspaceData(updated);

  window.dispatchEvent(new Event("opstrack-data-updated"));

  return updated;
}

export function subscribeWorkspaceData(callback) {
  window.addEventListener("opstrack-data-updated", callback);
  window.addEventListener("storage", callback);

  return () => {
    window.removeEventListener("opstrack-data-updated", callback);
    window.removeEventListener("storage", callback);
  };
}

export function createId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 7)}`;
}