let io;

export function setSocketServer(server) {
  io = server;
}

export function emitToUser(userId, event, payload) {
  if (io && userId) io.to(String(userId)).emit(event, payload);
}

export function emitToConversation(participantIds, event, payload) {
  if (!io) return;
  for (const userId of new Set(participantIds.filter(Boolean).map(String))) {
    io.to(userId).emit(event, payload);
  }
}

export function emitToConversationRoom(conversationId, event, payload) {
  io?.to(`conversation:${conversationId}`).emit(event, payload);
}
