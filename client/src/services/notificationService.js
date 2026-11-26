import { api } from "./api.js";

export async function fetchNotifications() {
  const { data } = await api.get("/notifications");
  return data;
}

export async function markAllNotificationsRead() {
  const { data } = await api.patch("/notifications/read");
  return data;
}
