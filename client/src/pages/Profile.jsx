import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Icon from "../components/common/Icon.jsx";
import ProductCard from "../components/product/ProductCard.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { fetchFavourites } from "../services/favouriteService.js";
import { fetchOwnListings, fetchOwnSoldListings } from "../services/userService.js";
import { fetchConversations } from "../services/chatService.js";
import { updateProductStatus } from "../services/productService.js";
import { compressListingImage } from "../utils/imageCompression.js";

const tabs = [
  { id: "active", label: "Active listings" },
  { id: "history", label: "Sold & donated" },
  { id: "favourites", label: "Favourites" },
];

const verificationStyles = {
  Verified: "bg-emerald-100 text-emerald-800",
  Pending: "bg-amber-100 text-amber-900",
  Rejected: "bg-rose-100 text-rose-800",
};

export default function Profile() {
  const { user, logout, updateProfile, refreshProfile, deactivateAccount } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState("active");
  const [activeListings, setActiveListings] = useState([]);
  const [soldListings, setSoldListings] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [favourites, setFavourites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    refreshProfile().catch(() => {});
  }, [refreshProfile]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const load = tab === "active"
      ? Promise.all([fetchOwnListings(user.id), fetchConversations()]).then(([items, chatData]) => { if (active) { setActiveListings(items); setConversations(chatData.conversations); } })
      : tab === "history"
        ? fetchOwnSoldListings(user.id).then((items) => { if (active) setSoldListings(items); })
        : fetchFavourites().then((items) => { if (active) setFavourites(items); });
    load
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || "This section couldn’t be loaded. Please try again."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [tab, user.id, reloadKey]);

  const signOut = async () => {
    setSigningOut(true);
    try {
      await logout();
      navigate("/login", { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  const handleDeactivated = async () => {
    await deactivateAccount();
    navigate("/login?error=account_deactivated", { replace: true });
  };

  const currentItems = tab === "active" ? activeListings : tab === "history" ? soldListings : favourites.map(({ product }) => product);
  const currentTabLabel = tabs.find((item) => item.id === tab)?.label;

  return (
    <div className="mx-auto max-w-[1320px]">
      <section className="relative overflow-hidden rounded-[30px] bg-[#111622] text-white shadow-[0_22px_70px_rgba(16,19,29,0.17)] sm:rounded-[36px]">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_100%_0%,rgba(169,220,63,0.24),transparent_32%),linear-gradient(110deg,#111622,#182338_67%,#0c1018)]" />
        <div className="relative grid gap-7 p-6 sm:p-9 lg:grid-cols-[1fr_auto] lg:items-center lg:p-11">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-6">
            <Avatar user={user} size="large" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-3 py-1.5 text-[11px] font-bold ${user.academicStatus === "Alumni" ? "bg-indigo-100 text-indigo-800" : "bg-sky-100 text-sky-800"}`}>{user.academicStatus}</span>
                <span className={`rounded-full px-3 py-1.5 text-[11px] font-bold ${verificationStyles[user.verificationStatus] || verificationStyles.Pending}`}>{user.verificationStatus === "Verified" ? "✓ Verified" : `${user.verificationStatus} verification`}</span>
              </div>
              <h1 className="mt-3 truncate text-3xl font-bold tracking-[-0.05em] sm:text-4xl">{user.name}</h1>
              <p className="mt-2 text-sm text-white/65">{[user.department, user.course, user.graduationYear && `Class of ${user.graduationYear}`].filter(Boolean).join(" · ")}</p>
              {user.bio && <p className="mt-3 max-w-2xl text-sm leading-6 text-white/75">{user.bio}</p>}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 lg:justify-end">
            <button type="button" onClick={() => setEditing(true)} className="inline-flex items-center gap-2 rounded-full bg-campus-lime px-4 py-2.5 text-xs font-extrabold text-campus-ink transition hover:bg-lime-300"><Icon name="user" size={15} />Edit profile</button>
            <button type="button" onClick={() => setSettingsOpen(true)} className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/[0.06] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/10"><Icon name="sparkle" size={15} />Account settings</button>
          </div>
        </div>
        <div className="relative grid grid-cols-3 border-t border-white/10 px-2 py-4 sm:px-8 sm:py-5">
          <Stat value={user.activeListingsCount || 0} label="Active listings" />
          <Stat value={user.totalSoldCount || 0} label="Sold" />
          <Stat value={user.totalDonatedCount || 0} label="Donated" />
        </div>
      </section>

      {user.verificationStatus !== "Verified" && <div className="mt-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"><span className="mt-0.5 text-amber-700">◷</span><p><strong>Verification {user.verificationStatus.toLowerCase()}.</strong> You can explore the marketplace, but you’ll need a verified profile before publishing a listing.</p></div>}

      <section className="mt-8" aria-label="Your profile items">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200">
          <div className="flex gap-1 overflow-x-auto">
            {tabs.map((item) => <button key={item.id} type="button" aria-pressed={tab === item.id} onClick={() => setTab(item.id)} className={`relative shrink-0 px-3 py-3 text-sm font-bold transition sm:px-5 ${tab === item.id ? "text-campus-ink" : "text-slate-400 hover:text-slate-700"}`}>{item.label}{tab === item.id && <span className="absolute bottom-0 left-3 right-3 h-[3px] rounded-full bg-campus-lime sm:left-5 sm:right-5" />}</button>)}
          </div>
          <span className="pb-2 text-xs font-semibold text-slate-400">{currentTabLabel}</span>
        </div>

        {error && <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700" role="alert">{error}<button type="button" className="ml-2 font-bold underline" onClick={() => setReloadKey((key) => key + 1)}>Try again</button></div>}
        {loading && <ProfileSkeleton />}
        {!loading && !error && currentItems.length === 0 && <div className="mt-5 rounded-[28px] border border-slate-200 bg-white px-6 py-14 text-center"><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-lime-100 text-lime-800"><Icon name={tab === "favourites" ? "heart" : "box"} size={26} /></span><h2 className="mt-5 text-xl font-bold">{tab === "active" ? "No active listings yet" : tab === "history" ? "Your completed listings will show here" : "Your favourites are waiting"}</h2><p className="mt-2 text-sm text-slate-500">{tab === "favourites" ? "Tap the heart on any find to keep it close." : "Good things are ready to find their next home."}</p>{tab === "active" && <button type="button" onClick={() => navigate("/sell")} className="mt-5 rounded-full bg-campus-ink px-5 py-2.5 text-sm font-bold text-white">Create a listing</button>}</div>}
        {!loading && !error && currentItems.length > 0 && <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">{currentItems.map((product) => tab === "active" ? <SellerListingCard key={product._id} product={product} conversations={conversations.filter((conversation) => String(conversation.productId?._id || conversation.productId) === String(product._id) && conversation.status === "Active")} onUpdated={(updated) => { setActiveListings((items) => items.filter((item) => item._id !== updated._id || updated.productStatus !== "Sold").map((item) => item._id === updated._id ? updated : item)); refreshProfile(); }} /> : <ProductCard key={product._id} product={product} onFavouriteChanged={(isFavourite) => { if (!isFavourite && tab === "favourites") setFavourites((items) => items.filter((item) => item.product?._id !== product._id)); }} />)}</div>}
      </section>

      {editing && <EditProfileModal user={user} onClose={() => setEditing(false)} onSave={updateProfile} />}
      {settingsOpen && <SettingsModal user={user} onClose={() => setSettingsOpen(false)} onSave={updateProfile} onLogout={signOut} onDeactivate={handleDeactivated} signingOut={signingOut} />}
    </div>
  );
}

function Avatar({ user, size = "normal" }) {
  const sizeClass = size === "large" ? "h-24 w-24 text-3xl sm:h-28 sm:w-28" : "h-10 w-10 text-sm";
  if (user.profileImage) return <img src={user.profileImage} alt={`${user.name} profile`} referrerPolicy="no-referrer" className={`${sizeClass} shrink-0 rounded-[28px] border border-white/15 object-cover shadow-lg`} />;
  return <span className={`${sizeClass} flex shrink-0 items-center justify-center rounded-[28px] bg-campus-lime font-black text-campus-ink shadow-lg`}>{user.name?.[0]?.toUpperCase() || "C"}</span>;
}

function SellerListingCard({ product, conversations, onUpdated }) {
  const [buyerId, setBuyerId] = useState(String(product.reservedBuyerId || conversations[0]?.buyerId?._id || ""));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const canChooseBuyer = conversations.some((conversation) => String(conversation.buyerId?._id || conversation.buyerId) === buyerId);

  const changeStatus = async (status) => {
    setPending(true); setError("");
    try {
      const updated = await updateProductStatus(product._id, status, status === "Available" ? undefined : buyerId);
      onUpdated(updated);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "This listing status couldn’t be updated.");
    } finally { setPending(false); }
  };

  return <div className="min-w-0"><ProductCard product={product} /><div className="-mt-2 rounded-b-[24px] border border-t-0 border-slate-200 bg-white px-4 pb-4 pt-3 shadow-[0_8px_28px_rgba(20,30,48,0.045)]">
    {conversations.length ? <label className="block text-[10px] font-bold text-slate-500">Choose a buyer from active chats<select value={buyerId} onChange={(event) => setBuyerId(event.target.value)} className="form-control mt-1.5 py-2 text-xs"><option value="">Select a buyer</option>{conversations.map((conversation) => <option key={conversation._id} value={conversation.buyerId?._id || conversation.buyerId}>{conversation.buyerId?.name || conversation.peer?.name || "Campus buyer"} · {conversation.lastMessageAt ? "Recent chat" : "New chat"}</option>)}</select></label> : <p className="text-[11px] text-slate-500">A buyer must start a chat before you can reserve or mark this item sold.</p>}
    {product.productStatus === "Reserved" ? <div className="mt-3 flex gap-2"><button type="button" disabled={pending || !buyerId || !canChooseBuyer} onClick={() => changeStatus("Sold")} className="flex-1 rounded-full bg-campus-ink px-3 py-2 text-[11px] font-bold text-white disabled:opacity-40">{pending ? "Saving…" : "Mark sold"}</button><button type="button" disabled={pending} onClick={() => changeStatus("Available")} className="flex-1 rounded-full border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-bold text-amber-900 disabled:opacity-40">Cancel reservation</button></div> : <div className="mt-3 flex gap-2"><button type="button" disabled={pending || !buyerId || !canChooseBuyer} onClick={() => changeStatus("Reserved")} className="flex-1 rounded-full bg-amber-100 px-3 py-2 text-[11px] font-bold text-amber-900 disabled:opacity-40">{pending ? "Saving…" : "Reserve · 48h"}</button><button type="button" disabled={pending || !buyerId || !canChooseBuyer} onClick={() => changeStatus("Sold")} className="flex-1 rounded-full bg-campus-ink px-3 py-2 text-[11px] font-bold text-white disabled:opacity-40">Mark sold</button></div>}
    {error && <p className="mt-2 text-[10px] leading-4 text-rose-700" role="alert">{error}</p>}
  </div></div>;
}

function Stat({ value, label }) {
  return <div className="px-1 text-center"><p className="text-xl font-extrabold tracking-tight sm:text-2xl">{Number(value).toLocaleString("en-IN")}</p><p className="mt-1 text-[10px] font-semibold text-white/50 sm:text-xs">{label}</p></div>;
}

function ProfileSkeleton() {
  return <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <div key={index} className="overflow-hidden rounded-3xl bg-white"><div className="aspect-[4/4.3] animate-pulse bg-slate-100" /><div className="space-y-3 p-4"><div className="h-4 animate-pulse rounded bg-slate-100" /><div className="h-4 w-2/3 animate-pulse rounded bg-slate-100" /></div></div>)}</div>;
}

function Modal({ title, onClose, children }) {
  useEffect(() => {
    const closeOnEscape = (event) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  return <div className="fixed inset-0 z-[70] flex items-center justify-center bg-campus-ink/55 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section role="dialog" aria-modal="true" aria-labelledby="profile-modal-title" className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-[28px] bg-white p-5 shadow-2xl sm:p-7"><div className="flex items-start justify-between gap-3"><h2 id="profile-modal-title" className="text-xl font-bold tracking-tight">{title}</h2><button type="button" onClick={onClose} aria-label="Close dialog" className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"><Icon name="close" size={18} /></button></div>{children}</section></div>;
}

function EditProfileModal({ user, onClose, onSave }) {
  const [form, setForm] = useState({ name: user.name || "", department: user.department || "", course: user.course || "", graduationYear: String(user.graduationYear || ""), academicStatus: user.academicStatus || "Student", bio: user.bio || "" });
  const [avatar, setAvatar] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => () => { if (avatarPreview) URL.revokeObjectURL(avatarPreview); }, [avatarPreview]);
  const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  const selectAvatar = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError("");
    try {
      const compressed = await compressListingImage(file);
      setAvatar(compressed);
      setAvatarPreview(URL.createObjectURL(compressed));
    } catch (compressionError) {
      setError(compressionError.message);
    }
  };

  const submit = async (event) => {
    event.preventDefault(); setError(""); setSaving(true);
    const payload = new FormData();
    for (const [key, value] of Object.entries(form)) payload.append(key, key === "graduationYear" ? String(Number(value)) : value);
    if (avatar) payload.append("avatar", avatar);
    try { await onSave(payload); onClose(); }
    catch (requestError) { setError(requestError.response?.data?.message || "Your profile couldn’t be saved."); }
    finally { setSaving(false); }
  };

  return (
    <Modal title="Edit your profile" onClose={onClose}>
      <form onSubmit={submit} className="mt-5 space-y-4">
        <div className="flex items-center gap-4"><span className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl bg-lime-100 text-xl font-bold text-lime-900">{avatarPreview || user.profileImage ? <img src={avatarPreview || user.profileImage} alt="Profile preview" className="h-full w-full object-cover" /> : user.name?.[0]?.toUpperCase()}</span><label className="cursor-pointer rounded-full border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">Change photo<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={selectAvatar} className="sr-only" /></label></div>
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Name" name="name" value={form.name} onChange={update} maxLength={100} /><Field label="Department" name="department" value={form.department} onChange={update} maxLength={100} /><Field label="Course" name="course" value={form.course} onChange={update} maxLength={100} /><Field label="Graduation year" name="graduationYear" value={form.graduationYear} onChange={update} type="number" min={1950} max={new Date().getFullYear() + 10} />
          <label className="block text-sm font-semibold text-slate-700">Academic status<select name="academicStatus" value={form.academicStatus} onChange={update} className="form-control mt-2"><option>Student</option><option>Alumni</option></select></label>
          <div className="block text-sm font-semibold text-slate-700">Email<span className="form-control mt-2 block cursor-not-allowed bg-slate-100 text-slate-500">{user.email || "Private account email"}</span></div>
          <label className="block text-sm font-semibold text-slate-700 sm:col-span-2">Bio<textarea name="bio" value={form.bio} onChange={update} maxLength={200} className="form-control mt-2 min-h-24 resize-y" placeholder="A little about you" /><span className="mt-1 block text-right text-xs font-normal text-slate-400">{form.bio.length}/200</span></label>
        </div>
        {error && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">{error}</p>}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" onClick={onClose} className="rounded-full border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700">Cancel</button><button type="submit" disabled={saving} className="rounded-full bg-campus-ink px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">{saving ? "Saving…" : "Save changes"}</button></div>
      </form>
    </Modal>
  );
}

function SettingsModal({ user, onClose, onSave, onLogout, onDeactivate, signingOut }) {
  const [phone, setPhone] = useState(user.phone || "");
  const [savingPhone, setSavingPhone] = useState(false);
  const [error, setError] = useState("");
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);
  const [deactivating, setDeactivating] = useState(false);

  const savePhone = async (event) => {
    event.preventDefault(); setSavingPhone(true); setError("");
    try { await onSave({ phone }); }
    catch (requestError) { setError(requestError.response?.data?.message || "Phone number couldn’t be saved."); }
    finally { setSavingPhone(false); }
  };

  const deactivate = async () => {
    setDeactivating(true); setError("");
    try { await onDeactivate(); }
    catch (requestError) { setError(requestError.response?.data?.message || "Your account couldn’t be deactivated."); setDeactivating(false); }
  };

  return (
    <Modal title="Account settings" onClose={onClose}>
      <form onSubmit={savePhone} className="mt-5 rounded-2xl border border-slate-200 p-4">
        <p className="text-sm font-bold">Phone number <span className="font-normal text-slate-400">(optional)</span></p>
        <p className="mt-1 text-xs leading-5 text-slate-500">Only shown to you. Add one if you’d like it available for coordination.</p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row"><input type="tel" maxLength={30} value={phone} onChange={(event) => setPhone(event.target.value)} className="form-control" placeholder="Your phone number" /><button type="submit" disabled={savingPhone} className="shrink-0 rounded-xl bg-campus-ink px-4 py-3 text-xs font-bold text-white disabled:opacity-50">{savingPhone ? "Saving…" : "Save number"}</button></div>
      </form>

      {error && <p className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">{error}</p>}
      <div className="mt-4 space-y-2">
        <button type="button" onClick={onLogout} disabled={signingOut} className="flex w-full items-center justify-between rounded-2xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"><span>Log out</span><Icon name="arrow" size={17} /></button>
        {!confirmDeactivate ? <button type="button" onClick={() => setConfirmDeactivate(true)} className="flex w-full items-center justify-between rounded-2xl border border-rose-200 px-4 py-3 text-sm font-bold text-rose-700 hover:bg-rose-50"><span>Deactivate account</span><Icon name="close" size={17} /></button> : <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4"><p className="text-sm font-bold text-rose-900">Deactivate your CAMPUS account?</p><p className="mt-1 text-xs leading-5 text-rose-800">You’ll be signed out and won’t be able to access your account.</p><div className="mt-3 flex justify-end gap-2"><button type="button" onClick={() => setConfirmDeactivate(false)} className="rounded-full bg-white px-4 py-2 text-xs font-bold text-slate-700">Keep account</button><button type="button" onClick={deactivate} disabled={deactivating} className="rounded-full bg-rose-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{deactivating ? "Deactivating…" : "Deactivate"}</button></div></div>}
      </div>
    </Modal>
  );
}

function Field({ label, name, value, onChange, type = "text", maxLength, min, max }) {
  return <label className="block text-sm font-semibold text-slate-700">{label}<input name={name} type={type} value={value} onChange={onChange} maxLength={maxLength} min={min} max={max} required className="form-control mt-2" /></label>;
}
