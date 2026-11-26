import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { io } from "socket.io-client";
import { useAuth } from "./AuthContext.jsx";
import { api, getAccessToken } from "../services/api.js";

const SocketContext = createContext(null);

function socketOrigin() {
  return api.defaults.baseURL.replace(/\/api\/?$/, "");
}

export function SocketProvider({ children }) {
  const { user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState({});
  const [unreadCount, setUnreadCount] = useState(0);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const activeConversationRef = useRef(null);
  activeConversationRef.current = activeConversationId;

  const refreshUnread = useCallback(async () => {
    if (!user?.id) {
      setUnreadCount(0);
      return 0;
    }
    try {
      const { data } = await api.get("/conversations");
      const count = Number(data.unreadCount || 0);
      setUnreadCount(count);
      return count;
    } catch {
      return 0;
    }
  }, [user?.id]);

  useEffect(() => {
    let currentSocket;
    if (!user?.id || !getAccessToken()) {
      setSocket(null);
      setConnected(false);
      setOnlineUsers({});
      setActiveConversationId(null);
      setUnreadCount(0);
      return undefined;
    }
    currentSocket = io(socketOrigin(), {
      withCredentials: true,
      reconnection: true,
      auth: (callback) => callback({ token: getAccessToken() }),
    });
    setSocket(currentSocket);
    refreshUnread();
    currentSocket.on("connect", () => { setConnected(true); refreshUnread(); });
    currentSocket.on("disconnect", () => setConnected(false));
    currentSocket.on("userStatus", ({ userId, online, lastSeenAt }) => {
      if (userId) setOnlineUsers((current) => ({ ...current, [userId]: { online, lastSeenAt } }));
    });
    currentSocket.on("newMessage", ({ conversationId }) => {
      if (conversationId !== activeConversationRef.current) refreshUnread();
    });
    currentSocket.on("conversationRead", refreshUnread);
    currentSocket.on("conversationClosed", refreshUnread);
    currentSocket.on("conversationUpdated", refreshUnread);
    currentSocket.on("verificationUpdated", () => window.dispatchEvent(new Event("campus:profile-refresh")));
    currentSocket.on("accountSuspended", () => window.dispatchEvent(new Event("campus:auth-expired")));
    return () => {
      currentSocket.removeAllListeners();
      currentSocket.disconnect();
      setSocket(null);
      setConnected(false);
    };
  }, [user?.id, refreshUnread]);

  const value = useMemo(() => ({
    socket,
    connected,
    onlineUsers,
    unreadCount,
    refreshUnread,
    activeConversationId,
    setActiveConversationId,
  }), [socket, connected, onlineUsers, unreadCount, refreshUnread, activeConversationId]);

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

export function useSocket() {
  const context = useContext(SocketContext);
  if (!context) throw new Error("useSocket must be used inside a SocketProvider.");
  return context;
}
