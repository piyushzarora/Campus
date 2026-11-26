import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { api } from "../../services/api.js";
import Icon from "./Icon.jsx";

const reportReasons = ["Inappropriate content", "Spam or fake listing", "Prohibited item", "Suspicious user", "Other"];

export default function ReportButton({ targetType, targetId, targetOwnerId, compact = false }) {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(reportReasons[0]);
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const isSelf = user && (targetType === "User" ? String(user.id) === String(targetId) : String(user.id) === String(targetOwnerId));

  if (!targetId || isSelf || success) return success ? <span role="status" className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700"><span>✓</span> Report received</span> : null;

  const submit = async (event) => {
    event.preventDefault();
    if (!user) { navigate("/login", { state: { from: location } }); return; }
    setBusy(true); setError("");
    try {
      const { data } = await api.post("/reports", { targetType, targetId, reason, details });
      setSuccess(true);
      setOpen(false);
      setDetails("");
      if (data.message) setError("");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Your report couldn’t be sent.");
    } finally { setBusy(false); }
  };

  return <>
    <button type="button" onClick={() => user ? setOpen(true) : navigate("/login", { state: { from: location } })} className={`inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white font-bold text-slate-500 transition hover:border-rose-200 hover:text-rose-700 ${compact ? "px-3 py-2 text-[10px]" : "px-4 py-2.5 text-xs"}`}><Icon name="flag" size={15} />Report</button>
    {error && !open && <span className="sr-only" role="alert">{error}</span>}
    {open && <div className="fixed inset-0 z-[80] flex items-center justify-center bg-campus-ink/55 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}><section role="dialog" aria-modal="true" aria-labelledby="report-title" className="w-full max-w-md rounded-[26px] bg-white p-5 shadow-2xl sm:p-7"><div className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-rose-700">Help keep CAMPUS safe</p><h2 id="report-title" className="mt-1 text-xl font-bold">Report {targetType === "Product" ? "this listing" : "this profile"}</h2></div><button type="button" aria-label="Close report form" onClick={() => setOpen(false)} className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600"><Icon name="close" size={17} /></button></div><form onSubmit={submit} className="mt-5 space-y-4"><label className="block text-sm font-semibold text-slate-700">What’s the issue?<select value={reason} onChange={(event) => setReason(event.target.value)} className="form-control mt-2">{reportReasons.map((item) => <option key={item}>{item}</option>)}</select></label><label className="block text-sm font-semibold text-slate-700">{reason === "Other" ? "Tell us a little more *" : "Details (optional)"}<textarea value={details} onChange={(event) => setDetails(event.target.value)} maxLength={500} required={reason === "Other"} className="form-control mt-2 min-h-24 resize-y" placeholder="Share any details that could help our team review this." /></label>{error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700" role="alert">{error}</p>}<div className="flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" onClick={() => setOpen(false)} className="rounded-full border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600">Cancel</button><button type="submit" disabled={busy || (reason === "Other" && !details.trim())} className="rounded-full bg-rose-700 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">{busy ? "Sending…" : "Send report"}</button></div></form></section></div>}
  </>;
}
