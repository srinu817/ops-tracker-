
/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import {
  apiRequest,
  API_BASE_URL,
  handleUnauthorizedResponse,
} from "../services/api";
import {
  dateTimeInZoneToIso,
  getBrowserTimeZone,
} from "../utils/timeZone";

const OpsTrackContext = createContext(null);

let workspaceDataRequest = null;
let workspaceDataRequestToken = null;

const STORAGE_KEY = "opstrack_data";

const initialData = {
  records: [],

  followUps: [],

  emails: [],

  settings: {
    theme: "light",
    notifications: true,
  },
};

// Convert backend record into the existing frontend format.
function mapBackendRecord(record) {
  const prefixMap = {
    Issue: "ISS",
    Task: "TSK",
    Other: "TSK",
  };

  const prefix = prefixMap[record.type] || "REC";

  return {
    id: `${prefix}-${String(record.id).padStart(4, "0")}`,
    backendId: record.id,

    title: record.title || "",
    type: record.type || "Other",
    subType: record.sub_type || "",
    state: record.state || "",
    department: record.department || "",

    status: record.status || "Open",
    priority: record.priority || "Medium",

    startDate: record.start_date || "",
    dueDate: record.due_date || "",
    dueTime: record.due_time || "",
    reminderFrequency: record.reminder_frequency || "",
    reminderEnabled: record.reminder_enabled !== false,
    reminderMode: record.reminder_mode || "disabled",
    reminderAt: record.reminder_at || "",
    reminderOffsetMinutes: record.reminder_offset_minutes ?? "",
    scheduledTimezone: record.scheduled_timezone || "Asia/Kolkata",
    extendedDueDate: record.extended_due_date || "",

    description: record.description || "",

    assignedTo: record.assigned_to || "",
    team: record.team || "",

    contactPerson: record.contact_person || "",
    contactEmail: record.contact_email || "",
    contactId: record.contact_id ?? null,

    nextAction: record.next_action || "",

    createdAt: record.created_at,
    updatedAt: record.updated_at,
    createdBy: record.created_by_name || "Unknown",
    updatedBy: record.updated_by_name || "—",

    updates: [],
  };
}

// Convert frontend fields into backend field names.
function mapFrontendRecord(record) {
  const nullableDate = (value) => value || null;
  const nullableValue = (value) => (value === "" ? null : value);
  const reminderOffset = record.reminderOffsetChoice === "custom"
    ? record.customReminderOffsetMinutes
    : record.reminderOffsetChoice ?? record.reminderOffsetMinutes;
  return {
    title: record.title,
    type: record.type,
    sub_type: nullableValue(record.subType ?? record.sub_type ?? null),
    state: nullableValue(record.state ?? null),
    department: record.type === "Issue"
      ? nullableValue(record.department ?? null)
      : null,
    description: record.description ?? null,
    status: record.status,
    priority: record.priority,

    start_date: nullableDate(record.startDate ?? record.start_date),
    due_date: nullableDate(record.dueDate ?? record.due_date),
    due_time: nullableValue(record.dueTime ?? record.due_time ?? null),
    reminder_frequency: record.reminderMode === "legacy"
      ? nullableValue(record.reminderFrequency ?? record.reminder_frequency ?? null)
      : null,
    reminder_enabled: record.reminderMode
      ? record.reminderMode !== "disabled"
      : record.reminderEnabled ?? record.reminder_enabled ?? true,
    reminder_mode: record.reminderMode || "disabled",
    reminder_at: record.reminderMode === "custom"
      ? dateTimeInZoneToIso(record.reminderAt, record.scheduledTimezone)
      : null,
    reminder_offset_minutes: record.reminderMode === "offset"
      ? Number(reminderOffset) || null
      : null,
    scheduled_timezone: record.scheduledTimezone || getBrowserTimeZone(),
    extended_due_date: nullableDate(record.extendedDueDate ?? record.extended_due_date),

    assigned_to: record.assignedTo ?? record.assigned_to ?? null,
    team: record.team ?? null,

    contact_person:
      record.contactPerson ?? record.contact_person ?? null,

    contact_email:
      record.contactEmail ?? record.contact_email ?? null,
    contact_id: record.contactId ?? record.contact_id ?? null,

    next_action: record.nextAction ?? record.next_action ?? null,
  };
}

function getBackendId(record) {
  return record?.backendId ?? null;
}

function mapBackendFollowUp(item, records) {
  const record = records.find((entry) => entry.backendId === item.record_id);
  return { id: `FU-${item.id}`, backendId: item.id, recordId: record?.id || "", title: item.title || "", dueDate: item.due_date || "", department: item.department || "", status: item.status || "Pending", priority: item.priority || "Medium", notes: item.notes || "", createdAt: item.created_at, updatedAt: item.updated_at, createdBy: item.created_by_name || "Unknown", updatedBy: item.updated_by_name || "—" };
}

function mapBackendEmail(item, records) {
  const record = records.find((entry) => entry.backendId === item.record_id);
  return { id: `EMAIL-${item.id}`, backendId: item.id, recordId: record?.id || "", recipient: item.recipient || "", subject: item.subject || "", direction: item.direction || "Outgoing", status: item.status || "Draft", emailDate: item.email_date || "", notes: item.body || "", createdAt: item.created_at, updatedAt: item.updated_at, createdBy: item.created_by_name || "Unknown", updatedBy: item.updated_by_name || "—" };
}

function removeTicketData(data) {
  const ticketIds = new Set(
    (data.records || [])
      .filter((record) => record.type === "Ticket")
      .map((record) => record.id)
  );

  return {
    ...data,

    records: (data.records || []).filter(
      (record) => record.type !== "Ticket"
    ),

    followUps: (data.followUps || []).filter(
      (item) => !ticketIds.has(item.recordId)
    ),

    emails: (data.emails || []).filter(
      (item) => !ticketIds.has(item.recordId)
    ),
  };
}

function loadData() {
  try {
    const storedData = localStorage.getItem(STORAGE_KEY);

    if (!storedData) {
      return initialData;
    }

    const parsedData = JSON.parse(storedData);

    const mergedData = {
      ...initialData,
      ...parsedData,

      // Operational data is loaded from the backend, not localStorage.
      records: [],
      followUps: [],
      emails: [],

      settings: {
        ...initialData.settings,
        ...(parsedData.settings || {}),
      },
    };

    return removeTicketData(mergedData);
  } catch (error) {
    console.error("Failed to load OpsTrack data:", error);
    return initialData;
  }
}

function fetchWorkspaceData(token) {
  if (workspaceDataRequestToken === token && workspaceDataRequest) {
    return workspaceDataRequest;
  }

  workspaceDataRequestToken = token;
  const request = Promise.allSettled([
    apiRequest("/api/records/"),
    apiRequest("/api/follow-ups/"),
    apiRequest("/api/emails/"),
  ]);

  workspaceDataRequest = request;
  request.finally(() => {
    if (workspaceDataRequest === request) {
      workspaceDataRequest = null;
      workspaceDataRequestToken = null;
    }
  });

  return request;
}

export function OpsTrackProvider({ children }) {
  const [data, setData] = useState(loadData);
  const [selectedRecordId, setSelectedRecordId] = useState(null);
  const [recordsLoading, setRecordsLoading] = useState(() =>
    Boolean(localStorage.getItem("access_token"))
  );
  const [recordsError, setRecordsError] = useState("");
  const [recordsReloadKey, setRecordsReloadKey] = useState(0);

  // Fetch all persisted operational data when the authenticated provider loads.
  useEffect(() => {
    let isMounted = true;
    const token = localStorage.getItem("access_token");

    if (!token) {
      return () => {
        isMounted = false;
      };
    }

    async function fetchData() {
      setRecordsLoading(true);
      setRecordsError("");
      try {
        const [recordsResult, followUpsResult, emailsResult] = await fetchWorkspaceData(token);

        if (recordsResult.status === "rejected") {
          throw recordsResult.reason;
        }

        const response = recordsResult.value;
        const followUpResponse = followUpsResult.status === "fulfilled" ? followUpsResult.value : [];
        const emailResponse = emailsResult.status === "fulfilled" ? emailsResult.value : [];

        const records = Array.isArray(response)
          ? response
          : response.items || response.records || [];

        if (isMounted) {
          const mappedRecords = records
              .map(mapBackendRecord)
              .filter((record) => record.type !== "Ticket");
          setData((prev) => ({ ...prev, records: mappedRecords, followUps: (followUpResponse || []).map((item) => mapBackendFollowUp(item, mappedRecords)), emails: (emailResponse || []).map((item) => mapBackendEmail(item, mappedRecords)) }));
          if (followUpsResult.status === "rejected" || emailsResult.status === "rejected") {
            console.error("Some supporting workspace data could not be loaded.");
          }
        }
      } catch (error) {
        console.error("Failed to fetch records from backend:", error);
        if (isMounted) {
          setRecordsError(error.message || "Records could not be loaded.");
        }
      } finally {
        if (isMounted) setRecordsLoading(false);
      }
    }

    fetchData();

    return () => {
      isMounted = false;
    };
  }, [recordsReloadKey]);

  // Persist only frontend-owned data.
  // Backend records are fetched again from the API.
  useEffect(() => {
    const dataToStore = { settings: data.settings };

    localStorage.setItem(STORAGE_KEY, JSON.stringify(dataToStore));
  }, [data.settings]);

  // RECORDS

  const addRecord = async (record) => {
    if (record.type === "Ticket") return;

    const payload = mapFrontendRecord(record);

    const response = await apiRequest("/api/records/", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    const savedRecord = mapBackendRecord(response);

    const finalRecord = { ...savedRecord, updates: record.updates || [] };

    setData((prev) => ({
      ...prev,
      records: [...prev.records, finalRecord],
    }));

    return finalRecord;
  };

  const getNextRecordId = (type) => {
    const prefixMap = {
      Issue: "ISS",
      Task: "TSK",
      Other: "TSK",
    };

    const prefix = prefixMap[type] || "REC";

    const numbers = data.records
      .filter((record) => record.id?.startsWith(`${prefix}-`))
      .map((record) => Number(record.id.split("-").pop()))
      .filter(Number.isFinite);

    return `${prefix}-${String(
      (numbers.length ? Math.max(...numbers) : 0) + 1
    ).padStart(4, "0")}`;
  };

  const updateRecord = async (id, updates) => {
    if (updates.type === "Ticket") return;

    const existingRecord = data.records.find(
      (record) => record.id === id
    );

    if (!existingRecord) {
      throw new Error("Record not found.");
    }

    const backendId = getBackendId(existingRecord);

    if (!backendId) {
      throw new Error("Backend record ID is missing.");
    }

    const payload = mapFrontendRecord({
      ...existingRecord,
      ...updates,
    });

    const response = await apiRequest(
      `/api/records/${backendId}`,
      {
        method: "PUT",
        body: JSON.stringify(payload),
      }
    );

    const updatedRecord = {
      ...mapBackendRecord(response),
      id: existingRecord.id,
      backendId,
      updates: existingRecord.updates || [],
    };

    setData((prev) => ({
      ...prev,
      records: prev.records.map((record) =>
        record.id === id ? updatedRecord : record
      ),
    }));

    return updatedRecord;
  };

  const addRecordUpdate = async (id, update) => {
    const existingRecord = data.records.find(
      (record) => record.id === id
    );

    if (!existingRecord) return;

    const updatedFields = {
      ...existingRecord,
      ...update,
    };

    const backendId = getBackendId(existingRecord);

    // Persist record-field changes through the backend.
    if (backendId) {
      const payload = mapFrontendRecord(updatedFields);

      await apiRequest(`/api/records/${backendId}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
    }

    const newUpdate = {
      id: `UPD-${Date.now()}`,
      createdAt: new Date().toISOString(),
      ...update,
    };

    setData((prev) => ({
      ...prev,
      records: prev.records.map((record) =>
        record.id === id
          ? {
              ...record,
              ...update,
              updatedAt: new Date().toISOString(),
              updates: [
                newUpdate,
                ...(record.updates || []),
              ],
            }
          : record
      ),
    }));
  };

  const deleteRecord = async (id) => {
    const existingRecord = data.records.find(
      (record) => record.id === id
    );

    if (!existingRecord) return;

    const backendId = getBackendId(existingRecord);

    if (!backendId) {
      throw new Error("Backend record ID is missing.");
    }

    await apiRequest(`/api/records/${backendId}`, {
      method: "DELETE",
    });

    setData((prev) => ({
      ...prev,
      records: prev.records.filter(
        (record) => record.id !== id
      ),
      followUps: prev.followUps.filter((item) => item.recordId !== id),
    }));
  };

  // FOLLOW-UPS

  const addFollowUp = async (followUp) => {
    const record = data.records.find((item) => item.id === followUp.recordId);
    const response = await apiRequest("/api/follow-ups/", { method: "POST", body: JSON.stringify({ record_id: record?.backendId ?? null, title: followUp.title, due_date: followUp.dueDate || null, department: followUp.department, status: followUp.status, priority: followUp.priority, notes: followUp.notes || null }) });
    const saved = mapBackendFollowUp(response, data.records);
    setData((prev) => ({ ...prev, followUps: [...prev.followUps, saved] }));
    return saved;
  };

  const updateFollowUp = async (id, updates) => {
    const existing = data.followUps.find((item) => item.id === id);
    if (!existing?.backendId) throw new Error("Follow-up not found.");
    const merged = { ...existing, ...updates }; const record = data.records.find((item) => item.id === merged.recordId);
    const response = await apiRequest(`/api/follow-ups/${existing.backendId}`, { method: "PUT", body: JSON.stringify({ record_id: record?.backendId ?? null, title: merged.title, due_date: merged.dueDate || null, department: merged.department || null, status: merged.status, priority: merged.priority, notes: merged.notes || null }) });
    const saved = mapBackendFollowUp(response, data.records);
    setData((prev) => ({ ...prev, followUps: prev.followUps.map((item) => item.id === id ? saved : item) }));
    return saved;
  };

  const deleteFollowUp = async (id) => {
    const existing = data.followUps.find((item) => item.id === id);
    if (!existing?.backendId) throw new Error("Follow-up not found.");
    await apiRequest(`/api/follow-ups/${existing.backendId}`, { method: "DELETE" });
    setData((prev) => ({ ...prev, followUps: prev.followUps.filter((item) => item.id !== id) }));
  };

  // EMAILS

  const addEmail = async (email) => {
    const record = data.records.find((item) => item.id === email.recordId);
    const response = await apiRequest("/api/emails/", { method: "POST", body: JSON.stringify({ record_id: record?.backendId ?? null, recipient: email.recipient, subject: email.subject, body: email.notes || null, direction: email.direction, status: email.status, email_date: email.emailDate || null }) });
    const saved = mapBackendEmail(response, data.records);
    setData((prev) => ({ ...prev, emails: [...prev.emails, saved] })); return saved;
  };

  const updateEmail = async (id, updates) => {
    const existing = data.emails.find((item) => item.id === id); if (!existing?.backendId) throw new Error("Email entry not found.");
    const merged = { ...existing, ...updates }; const record = data.records.find((item) => item.id === merged.recordId);
    const response = await apiRequest(`/api/emails/${existing.backendId}`, { method: "PUT", body: JSON.stringify({ record_id: record?.backendId ?? null, recipient: merged.recipient, subject: merged.subject, body: merged.notes || null, direction: merged.direction, status: merged.status, email_date: merged.emailDate || null }) });
    const saved = mapBackendEmail(response, data.records); setData((prev) => ({ ...prev, emails: prev.emails.map((item) => item.id === id ? saved : item) })); return saved;
  };

  const deleteEmail = async (id) => {
    const existing = data.emails.find((item) => item.id === id); if (!existing?.backendId) throw new Error("Email entry not found.");
    await apiRequest(`/api/emails/${existing.backendId}`, { method: "DELETE" }); setData((prev) => ({ ...prev, emails: prev.emails.filter((item) => item.id !== id) }));
  };

  const sendRecordEmail = async ({ recordId, to, subject, body, attachments = [] }) => {
    const record = data.records.find((item) => item.id === recordId);
    let response;
    if (attachments.length) {
      const combinedSize = attachments.reduce((sum, file) => sum + file.size, 0);
      if (combinedSize > 5 * 1024 * 1024) throw new Error("Combined attachment size must not exceed 5 MB.");
      const form = new FormData();
      form.append("to", to);
      form.append("subject", subject);
      form.append("body", body);
      if (record?.backendId) form.append("record_id", String(record.backendId));
      attachments.forEach((file) => form.append("attachments", file));
      const token = localStorage.getItem("access_token");
      const result = await fetch(`${API_BASE_URL}/api/emails/send-with-attachments`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: form,
      });
      handleUnauthorizedResponse(result);
      const responseText = await result.text();
      let payload;
      try { payload = JSON.parse(responseText); } catch { payload = { detail: responseText }; }
      if (!result.ok) throw new Error(typeof payload.detail === "string" ? payload.detail : "Email could not be sent.");
      response = payload;
    } else {
      response = await apiRequest("/api/emails/send", { method: "POST", body: JSON.stringify({ record_id: record?.backendId ?? null, to, subject, body }) });
    }
    const saved = mapBackendEmail(response, data.records);
    setData((prev) => ({ ...prev, emails: [...prev.emails, saved] }));
    return saved;
  };

  // SETTINGS

  const updateSettings = (updates) => {
    setData((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...updates,
      },
    }));
  };

  const resetData = () => {
    // Do not delete backend records when resetting local settings.
    setData((prev) => ({
      ...prev,
      settings: initialData.settings,
    }));
  };

  const reloadRecords = () => {
    setRecordsError("");
    setRecordsReloadKey((key) => key + 1);
  };

  const value = {
    records: data.records,
    recordsLoading,
    recordsError,
    reloadRecords,
    followUps: data.followUps,
    emails: data.emails,
    settings: data.settings,

    addRecord,
    getNextRecordId,
    updateRecord,
    addRecordUpdate,
    deleteRecord,

    addFollowUp,
    updateFollowUp,
    deleteFollowUp,

    addEmail,
    updateEmail,
    deleteEmail,
    sendRecordEmail,

    updateSettings,
    resetData,

    selectedRecordId,
    openRecord: setSelectedRecordId,
    closeRecord: () => setSelectedRecordId(null),
  };

  return (
    <OpsTrackContext.Provider value={value}>
      {children}
    </OpsTrackContext.Provider>
  );
}

export function useOpsTrack() {
  const context = useContext(OpsTrackContext);

  if (!context) {
    throw new Error(
      "useOpsTrack must be used inside OpsTrackProvider"
    );
  }

  return context;
}
