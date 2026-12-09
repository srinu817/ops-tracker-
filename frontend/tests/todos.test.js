import assert from "node:assert/strict";
import test from "node:test";
import {
  addCalendarDays,
  filterAndSortTodos,
  getDefaultTodoDateRange,
  getOverdueTodos,
  getRecordDueDate,
  validateTodoDateRange,
} from "../src/utils/todos.js";

const records = [
  {
    id: "TSK-0",
    title: "Overdue preparation",
    type: "Task",
    status: "Open",
    priority: "Medium",
    dueDate: "2025-12-07",
  },
  {
    id: "TSK-1",
    title: "Deploy API",
    description: "Production patch",
    type: "Task",
    status: "Open",
    priority: "High",
    dueDate: "2025-12-09",
    assignedTo: "Alex",
    department: "Operations",
    team: "Platform",
  },
  {
    id: "ISS-2",
    title: "Investigate outage",
    description: "Database",
    type: "Issue",
    status: "In Progress",
    priority: "Critical",
    dueDate: "2025-12-08",
    assignedTo: "Jordan",
    department: "Development",
    team: "Data",
  },
  {
    id: "REC-3",
    title: "Legacy patch",
    description: "",
    type: "Patch",
    status: "Open",
    priority: "Low",
    dueDate: "2025-12-10",
    extendedDueDate: "2025-12-11",
    assignedTo: "Alex",
    department: "Operations",
    team: "Platform",
  },
  {
    id: "TSK-4",
    title: "Completed task",
    type: "Task",
    status: "Closed",
    priority: "High",
    dueDate: "2025-12-09",
    assignedTo: "Alex",
  },
  {
    id: "TSK-5",
    title: "No due date",
    type: "Task",
    status: "Open",
    priority: "Medium",
    dueDate: "",
  },
];

test("default range uses local calendar dates across month and year boundaries", () => {
  assert.deepEqual(
    getDefaultTodoDateRange(new Date(2025, 11, 31, 23, 30)),
    { fromDate: "2025-12-31", toDate: "2026-01-02" }
  );
  assert.equal(addCalendarDays("2025-12-08", 2), "2025-12-10");
});

test("effective due date prefers the extended deadline and excludes completed or undated records", () => {
  assert.equal(getRecordDueDate(records[3]), "2025-12-11");
  const result = filterAndSortTodos(records, {
    fromDate: "2025-12-08",
    toDate: "2025-12-11",
    query: "",
    status: "All",
    priority: "All",
    type: "All",
    assignedTo: "All",
    department: "All",
    team: "All",
    sortDirection: "asc",
  });
  assert.deepEqual(result.map((record) => record.id), ["ISS-2", "TSK-1", "REC-3"]);
});

test("overdue records are separated from the date range and invalid ranges are rejected", () => {
  const allFilters = {
    fromDate: "2025-12-08",
    toDate: "2025-12-10",
    query: "",
    status: "All",
    priority: "All",
    type: "All",
    assignedTo: "All",
    department: "All",
    team: "All",
    sortDirection: "asc",
  };
  assert.deepEqual(
    getOverdueTodos(records, allFilters, "2025-12-08").map((record) => record.id),
    ["TSK-0"]
  );
  assert.equal(validateTodoDateRange("2025-12-10", "2025-12-08"), "From Date must be on or before To Date.");
  assert.equal(validateTodoDateRange("2025-12-08", "2025-12-10"), "");
});

test("search, filters, custom range, and sorting combine", () => {
  const filters = {
    fromDate: "2025-12-09",
    toDate: "2025-12-11",
    query: "api alex",
    status: "Open",
    priority: "High",
    type: "Task",
    assignedTo: "Alex",
    department: "Operations",
    team: "Platform",
    sortDirection: "desc",
  };
  assert.deepEqual(
    filterAndSortTodos(records, filters).map((record) => record.id),
    ["TSK-1"]
  );
  assert.deepEqual(
    filterAndSortTodos(records, {
      ...filters,
      query: "",
      status: "All",
      priority: "All",
      type: "All",
      assignedTo: "All",
      department: "All",
      team: "All",
      sortDirection: "desc",
    }).map((record) => record.id),
    ["REC-3", "TSK-1"]
  );
});
