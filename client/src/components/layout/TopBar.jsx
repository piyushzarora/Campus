import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { useSocket } from "../../context/SocketContext.jsx";
import Icon from "../common/Icon.jsx";
import { fetchNotifications, markAllNotificationsRead } from "../../services/notificationService.js";
import { formatRelativeDate } from "../../utils/dateFormatter.js";

function initials(name = "") {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "C";
}

export default function TopBar() {
  const { user } = useAuth();
  const { socket } = useSocket();
  const navigate = useNavigate();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState("");

  const loadNotifications = useCallback(async () => {
    if (!user?.id) return;
    setNotificationsLoading(true);
    setNotificationsError("");
    try {
      const result = await fetchNotifications();
      setNotifications(result.notifications);
      setUnreadCount(result.unreadCount);
    } catch (error) {
      setNotificationsError(error.response?.data?.message || "Notifications are unavailable right now.");
    } finally { setNotificationsLoading(false); }
  }, [user?.id]);

  useEffect(() => { if (user?.id) loadNotifications(); else { setNotifications([]); setUnreadCount(0); } }, [user?.id, loadNotifications]);
  useEffect(() => {
    if (!socket) return undefined;
    socket.on("newMessage", loadNotifications);
    socket.on("conversationUpdated", loadNotifications);
    socket.on("verificationUpdated", loadNotifications);
    socket.on("moderationNotice", loadNotifications);
    return () => {
      socket.off("newMessage", loadNotifications);
      socket.off("conversationUpdated", loadNotifications);
      socket.off("verificationUpdated", loadNotifications);
      socket.off("moderationNotice", loadNotifications);
    };
  }, [socket, loadNotifications]);

  const showNotifications = () => {
    if (!user) { navigate("/login"); return; }
    const nextOpen = !notificationsOpen;
    setNotificationsOpen(nextOpen);
    if (nextOpen) loadNotifications();
  };

  const markAllRead = async () => {
    try {
      await markAllNotificationsRead();
      setNotifications((items) => items.map((item) => ({ ...item, unread: false })));
      setUnreadCount(0);
    } catch (error) {
      setNotificationsError(error.response?.data?.message || "We couldn’t update notifications.");
    }
  };

  const openNotification = async (notification) => {
    if (notification.unread) await markAllRead();
    setNotificationsOpen(false);
    navigate(notification.href || "/");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur-xl">
      <div className="mx-auto flex h-[72px] max-w-[1440px] items-center gap-4 px-4 sm:px-6 lg:px-10">
        <Link to="/" className="group flex shrink-0 items-center gap-2.5" aria-label="CAMPUS home">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-campus-ink text-campus-lime shadow-sm transition-transform group-hover:-rotate-6">
            <Icon name="box" size={21} strokeWidth={2} />
          </span>
          <span className="text-[21px] font-black tracking-[-0.07em] text-campus-ink">CAMPUS<span className="text-campus-lime">.</span></span>
        </Link>

        <button
          type="button"
          onClick={() => navigate("/search")}
          className="mx-auto hidden h-11 w-full max-w-[560px] items-center gap-3 rounded-full border border-slate-200 bg-slate-50 px-4 text-left text-sm text-slate-500 transition hover:border-lime-300 hover:bg-white md:flex"
          aria-label="Open marketplace search"
        >
          <Icon name="search" size={19} className="text-lime-600" />
          <span className="flex-1">What are you looking for?</span>
          <span className="hidden rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-400 shadow-sm lg:inline">Search campus finds</span>
        </button>

        <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            aria-label="Notifications"
            aria-expanded={notificationsOpen}
            aria-controls="campus-notifications-panel"
            title="Notifications"
            className="relative flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition hover:border-lime-300 hover:text-campus-ink"
            onClick={showNotifications}
          >
            <Icon name="bell" size={19} />
            {unreadCount > 0 && <span className="absolute -right-1 -top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full border-2 border-white bg-rose-600 px-1 text-[9px] font-black leading-none text-white">{unreadCount > 9 ? "9+" : unreadCount}</span>}
          </button>
          <Link
            to={user ? "/profile" : "/login"}
            className="flex h-10 items-center gap-2 rounded-full border border-slate-200 bg-white p-1 pr-3 transition hover:border-lime-300"
            aria-label={user ? "Open your profile" : "Sign in"}
          >
            {user?.profileImage ? (
              <img src={user.profileImage} alt="" referrerPolicy="no-referrer" className="h-8 w-8 rounded-full object-cover" />
            ) : (
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-lime-100 text-xs font-bold text-lime-800">
                {user ? initials(user.name) : <Icon name="user" size={17} />}
              </span>
            )}
            <span className="hidden text-sm font-semibold text-campus-ink sm:block">{user ? "Profile" : "Sign in"}</span>
          </Link>
          {user?.isAdmin && <Link to="/admin" className="hidden rounded-full bg-campus-ink px-3 py-2 text-[11px] font-bold text-white hover:bg-slate-700 sm:inline-flex">Admin</Link>}
        </div>
      </div>
      <NotificationToast visible={notificationsOpen} onClose={() => setNotificationsOpen(false)} notifications={notifications} loading={notificationsLoading} error={notificationsError} unreadCount={unreadCount} onRetry={loadNotifications} onMarkAllRead={markAllRead} onOpen={openNotification} signedIn={Boolean(user)} />
    </header>
  );
}

function NotificationToast({ visible, onClose, notifications, loading, error, unreadCount, onRetry, onMarkAllRead, onOpen, signedIn }) {
  useEffect(() => {
    if (!visible) return undefined;
    const dismissOnEscape = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", dismissOnEscape);
    return () => window.removeEventListener("keydown", dismissOnEscape);
  }, [visible, onClose]);

  if (!visible) return null;
  return (
    <section id="campus-notifications-panel" className="absolute right-3 top-[calc(100%_+_10px)] z-50 w-[min(390px,calc(100vw_-_24px))] overflow-hidden rounded-[22px] border border-slate-200 bg-white text-sm shadow-2xl sm:right-8" aria-label="Notifications">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3"><div><p className="font-extrabold text-campus-ink">Campus updates</p><p className="mt-0.5 text-[10px] text-slate-400">{unreadCount ? `${unreadCount} unread` : "You're all caught up"}</p></div>{unreadCount > 0 && <button type="button" onClick={onMarkAllRead} className="shrink-0 text-[10px] font-bold text-blue-700 hover:underline">Mark all as read</button>}</div>
      <div className="max-h-[min(65vh,520px)] overflow-y-auto">
        {!signedIn && <div className="px-5 py-8 text-center text-xs text-slate-500">Sign in to see campus activity.</div>}
        {loading && <NotificationSkeleton />}
        {error && <div className="px-4 py-5 text-xs text-rose-700" role="alert">{error}<button type="button" onClick={onRetry} className="ml-2 font-bold underline">Try again</button></div>}
        {!loading && !error && signedIn && !notifications.length && <div className="px-5 py-8 text-center"><span className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-lime-100 text-lime-900"><Icon name="bell" size={19} /></span><p className="mt-3 text-xs font-bold text-slate-700">Nothing new just yet</p><p className="mt-1 text-[11px] text-slate-400">Messages and listing updates will show here.</p></div>}
        {!loading && notifications.map((item) => <button key={item.id} type="button" onClick={() => onOpen(item)} className={`flex w-full gap-3 border-b border-slate-100 px-4 py-3 text-left transition hover:bg-slate-50 ${item.unread ? "bg-lime-50/60" : "bg-white"}`}><span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${item.unread ? "bg-lime-600" : "bg-transparent"}`} /><span className="min-w-0 flex-1"><span className={`block text-xs leading-5 ${item.unread ? "font-extrabold text-slate-900" : "font-medium text-slate-700"}`}>{item.title}</span>{item.body && <span className="mt-0.5 block truncate text-[10px] text-slate-400">{item.body}</span>}<time className="mt-1 block text-[9px] text-slate-400">{formatRelativeDate(item.createdAt)}</time></span></button>)}
      </div>
    </section>
  );
}

function NotificationSkeleton() {
  return <div className="space-y-3 p-4" aria-label="Loading notifications">{Array.from({ length: 4 }, (_, index) => <div key={index} className="flex animate-pulse gap-3"><span className="mt-1 h-2 w-2 rounded-full bg-slate-100" /><span className="flex-1 space-y-2"><span className="block h-3 w-4/5 rounded bg-slate-100" /><span className="block h-3 w-1/2 rounded bg-slate-100" /></span></div>)}</div>;
}
