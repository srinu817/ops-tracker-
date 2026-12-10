const COMPLETED_STATUSES = new Set([
  "cancelled",
  "closed",
  "completed",
  "done",
  "resolved",
]);

export function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addCalendarDays(dateKey, days) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(year, month - 1, day + days);
  return localDateKey(date);
}

export function getDefaultTodoDateRange(now = new Date()) {
  const fromDate = localDateKey(now);
  return { fromDate, toDate: addCalendarDays(fromDate, 7) };
}

export function validateTodoDateRange(fromDate, toDate) {
  if (!fromDate || !toDate) return "Choose both a From Date and a To Date.";
  if (fromDate > toDate) return "From Date must be on or before To Date.";
  return "";
}

export function getRecordDueDate(record) {
  const value = record.extendedDueDate || record.dueDate;
  if (typeof value !== "string") return "";
  const dateOnly = value.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
  if (dateOnly) return dateOnly;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "" : localDateKey(parsed);
}

export function isCompletedRecord(record) {
  return COMPLETED_STATUSES.has(String(record.status || "").toLowerCase());
}

export function filterAndSortTodos(records, filters) {
  const query = filters.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matching = records.filter((record) => {
    const dueDate = getRecordDueDate(record);
    if (!dueDate || isCompletedRecord(record)) return false;
    if (filters.fromDate && dueDate < filters.fromDate) return false;
    if (filters.toDate && dueDate > filters.toDate) return false;
    if (filters.status !== "All" && record.status !== filters.status) return false;
    if (filters.priority !== "All" && record.priority !== filters.priority) return false;
    if (filters.type !== "All" && record.type !== filters.type) return false;
    if (filters.assignedTo !== "All" && record.assignedTo !== filters.assignedTo) return false;
    if (filters.department !== "All" && record.department !== filters.department) return false;
    if (filters.team !== "All" && record.team !== filters.team) return false;

    const searchable = [
      record.title,
      record.id,
      record.backendId,
      record.description,
      record.assignedTo,
      record.type,
      record.status,
      record.priority,
      record.department,
      record.team,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return query.every((term) => searchable.includes(term));
  });

  return matching.sort((left, right) => {
    const dueDateOrder = getRecordDueDate(left).localeCompare(getRecordDueDate(right));
    return filters.sortDirection === "desc" ? -dueDateOrder : dueDateOrder;
  });
}

export function getOverdueTodos(records, filters, today) {
  return filterAndSortTodos(records, {
    ...filters,
    fromDate: "",
    toDate: "",
  }).filter((record) => getRecordDueDate(record) < today);
}
