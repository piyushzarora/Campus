import { api } from "./api.js";

export async function fetchConversations() {
  const { data } = await api.get("/conversations");
  return data;
}

export async function createConversation(productId) {
  const { data } = await api.post("/conversations", { productId });
  return data.conversation;
}

export async function fetchConversation(conversationId) {
  const { data } = await api.get(`/conversations/${conversationId}`);
  return data.conversation;
}

export async function fetchMessages(conversationId, afterId) {
  const { data } = await api.get(`/conversations/${conversationId}/messages`, {
    params: afterId ? { afterId, limit: 200 } : { limit: 200 },
  });
  return data.messages;
}

export async function sendTextMessage(conversationId, content) {
  const { data } = await api.post(`/conversations/${conversationId}/messages`, { content });
  return data.message;
}

export async function sendImageMessage(conversationId, file) {
  const form = new FormData();
  form.append("image", file);
  const { data } = await api.post(`/conversations/${conversationId}/images`, form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data.message;
}

export async function markConversationRead(conversationId) {
  const { data } = await api.patch(`/conversations/${conversationId}/read`);
  return data;
}

export async function closeConversation(conversationId) {
  const { data } = await api.patch(`/conversations/${conversationId}/close`);
  return data.conversation;
}

export async function deleteMessage(messageId) {
  const { data } = await api.delete(`/messages/${messageId}`);
  return data.message;
}
