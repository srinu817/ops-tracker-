export function parseDateSafely(value) {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  if (typeof value === "string") {
    const isoDateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (isoDateOnly) {
      const year = Number(isoDateOnly[1]);
      const month = Number(isoDateOnly[2]);
      const day = Number(isoDateOnly[3]);
      const date = new Date(year, month - 1, day);
      return date.getFullYear() === year &&
        date.getMonth() === month - 1 &&
        date.getDate() === day
        ? date
        : null;
    }

    const displayDateOnly = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
    if (displayDateOnly) {
      const day = Number(displayDateOnly[1]);
      const month = Number(displayDateOnly[2]);
      const year = Number(displayDateOnly[3]);
      const date = new Date(year, month - 1, day);
      return date.getFullYear() === year &&
        date.getMonth() === month - 1 &&
        date.getDate() === day
        ? date
        : null;
    }
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value) {
  const date = parseDateSafely(value);
  if (!date) return "";
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${day}/${month}/${date.getFullYear()}`;
}

export function formatDateDDMMYYYY(value) {
  return formatDate(value);
}

export function formatDateTime(value) {
  const date = parseDateSafely(value);
  if (!date) return "";
  const dateText = formatDate(date);
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${dateText} ${hours}:${minutes}`;
}

export function formatDateForInput(value) {
  if (!value) return "";
  if (typeof value === "string") {
    const isoDateOnly = /^(\d{4}-\d{2}-\d{2})(?:$|T)/.exec(value);
    if (isoDateOnly) return isoDateOnly[1];

    const displayDateOnly = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
    if (displayDateOnly) {
      return `${displayDateOnly[3]}-${displayDateOnly[2]}-${displayDateOnly[1]}`;
    }
  }

  const date = parseDateSafely(value);
  if (!date) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseDateDDMMYYYY(value) {
  const date = parseDateSafely(value);
  if (!date) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
