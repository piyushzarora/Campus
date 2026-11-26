import { NavLink } from "react-router-dom";
import Icon from "../common/Icon.jsx";
import { useSocket } from "../../context/SocketContext.jsx";

const items = [
  { to: "/", label: "Home", icon: "home", end: true },
  { to: "/search", label: "Search", icon: "search" },
  { to: "/sell", label: "Sell", icon: "plus", action: true },
  { to: "/chat", label: "Chat", icon: "chat" },
  { to: "/profile", label: "Profile", icon: "user" },
];

export default function FloatingNavBar() {
  const { unreadCount } = useSocket();
  return (
    <nav aria-label="Main navigation" className="fixed inset-x-0 bottom-3 z-40 mx-auto flex w-[min(470px,calc(100%_-_24px))] items-center justify-between rounded-[28px] border border-white/80 bg-white/90 px-2 py-2 shadow-[0_14px_50px_rgba(16,19,29,0.18)] backdrop-blur-2xl sm:bottom-5 sm:px-3">
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) => [
            "relative flex min-w-[58px] flex-1 flex-col items-center justify-center gap-1 rounded-[20px] py-2 text-[10px] font-semibold transition sm:min-w-[70px] sm:text-[11px]",
            isActive ? "text-campus-ink" : "text-slate-500 hover:text-campus-ink",
          ].join(" ")}
        >
          {({ isActive }) => (
            <>
              <span className={[
                "relative flex h-8 w-10 items-center justify-center rounded-2xl transition",
                isActive ? "bg-lime-100 text-lime-800" : item.action ? "bg-campus-lime text-campus-ink shadow-sm" : "",
              ].join(" ")}>
                <Icon name={item.icon} size={20} strokeWidth={isActive ? 2.2 : 1.8} />
                {item.to === "/chat" && unreadCount > 0 && <span className="absolute -right-2 -top-2 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-white bg-rose-600 px-1 text-[9px] font-black leading-none text-white" aria-label={`${unreadCount} unread messages`}>{unreadCount > 99 ? "99+" : unreadCount}</span>}
                {item.action && <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-white bg-campus-ink" aria-hidden="true" />}
              </span>
              <span>{item.label}</span>
              {isActive && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-lime-600" aria-hidden="true" />}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
