import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Icon from "../components/common/Icon.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useSocket } from "../context/SocketContext.jsx";
import {
  closeConversation,
  deleteMessage,
  fetchConversation,
  fetchConversations,
  fetchMessages,
  markConversationRead,
  sendImageMessage,
  sendTextMessage,
} from "../services/chatService.js";
import { compressListingImage } from "../utils/imageCompression.js";
import { formatPrice, formatRelativeDate } from "../utils/dateFormatter.js";

export default function Chat() {
  const { user } = useAuth();
  const { socket, onlineUsers } = useSocket();
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const data = await fetchConversations();
      setConversations(data.conversations);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Your conversations couldn’t be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!socket) return undefined;
    socket.on("newMessage", load);
    socket.on("conversationRead", load);
    socket.on("conversationUpdated", load);
    socket.on("connect", load);
    return () => { socket.off("newMessage", load); socket.off("conversationRead", load); socket.off("conversationUpdated", load); socket.off("connect", load); };
  }, [socket, load]);

  return (
    <section className="mx-auto max-w-[1080px] overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-[0_18px_60px_rgba(20,30,48,0.07)]">
      <header className="flex items-center justify-between border-b border-slate-100 px-5 py-5 sm:px-7">
        <div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-lime-700">Campus conversations</p><h1 className="mt-1 text-2xl font-bold tracking-tight">Messages</h1></div>
        <span className="rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-bold text-slate-500">{conversations.length} chats</span>
      </header>
      {error && <div role="alert" className="m-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}<button type="button" onClick={load} className="ml-2 font-bold underline">Try again</button></div>}
      {loading ? <ConversationSkeleton /> : conversations.length ? <div className="divide-y divide-slate-100">
        {conversations.map((conversation) => <ConversationRow key={conversation._id} conversation={conversation} onlineUsers={onlineUsers} currentUserId={user.id} />)}
      </div> : <div className="px-6 py-16 text-center"><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-lime-100 text-lime-800"><Icon name="chat" size={26} /></span><h2 className="mt-5 text-xl font-bold">Your next good deal starts with hello.</h2><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">Ask a seller about something you like. Your conversations will stay here so you can coordinate pickup and payment.</p><Link to="/search" className="mt-5 inline-flex rounded-full bg-campus-ink px-5 py-2.5 text-sm font-bold text-white">Find something to ask about</Link></div>}
    </section>
  );
}

function ConversationRow({ conversation, onlineUsers, currentUserId }) {
  const peer = conversation.peer || {};
  const product = conversation.productId || {};
  const presence = onlineUsers[peer._id];
  const online = presence?.online ?? peer.online;
  const image = product.images?.[0];
  const productUnavailable = product.isDeleted || product.isArchived || !product._id;
  return (
    <Link to={`/chat/${conversation._id}`} className="flex items-center gap-3 px-4 py-4 transition hover:bg-slate-50 sm:gap-4 sm:px-7">
      <div className="relative shrink-0"><UserAvatar user={peer} size="large" />{online && <span className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-[3px] border-white bg-emerald-500" aria-label="Online" />}</div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-3"><p className={`truncate text-sm ${conversation.unreadCount ? "font-extrabold text-slate-950" : "font-bold text-slate-800"}`}>{peer.name || "Campus member"}</p><time className="shrink-0 text-[10px] text-slate-400">{conversation.lastMessageAt ? formatRelativeDate(conversation.lastMessageAt) : formatRelativeDate(conversation.createdAt)}</time></div>
        <p className={`mt-1 truncate text-xs ${conversation.unreadCount ? "font-bold text-slate-700" : "text-slate-500"}`}>{conversation.lastMessage || "Start the conversation"}</p>
        <p className="mt-1 truncate text-[10px] font-semibold text-slate-400">{productUnavailable ? "Unavailable listing" : product.title}{conversation.status === "Closed" ? " · Closed" : ""}</p>
      </div>
      <div className="relative hidden h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:block">{image && <img src={image} alt="" className="h-full w-full object-cover" />}{conversation.unreadCount > 0 && <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-blue-500" />}</div>
      {conversation.unreadCount > 0 && <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-blue-600 px-1.5 text-[10px] font-black text-white sm:hidden">{conversation.unreadCount > 9 ? "9+" : conversation.unreadCount}</span>}
    </Link>
  );
}

export function ChatConversation() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { socket, onlineUsers, connected, setActiveConversationId, refreshUnread } = useSocket();
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [typing, setTyping] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const messagesEndRef = useRef(null);
  const lastMessageIdRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const fileInputRef = useRef(null);

  const mergeMessages = useCallback((incoming) => {
    if (!incoming?.length) return;
    setMessages((current) => {
      const byId = new Map(current.map((message) => [message._id, message]));
      incoming.forEach((message) => byId.set(message._id, message));
      const ordered = [...byId.values()].sort((a, b) => new Date(a.sentAt) - new Date(b.sentAt));
      lastMessageIdRef.current = ordered.at(-1)?._id || lastMessageIdRef.current;
      return ordered;
    });
  }, []);

  const syncMissed = useCallback(async () => {
    try {
      const incoming = await fetchMessages(conversationId, lastMessageIdRef.current);
      mergeMessages(incoming);
    } catch {
      // The REST history remains available when the socket reconnects.
    }
  }, [conversationId, mergeMessages]);

  const readConversation = useCallback(async () => {
    await markConversationRead(conversationId).catch(() => {});
    refreshUnread();
  }, [conversationId, refreshUnread]);

  useEffect(() => {
    let active = true;
    setLoading(true); setError(""); setConversation(null); setMessages([]); lastMessageIdRef.current = null;
    setActiveConversationId(conversationId);
    Promise.all([fetchConversation(conversationId), fetchMessages(conversationId)])
      .then(([details, history]) => {
        if (!active) return;
        setConversation(details);
        mergeMessages(history);
        readConversation();
      })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || "This conversation couldn’t be opened."); })
      .finally(() => { if (active) setLoading(false); });
    return () => {
      active = false;
      setActiveConversationId(null);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      socket?.emit("stopTyping", { conversationId });
    };
  }, [conversationId, mergeMessages, readConversation, setActiveConversationId, socket]);

  useEffect(() => {
    if (!socket) return undefined;
    const joinAndSync = () => {
      socket.emit("joinConversation", { conversationId });
      syncMissed();
    };
    const onMessage = (event) => {
      if (event.conversationId !== conversationId) return;
      mergeMessages([event.message]);
      readConversation();
      if (event.message?.messageType === "System") fetchConversation(conversationId).then(setConversation).catch(() => {});
    };
    const onUpdate = ({ message }) => {
      if (message?.conversationId === conversationId) mergeMessages([message]);
    };
    const onTyping = (event) => { if (event.conversationId === conversationId && event.userId !== user.id) setTyping(true); };
    const onStopTyping = (event) => { if (event.conversationId === conversationId && event.userId !== user.id) setTyping(false); };
    const onDisconnect = () => setTyping(false);
    const onClosed = ({ conversationId: closedId }) => { if (closedId === conversationId) setConversation((current) => current ? { ...current, status: "Closed" } : current); };
    socket.on("connect", joinAndSync);
    socket.on("newMessage", onMessage);
    socket.on("messageUpdated", onUpdate);
    socket.on("typing", onTyping);
    socket.on("stopTyping", onStopTyping);
    socket.on("conversationClosed", onClosed);
    socket.on("disconnect", onDisconnect);
    if (socket.connected) joinAndSync();
    return () => {
      socket.off("connect", joinAndSync);
      socket.off("newMessage", onMessage);
      socket.off("messageUpdated", onUpdate);
      socket.off("typing", onTyping);
      socket.off("stopTyping", onStopTyping);
      socket.off("conversationClosed", onClosed);
      socket.off("disconnect", onDisconnect);
    };
  }, [socket, conversationId, syncMissed, mergeMessages, readConversation, user.id]);

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages.length, typing]);

  const send = async (event) => {
    event.preventDefault();
    const content = draft.trim();
    if (!content || sending || conversation?.status === "Closed") return;
    setSending(true); setActionError(""); setDraft("");
    socket?.emit("stopTyping", { conversationId });
    try {
      if (socket?.connected) {
        const result = await new Promise((resolve) => {
          const timeout = setTimeout(() => resolve(null), 6000);
          socket.emit("sendMessage", { conversationId, content, messageType: "Text" }, (payload) => { clearTimeout(timeout); resolve(payload); });
        });
        if (result?.error) throw new Error(result.error);
        if (result?.message) mergeMessages([result.message]);
        else mergeMessages([await sendTextMessage(conversationId, content)]);
      } else mergeMessages([await sendTextMessage(conversationId, content)]);
    } catch (requestError) {
      setDraft(content);
      setActionError(requestError.message || requestError.response?.data?.message || "Your message couldn’t be sent.");
    } finally { setSending(false); }
  };

  const onDraftChange = (event) => {
    setDraft(event.target.value);
    if (!socket?.connected) return;
    socket.emit("typing", { conversationId });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => socket.emit("stopTyping", { conversationId }), 1800);
  };

  const sendPhoto = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setSending(true); setActionError("");
    try {
      const compressed = await compressListingImage(file);
      mergeMessages([await sendImageMessage(conversationId, compressed)]);
    } catch (requestError) {
      setActionError(requestError.response?.data?.message || requestError.message || "Your image couldn’t be sent.");
    } finally { setSending(false); }
  };

  const close = async () => {
    if (!window.confirm("Close this conversation? You can still read its messages.")) return;
    try { const updated = await closeConversation(conversationId); setConversation((current) => ({ ...current, ...updated })); refreshUnread(); }
    catch (requestError) { setActionError(requestError.response?.data?.message || "This conversation couldn’t be closed."); }
  };

  if (loading) return <div className="mx-auto max-w-[1000px] animate-pulse overflow-hidden rounded-[28px] border border-slate-200 bg-white"><div className="h-20 border-b border-slate-100 bg-slate-50" /><div className="h-[60vh]" /></div>;
  if (error || !conversation) return <section className="mx-auto max-w-2xl rounded-[28px] border border-slate-200 bg-white px-6 py-16 text-center"><p className="text-lg font-bold">Conversation unavailable</p><p className="mt-2 text-sm text-slate-500">{error || "This chat could not be found."}</p><Link to="/chat" className="mt-5 inline-flex rounded-full bg-campus-ink px-5 py-2.5 text-sm font-bold text-white">Back to messages</Link></section>;

  const peer = conversation.peer || {};
  const product = conversation.productId || {};
  const presence = onlineUsers[peer._id];
  const isOnline = presence?.online ?? peer.online;
  const lastSeen = presence?.lastSeenAt || conversation.lastSeenAt || peer.lastSeenAt;
  const isClosed = conversation.status === "Closed";

  return (
    <section className="mx-auto flex h-[calc(100dvh-200px)] min-h-[520px] max-w-[1000px] flex-col overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-[0_18px_60px_rgba(20,30,48,0.08)]">
      <header className="flex shrink-0 items-center gap-3 border-b border-slate-100 px-4 py-3 sm:px-6">
        <button type="button" onClick={() => navigate("/chat")} aria-label="Back to messages" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700 sm:hidden"><span aria-hidden="true">←</span></button>
        <UserAvatar user={peer} />
        <div className="min-w-0 flex-1"><p className="truncate text-sm font-extrabold">{peer.name || "Campus member"}</p><p className="mt-0.5 text-[11px] text-slate-500">{isOnline ? <span className="font-bold text-emerald-600">Online</span> : lastSeen ? `Last seen ${formatRelativeDate(lastSeen)}` : "Offline"}{!connected && <span className="ml-2 text-amber-700">· Reconnecting…</span>}{typing && <span className="ml-2 font-semibold text-lime-700">· typing…</span>}</p></div>
        {!isClosed && <button type="button" onClick={close} className="rounded-full border border-slate-200 px-3 py-2 text-[10px] font-bold text-slate-500 hover:bg-slate-50 sm:px-4 sm:text-xs">Close chat</button>}
      </header>

      <div className="shrink-0 border-b border-slate-100 bg-slate-50/70 p-3 sm:px-6 sm:py-4">
        <ProductContext product={product} />
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto bg-[#f8f9f6] px-3 py-5 sm:px-7" aria-live="polite">
        {messages.length === 0 && <p className="mx-auto max-w-xs rounded-2xl bg-white px-4 py-3 text-center text-xs leading-5 text-slate-500 shadow-sm">Say hello and ask about the item. Your messages are private to this conversation.</p>}
        {messages.map((message) => <ChatMessage key={message._id} message={message} currentUserId={user.id} onDelete={async () => { try { mergeMessages([await deleteMessage(message._id)]); } catch { setActionError("This message couldn’t be deleted."); } }} />)}
        <div ref={messagesEndRef} />
      </div>

      {actionError && <p className="mx-4 mt-2 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700" role="alert">{actionError}</p>}
      {isClosed ? <div className="shrink-0 border-t border-slate-100 bg-white px-5 py-4 text-center text-xs font-semibold text-slate-500">This conversation is closed. Its messages are still available.</div> : <form onSubmit={send} className="flex shrink-0 items-end gap-2 border-t border-slate-100 bg-white p-3 sm:gap-3 sm:px-5 sm:py-4">
        <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={sendPhoto} className="sr-only" />
        <button type="button" disabled={sending} onClick={() => fileInputRef.current?.click()} aria-label="Attach an image" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-lime-100 text-lime-900 transition hover:bg-lime-200 disabled:opacity-50"><Icon name="plus" size={21} /></button>
        <textarea rows={1} value={draft} onChange={onDraftChange} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); send(event); } }} placeholder="Write a message…" maxLength={5000} className="max-h-28 min-h-11 flex-1 resize-y rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-lime-400 focus:bg-white" aria-label="Message" />
        <button type="submit" disabled={sending || !draft.trim()} aria-label="Send message" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-campus-ink text-campus-lime transition hover:bg-slate-800 disabled:opacity-40"><Icon name="arrow" size={19} /></button>
      </form>}
    </section>
  );
}

function ProductContext({ product }) {
  const unavailable = product.isDeleted || product.isArchived || !product._id;
  const content = <><span className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-slate-200">{product.images?.[0] && <img src={product.images[0]} alt="" className="h-full w-full object-cover" />}</span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-extrabold text-slate-800">{product.title || "Unavailable listing"}</span><span className="mt-1 block text-[10px] font-semibold text-slate-500">{product.listingType === "Donate" ? "FREE" : formatPrice(product.price)} · {unavailable ? "Unavailable" : product.productStatus}</span></span><Icon name="arrow" size={16} className="shrink-0 text-slate-400" /></>;
  return unavailable ? <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-2.5 opacity-70">{content}</div> : <Link to={`/product/${product._id}`} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-2.5 transition hover:border-lime-300">{content}</Link>;
}

function ChatMessage({ message, currentUserId, onDelete }) {
  if (message.messageType === "System" || !message.senderId) return <p className="mx-auto my-2 max-w-[85%] rounded-full bg-slate-200/70 px-4 py-2 text-center text-[10px] font-medium leading-4 text-slate-600">{message.content}</p>;
  const senderId = String(message.senderId?._id || message.senderId);
  const mine = senderId === String(currentUserId);
  const deleted = message.isDeleted;
  return (
    <div className={`group flex ${mine ? "justify-end" : "justify-start"}`}>
      <div className={`relative max-w-[86%] rounded-[20px] px-3.5 py-2.5 shadow-sm sm:max-w-[72%] ${mine ? "rounded-br-md bg-campus-ink text-white" : "rounded-bl-md border border-slate-200 bg-white text-slate-800"}`}>
        {deleted ? <p className="text-xs italic opacity-65">This message was deleted</p> : message.messageType === "Image" ? <a href={message.content} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl"><img src={message.content} alt="Shared in chat" loading="lazy" className="max-h-80 max-w-full rounded-xl object-contain" /></a> : <p className="whitespace-pre-wrap break-words text-sm leading-5">{message.content}</p>}
        <div className={`mt-1 flex items-center justify-end gap-2 text-[9px] ${mine ? "text-white/55" : "text-slate-400"}`}><time dateTime={message.sentAt}>{new Date(message.sentAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</time>{mine && !deleted && <button type="button" onClick={onDelete} className="opacity-0 transition hover:underline focus:opacity-100 group-hover:opacity-70">Delete</button>}</div>
      </div>
    </div>
  );
}

function UserAvatar({ user = {}, size = "normal" }) {
  const classes = size === "large" ? "h-12 w-12" : "h-10 w-10";
  return user.profileImage ? <img src={user.profileImage} alt="" referrerPolicy="no-referrer" className={`${classes} shrink-0 rounded-full object-cover`} /> : <span className={`${classes} flex shrink-0 items-center justify-center rounded-full bg-lime-100 text-sm font-black text-lime-900`}>{user.name?.[0]?.toUpperCase() || "C"}</span>;
}

function ConversationSkeleton() {
  return <div className="divide-y divide-slate-100">{Array.from({ length: 5 }, (_, index) => <div key={index} className="flex animate-pulse items-center gap-4 px-5 py-5"><span className="h-12 w-12 rounded-full bg-slate-100" /><span className="flex-1 space-y-2"><span className="block h-3 w-1/3 rounded bg-slate-100" /><span className="block h-3 w-3/4 rounded bg-slate-100" /></span></div>)}</div>;
}
