import { Link, useLocation } from "react-router-dom";
import Icon from "../components/common/Icon.jsx";

export default function PlaceholderPage({ eyebrow = "CAMPUS", title = "Coming into view.", body = "This part of the marketplace is getting ready." }) {
  const location = useLocation();
  const isNotFound = location.pathname === "/not-found" || title.includes("couldn't find");

  return (
    <section className="mx-auto flex min-h-[55vh] max-w-3xl flex-col items-center justify-center rounded-[32px] border border-slate-200 bg-white px-6 py-12 text-center shadow-[0_15px_55px_rgba(20,30,48,0.05)] sm:px-12">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-lime-100 text-lime-800"><Icon name={isNotFound ? "search" : "sparkle"} size={26} /></span>
      <p className="mt-6 text-xs font-bold uppercase tracking-[0.2em] text-lime-700">{eyebrow}</p>
      <h1 className="mt-3 text-3xl font-bold tracking-[-0.05em] sm:text-4xl">{title}</h1>
      <p className="mt-3 max-w-md text-sm leading-6 text-slate-500">{body}</p>
      <Link to="/" className="mt-7 inline-flex items-center gap-2 rounded-full bg-campus-ink px-5 py-3 text-sm font-bold text-white transition hover:bg-slate-800"><Icon name="home" size={17} />Back to home</Link>
    </section>
  );
}
