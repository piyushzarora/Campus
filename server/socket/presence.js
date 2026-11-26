const socketsByUser = new Map();

export function addSocket(userId, socketId) {
  const sockets = socketsByUser.get(String(userId)) || new Set();
  sockets.add(socketId);
  socketsByUser.set(String(userId), sockets);
  return sockets.size === 1;
}

export function removeSocket(userId, socketId) {
  const key = String(userId);
  const sockets = socketsByUser.get(key);
  if (!sockets) return true;
  sockets.delete(socketId);
  if (sockets.size) return false;
  socketsByUser.delete(key);
  return true;
}

export function isOnline(userId) {
  return Boolean(socketsByUser.get(String(userId))?.size);
}
