import { apiRequest } from "./api";

export function sendEmail({ to, subject, body }) {
  return apiRequest("/api/emails/send", {
    method: "POST",
    body: JSON.stringify({ to, subject, body }),
  });
}
