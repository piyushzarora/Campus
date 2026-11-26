import { useCallback, useEffect, useState } from "react";
import Icon from "../components/common/Icon.jsx";
import {
  addSubcategory,
  createCategory,
  decideVerification,
  fetchAdminCategories,
  fetchAdminStats,
  fetchReports,
  fetchVerifications,
  removeSubcategory,
  reviewReport,
  searchUsers,
  setUserAccountStatus,
  updateCategory,
  updateSubcategory,
} from "../services/adminService.js";

const tabs = ["Overview", "Verifications", "Reports", "Categories", "Users"];

export default function AdminDashboard() {
  const [tab, setTab] = useState("Overview");
  const [stats, setStats] = useState(null);
  const [statsError, setStatsError] = useState("");

  const loadStats = useCallback(async () => {
    setStatsError("");
    try { setStats(await fetchAdminStats()); }
    catch (error) { setStatsError(error.response?.data?.message || "Dashboard data is unavailable."); }
  }, []);
  useEffect(() => { loadStats(); }, [loadStats]);

  return <div className="mx-auto max-w-[1320px]">
    <header className="relative overflow-hidden rounded-[30px] bg-campus-ink px-6 py-7 text-white sm:rounded-[36px] sm:px-10 sm:py-9"><div className="absolute inset-0 bg-[radial-gradient(ellipse_at_90%_0%,rgba(169,220,63,0.22),transparent_35%)]" /><div className="relative flex items-center gap-4"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-campus-lime text-campus-ink"><Icon name="sparkle" size={24} /></span><div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-campus-lime">Campus operations</p><h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Admin panel</h1></div></div></header>
    <nav className="mt-5 flex gap-1 overflow-x-auto border-b border-slate-200" aria-label="Admin sections">{tabs.map((item) => <button key={item} type="button" aria-pressed={tab === item} onClick={() => setTab(item)} className={`relative shrink-0 px-4 py-3 text-sm font-bold ${tab === item ? "text-campus-ink" : "text-slate-400 hover:text-slate-700"}`}>{item}{tab === item && <span className="absolute inset-x-4 bottom-0 h-[3px] rounded-full bg-campus-lime" />}</button>)}</nav>
    {tab === "Overview" && <Overview stats={stats} error={statsError} onRetry={loadStats} onSelect={setTab} />}
    {tab === "Verifications" && <VerificationQueue onChanged={loadStats} />}
    {tab === "Reports" && <ReportQueue onChanged={loadStats} />}
    {tab === "Categories" && <CategoriesPanel />}
    {tab === "Users" && <UsersPanel />}
  </div>;
}

function Overview({ stats, error, onRetry, onSelect }) {
  const metrics = [
    ["Total users", stats?.totalUsers, "user"],
    ["Active listings", stats?.activeListings, "box"],
    ["Completed transactions", stats?.totalTransactions, "sparkle"],
    ["Donations completed", stats?.donations, "heart"],
  ];
  return <section className="mt-6"><div className="flex items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-lime-700">Marketplace at a glance</p><h2 className="mt-2 text-2xl font-bold">Overview</h2></div><button type="button" onClick={onRetry} className="text-xs font-bold text-blue-700 hover:underline">Refresh</button></div>
    {error && <ErrorPanel message={error} onRetry={onRetry} />}
    <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">{metrics.map(([label, value, icon]) => <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-lime-100 text-lime-900"><Icon name={icon} size={19} /></span><p className="mt-5 text-2xl font-extrabold">{value == null ? <span className="inline-block h-7 w-12 animate-pulse rounded bg-slate-100" /> : Number(value).toLocaleString("en-IN")}</p><p className="mt-1 text-xs font-semibold text-slate-500">{label}</p></div>)}</div>
    <div className="mt-5 grid gap-3 sm:grid-cols-2"><button type="button" onClick={() => onSelect("Verifications")} className="flex items-center justify-between rounded-2xl border border-amber-200 bg-amber-50 p-5 text-left"><span><span className="block text-xs font-bold text-amber-900">Waiting for review</span><span className="mt-1 block text-2xl font-extrabold text-amber-950">{stats?.pendingVerifications ?? "—"}</span></span><Icon name="arrow" size={19} className="text-amber-800" /></button><button type="button" onClick={() => onSelect("Reports")} className="flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 p-5 text-left"><span><span className="block text-xs font-bold text-rose-900">Open reports</span><span className="mt-1 block text-2xl font-extrabold text-rose-950">{stats?.openReports ?? "—"}</span></span><Icon name="arrow" size={19} className="text-rose-800" /></button></div>
  </section>;
}

function VerificationQueue({ onChanged }) {
  const [users, setUsers] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState(""); const [notes, setNotes] = useState({}); const [busyId, setBusyId] = useState("");
  const load = useCallback(async () => { setLoading(true); setError(""); try { setUsers(await fetchVerifications()); } catch (err) { setError(err.response?.data?.message || "Verification queue is unavailable."); } finally { setLoading(false); } }, []);
  useEffect(() => { load(); }, [load]);
  const decide = async (user, status) => {
    setBusyId(String(user._id)); setError("");
    try { await decideVerification(user._id, status, notes[user._id] || ""); setUsers((items) => items.filter((item) => item._id !== user._id)); onChanged(); }
    catch (err) { setError(err.response?.data?.message || "This verification couldn’t be updated."); }
    finally { setBusyId(""); }
  };
  return <AdminSection title="User verification" subtitle="Review pending student and alumni profiles." loading={loading} error={error} onRetry={load} empty={!users.length} emptyText="No profiles need review right now.">
    {users.map((user) => <article key={user._id} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"><div className="flex flex-col gap-4 sm:flex-row sm:items-start"><Avatar user={user} /><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="font-extrabold">{user.name}</h3><StatusBadge>{user.verificationStatus}</StatusBadge><StatusBadge>{user.academicStatus}</StatusBadge></div><p className="mt-1 text-xs text-slate-500">{[user.department, user.course, user.graduationYear].filter(Boolean).join(" · ")}</p>{user.verificationNote && <p className="mt-2 text-xs text-slate-500">Previous review: {user.verificationNote}</p>}<textarea value={notes[user._id] || ""} onChange={(event) => setNotes((current) => ({ ...current, [user._id]: event.target.value }))} maxLength={500} placeholder="Optional note, required for a rejection reason" className="form-control mt-3 min-h-20 text-xs" /></div><div className="flex shrink-0 gap-2 sm:flex-col"><button type="button" disabled={busyId === String(user._id)} onClick={() => decide(user, "Verified")} className="rounded-full bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">Approve</button><button type="button" disabled={busyId === String(user._id)} onClick={() => decide(user, "Rejected")} className="rounded-full border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-800 disabled:opacity-50">Reject</button></div></div></article>)}
  </AdminSection>;
}

function ReportQueue({ onChanged }) {
  const [reports, setReports] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState(""); const [notes, setNotes] = useState({}); const [busyId, setBusyId] = useState(""); const [status, setStatus] = useState("Open");
  const load = useCallback(async () => { setLoading(true); setError(""); try { setReports(await fetchReports(status)); } catch (err) { setError(err.response?.data?.message || "Reports are unavailable."); } finally { setLoading(false); } }, [status]);
  useEffect(() => { load(); }, [load]);
  const act = async (report, action) => {
    setBusyId(String(report._id)); setError("");
    try { await reviewReport(report._id, action, notes[report._id] || ""); setReports((items) => items.filter((item) => item._id !== report._id)); onChanged(); }
    catch (err) { setError(err.response?.data?.message || "This report couldn’t be reviewed."); }
    finally { setBusyId(""); }
  };
  return <AdminSection title="Reported content" subtitle="Review flags on listings and member profiles." loading={loading} error={error} onRetry={load} empty={!reports.length} emptyText={`No ${status.toLowerCase()} reports.`} tools={<select value={status} onChange={(event) => setStatus(event.target.value)} className="form-control w-auto py-2 text-xs"><option>Open</option><option>Reviewed</option><option>Dismissed</option><option>Actioned</option></select>}>
    {reports.map((report) => <article key={report._id} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"><div className="flex flex-wrap items-start gap-3"><span className="rounded-full bg-rose-50 px-3 py-1 text-[10px] font-bold text-rose-800">{report.reason}</span><span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-bold text-slate-600">{report.targetType} · {report.status}</span><time className="ml-auto text-[10px] text-slate-400">{new Date(report.createdAt).toLocaleDateString()}</time></div><div className="mt-3 flex items-start gap-3"><Avatar user={report.targetType === "User" ? report.target : report.target?.sellerId} /><div className="min-w-0 flex-1"><h3 className="font-extrabold">{report.targetType === "Product" ? report.target?.title || "Removed listing" : report.target?.name || "Unavailable profile"}</h3><p className="mt-1 text-xs text-slate-500">Reported by {report.reporterId?.name || "Campus member"}{report.targetType === "Product" ? ` · Seller ${report.target?.sellerId?.name || "Unknown"}` : ""}</p>{report.details && <p className="mt-2 text-sm leading-5 text-slate-700">{report.details}</p>}{report.adminNote && <p className="mt-2 text-xs text-slate-400">Review note: {report.adminNote}</p>}</div></div><textarea value={notes[report._id] || ""} onChange={(event) => setNotes((current) => ({ ...current, [report._id]: event.target.value }))} maxLength={500} placeholder="Optional internal review note" className="form-control mt-4 min-h-16 text-xs" /><div className="mt-3 flex flex-wrap justify-end gap-2"><button type="button" disabled={busyId === String(report._id)} onClick={() => act(report, "dismiss")} className="rounded-full border border-slate-200 px-3 py-2 text-[10px] font-bold text-slate-600">Dismiss</button>{report.status === "Open" && <><button type="button" disabled={busyId === String(report._id)} onClick={() => act(report, "warn")} className="rounded-full bg-amber-100 px-3 py-2 text-[10px] font-bold text-amber-900">Warn / note</button>{report.targetType === "Product" && <button type="button" disabled={busyId === String(report._id)} onClick={() => act(report, "removeListing")} className="rounded-full bg-rose-700 px-3 py-2 text-[10px] font-bold text-white">Remove listing</button>}<button type="button" disabled={busyId === String(report._id)} onClick={() => act(report, "suspendUser")} className="rounded-full bg-campus-ink px-3 py-2 text-[10px] font-bold text-white">Suspend user</button></>}</div></article>)}
  </AdminSection>;
}

function CategoriesPanel() {
  const [categories, setCategories] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState(""); const [name, setName] = useState(""); const [busy, setBusy] = useState(false); const [newSubcategories, setNewSubcategories] = useState({}); const [editing, setEditing] = useState({});
  const load = useCallback(async () => { setLoading(true); setError(""); try { setCategories(await fetchAdminCategories()); } catch (err) { setError(err.response?.data?.message || "Categories are unavailable."); } finally { setLoading(false); } }, []);
  useEffect(() => { load(); }, [load]);
  const save = async (action) => { setBusy(true); setError(""); try { await action(); await load(); } catch (err) { setError(err.response?.data?.message || "Category changes couldn’t be saved."); } finally { setBusy(false); } };
  const addCategory = (event) => { event.preventDefault(); if (name.trim()) save(async () => { await createCategory({ name: name.trim() }); setName(""); }); };
  const addSub = (categoryId) => { const value = newSubcategories[categoryId]?.trim(); if (value) save(async () => { await addSubcategory(categoryId, value); setNewSubcategories((items) => ({ ...items, [categoryId]: "" })); }); };
  return <div className="mt-6"><div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-2xl font-bold">Category management</h2><p className="mt-1 text-sm text-slate-500">Manage marketplace categories and their subcategories.</p></div></div>{error && <ErrorPanel message={error} onRetry={load} />}<form onSubmit={addCategory} className="mt-5 flex gap-2 rounded-2xl border border-slate-200 bg-white p-3"><input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} className="form-control" placeholder="New category name" /><button type="submit" disabled={busy || !name.trim()} className="shrink-0 rounded-xl bg-campus-ink px-4 text-xs font-bold text-white disabled:opacity-50">Add category</button></form>{loading ? <CardSkeleton /> : <div className="mt-4 space-y-3">{categories.map((category) => <article key={category._id} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"><div className="flex flex-wrap items-center gap-2"><input value={editing[category._id]?.name ?? category.name} onChange={(event) => setEditing((items) => ({ ...items, [category._id]: { ...items[category._id], name: event.target.value } }))} className="form-control max-w-sm font-bold" /><StatusBadge>{category.isActive ? "Active" : "Hidden"}</StatusBadge><button type="button" disabled={busy} onClick={() => save(() => updateCategory(category._id, { name: editing[category._id]?.name ?? category.name, isActive: !category.isActive }))} className="ml-auto rounded-full border border-slate-200 px-3 py-2 text-[10px] font-bold">{category.isActive ? "Deactivate" : "Activate"}</button><button type="button" disabled={busy} onClick={() => save(() => updateCategory(category._id, { name: editing[category._id]?.name ?? category.name }))} className="rounded-full bg-campus-ink px-3 py-2 text-[10px] font-bold text-white">Save name</button></div><div className="mt-4 flex flex-wrap gap-2">{category.subcategories.map((subcategory) => <span key={subcategory._id} className="inline-flex items-center gap-1 rounded-full bg-slate-100 py-1 pl-3 pr-1"><input aria-label={`Edit ${subcategory.name}`} value={editing[subcategory._id]?.name ?? subcategory.name} onChange={(event) => setEditing((items) => ({ ...items, [subcategory._id]: { name: event.target.value } }))} className="w-32 bg-transparent text-[10px] font-semibold outline-none" /><button type="button" disabled={busy} aria-label={`Save ${subcategory.name}`} onClick={() => save(() => updateSubcategory(category._id, subcategory._id, editing[subcategory._id]?.name ?? subcategory.name))} className="rounded-full px-1.5 text-[10px] font-bold text-blue-700">Save</button><button type="button" disabled={busy} aria-label={`Remove ${subcategory.name}`} onClick={() => save(() => removeSubcategory(category._id, subcategory._id))} className="rounded-full px-1.5 text-[10px] font-bold text-rose-700">×</button></span>)}</div><div className="mt-3 flex gap-2"><input value={newSubcategories[category._id] || ""} onChange={(event) => setNewSubcategories((items) => ({ ...items, [category._id]: event.target.value }))} maxLength={80} className="form-control max-w-sm py-2 text-xs" placeholder="Add subcategory" /><button type="button" disabled={busy || !newSubcategories[category._id]?.trim()} onClick={() => addSub(category._id)} className="rounded-xl border border-slate-200 px-3 text-[10px] font-bold">Add</button></div></article>)}</div>}</div>;
}

function UsersPanel() {
  const [query, setQuery] = useState(""); const [status, setStatus] = useState(""); const [users, setUsers] = useState([]); const [loading, setLoading] = useState(false); const [error, setError] = useState(""); const [busyId, setBusyId] = useState("");
  const load = useCallback(async () => { setLoading(true); setError(""); try { setUsers(await searchUsers({ q: query, status: status || undefined })); } catch (err) { setError(err.response?.data?.message || "User search is unavailable."); } finally { setLoading(false); } }, [query, status]);
  useEffect(() => { const timer = setTimeout(load, 250); return () => clearTimeout(timer); }, [load]);
  const toggle = async (user) => { const next = user.accountStatus === "Active" ? "Suspended" : "Active"; setBusyId(String(user._id)); try { await setUserAccountStatus(user._id, next); setUsers((items) => items.map((item) => item._id === user._id ? { ...item, accountStatus: next } : item)); } catch (err) { setError(err.response?.data?.message || "This account couldn’t be updated."); } finally { setBusyId(""); } };
  return <div className="mt-6"><div><h2 className="text-2xl font-bold">User management</h2><p className="mt-1 text-sm text-slate-500">Search campus members and suspend or restore accounts.</p></div><div className="mt-5 flex flex-col gap-2 sm:flex-row"><input value={query} onChange={(event) => setQuery(event.target.value)} className="form-control" placeholder="Search name, department, or course" /><select value={status} onChange={(event) => setStatus(event.target.value)} className="form-control sm:max-w-48"><option value="">All account statuses</option><option>Active</option><option>Suspended</option><option>Deactivated</option></select></div>{error && <ErrorPanel message={error} onRetry={load} />}{loading ? <CardSkeleton /> : users.length ? <div className="mt-4 space-y-2">{users.map((user) => <div key={user._id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4"><Avatar user={user} /><div className="min-w-0 flex-1"><p className="truncate text-sm font-extrabold">{user.name}</p><p className="mt-1 truncate text-[10px] text-slate-500">{[user.department, user.course, user.academicStatus, user.verificationStatus].filter(Boolean).join(" · ")}</p></div><StatusBadge>{user.accountStatus}</StatusBadge><button type="button" disabled={busyId === String(user._id) || user.accountStatus === "Deactivated"} onClick={() => toggle(user)} className="rounded-full border border-slate-200 px-3 py-2 text-[10px] font-bold">{user.accountStatus === "Active" ? "Suspend" : "Restore"}</button></div>)}</div> : !loading && <EmptyState text="No users match this search." />}</div>;
}

function AdminSection({ title, subtitle, loading, error, onRetry, empty, emptyText, tools, children }) {
  return <section className="mt-6"><div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-2xl font-bold">{title}</h2><p className="mt-1 text-sm text-slate-500">{subtitle}</p></div>{tools}</div>{error && <ErrorPanel message={error} onRetry={onRetry} />}{loading ? <CardSkeleton /> : empty ? <EmptyState text={emptyText} /> : <div className="mt-4 space-y-3">{children}</div>}</section>;
}

function Avatar({ user = {} }) { return user.profileImage ? <img src={user.profileImage} alt="" referrerPolicy="no-referrer" className="h-11 w-11 shrink-0 rounded-full object-cover" /> : <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-lime-100 text-sm font-black text-lime-900">{user.name?.[0]?.toUpperCase() || "C"}</span>; }
function StatusBadge({ children }) { return <span className="rounded-full bg-lime-50 px-2.5 py-1 text-[9px] font-extrabold text-lime-900">{children}</span>; }
function ErrorPanel({ message, onRetry }) { return <div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">{message}<button type="button" onClick={onRetry} className="ml-2 font-bold underline">Try again</button></div>; }
function EmptyState({ text }) { return <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center text-sm text-slate-500">{text}</div>; }
function CardSkeleton() { return <div className="mt-4 space-y-3" aria-label="Loading admin data">{Array.from({ length: 3 }, (_, index) => <div key={index} className="h-24 animate-pulse rounded-2xl bg-white" />)}</div>; }
