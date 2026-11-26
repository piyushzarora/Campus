import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Icon from "../components/common/Icon.jsx";
import ReportButton from "../components/common/ReportButton.jsx";
import ProductCard from "../components/product/ProductCard.jsx";
import { fetchPublicListings, fetchPublicProfile } from "../services/userService.js";

export default function PublicProfile() {
  const { userId } = useParams();
  const [profile, setProfile] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    Promise.all([fetchPublicProfile(userId), fetchPublicListings(userId)])
      .then(([publicProfile, listings]) => { if (active) { setProfile(publicProfile); setProducts(listings); } })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || "This profile couldn’t be loaded."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [userId]);

  if (loading) return <div className="mx-auto max-w-5xl animate-pulse rounded-[32px] border border-slate-200 bg-white p-8"><div className="h-24 w-24 rounded-3xl bg-slate-100" /><div className="mt-5 h-8 w-1/3 rounded bg-slate-100" /><div className="mt-3 h-4 w-1/2 rounded bg-slate-100" /></div>;
  if (error || !profile) return <section className="mx-auto max-w-2xl rounded-[28px] border border-slate-200 bg-white px-6 py-16 text-center"><Icon name="user" size={28} className="mx-auto text-slate-400" /><h1 className="mt-4 text-2xl font-bold">Profile unavailable</h1><p className="mt-2 text-sm text-slate-500">{error || "This profile could not be found."}</p><Link to="/search" className="mt-5 inline-flex rounded-full bg-campus-ink px-5 py-2.5 text-sm font-bold text-white">Back to marketplace</Link></section>;

  return <div className="mx-auto max-w-[1180px]">
    <section className="overflow-hidden rounded-[30px] bg-[#111622] text-white shadow-[0_22px_70px_rgba(16,19,29,0.17)] sm:rounded-[36px]"><div className="bg-[radial-gradient(ellipse_at_100%_0%,rgba(169,220,63,0.24),transparent_32%),linear-gradient(110deg,#111622,#182338_67%,#0c1018)] p-6 sm:p-10"><div className="flex flex-col gap-5 sm:flex-row sm:items-center"><Avatar profile={profile} /><div className="min-w-0 flex-1"><div className="flex flex-wrap gap-2"><span className="rounded-full bg-sky-100 px-3 py-1 text-[10px] font-bold text-sky-900">{profile.academicStatus}</span><span className="rounded-full bg-emerald-100 px-3 py-1 text-[10px] font-bold text-emerald-900">{profile.verificationStatus === "Verified" ? "✓ Verified" : `${profile.verificationStatus} verification`}</span></div><h1 className="mt-3 truncate text-3xl font-bold tracking-tight sm:text-4xl">{profile.name}</h1><p className="mt-2 text-sm text-white/65">{[profile.department, profile.course, profile.graduationYear && `Class of ${profile.graduationYear}`].filter(Boolean).join(" · ")}</p>{profile.bio && <p className="mt-3 max-w-2xl text-sm leading-6 text-white/75">{profile.bio}</p>}</div><ReportButton targetType="User" targetId={profile._id} /></div>
      <div className="mt-8 grid grid-cols-3 border-t border-white/10 pt-5"><Stat value={profile.activeListingsCount} label="Active listings" /><Stat value={profile.totalSoldCount} label="Sold" /><Stat value={profile.totalDonatedCount} label="Donated" /></div></div></section>
    <section className="mt-8"><div className="flex items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-lime-700">From their campus shelf</p><h2 className="mt-2 text-2xl font-bold tracking-tight">Active listings</h2></div><span className="text-xs font-semibold text-slate-400">{products.length} items</span></div>
      {products.length ? <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{products.map((product) => <ProductCard key={product._id} product={product} />)}</div> : <div className="mt-5 rounded-[26px] border border-slate-200 bg-white px-6 py-12 text-center"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-lime-100 text-lime-900"><Icon name="box" size={24} /></span><p className="mt-4 font-bold">No active listings right now</p><p className="mt-1 text-sm text-slate-500">Check back when something new is passed along.</p></div>}
    </section>
  </div>;
}

function Avatar({ profile }) {
  return profile.profileImage ? <img src={profile.profileImage} alt={`${profile.name} profile`} referrerPolicy="no-referrer" className="h-24 w-24 shrink-0 rounded-[28px] border border-white/15 object-cover" /> : <span className="flex h-24 w-24 shrink-0 items-center justify-center rounded-[28px] bg-campus-lime text-3xl font-black text-campus-ink">{profile.name?.[0]?.toUpperCase() || "C"}</span>;
}

function Stat({ value = 0, label }) {
  return <div className="text-center"><p className="text-xl font-extrabold">{Number(value || 0).toLocaleString("en-IN")}</p><p className="mt-1 text-[10px] font-semibold text-white/50">{label}</p></div>;
}
