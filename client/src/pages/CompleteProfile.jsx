import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Icon from "../components/common/Icon.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { takePostAuthPath } from "../utils/authRedirect.js";

export default function CompleteProfile() {
  const { completeProfile, loginWithGoogle, isAuthenticated, loading } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    department: "",
    course: "",
    graduationYear: String(new Date().getFullYear() + 1),
    academicStatus: "Student",
    phone: "",
    bio: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    return Array.from({ length: currentYear + 10 - 1950 + 1 }, (_, index) => currentYear + 10 - index);
  }, []);

  useEffect(() => {
    if (!loading && isAuthenticated) navigate("/", { replace: true });
  }, [isAuthenticated, loading, navigate]);

  const update = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await completeProfile({ ...form, graduationYear: Number(form.graduationYear) });
      navigate(takePostAuthPath(), { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "We couldn’t save your profile. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-campus-paper px-4 py-7 text-campus-ink sm:px-6 sm:py-12">
      <div className="mx-auto max-w-[980px]">
        <Link to="/" className="inline-flex items-center gap-2 text-sm font-black tracking-tight text-campus-ink">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-campus-ink text-campus-lime"><Icon name="box" size={19} /></span>
          CAMPUS<span className="text-lime-600">.</span>
        </Link>

        <div className="mt-8 grid overflow-hidden rounded-[32px] border border-slate-200 bg-white shadow-[0_28px_90px_rgba(24,32,48,0.08)] md:mt-12 md:grid-cols-[0.82fr_1.18fr]">
          <aside className="relative overflow-hidden bg-campus-ink p-7 text-white sm:p-10">
            <div className="pointer-events-none absolute -right-20 -top-14 h-64 w-64 rounded-full bg-campus-lime/20 blur-[80px]" />
            <div className="relative">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-campus-lime">One quick step</p>
              <h1 className="mt-4 text-3xl font-bold leading-tight tracking-[-0.04em] sm:text-4xl">Make it feel like your campus.</h1>
              <p className="mt-4 max-w-sm text-sm leading-6 text-white/65">A few details help other students and alumni find the right people in their community.</p>
              <div className="mt-9 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] p-4">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-campus-lime text-campus-ink"><Icon name="pin" size={20} /></span>
                <div><p className="text-sm font-semibold">Campus first</p><p className="mt-0.5 text-xs text-white/50">Your details stay with your profile.</p></div>
              </div>
            </div>
          </aside>

          <form onSubmit={submit} className="p-6 sm:p-10">
            <h2 className="text-xl font-bold tracking-tight">Complete your profile</h2>
            <p className="mt-1 text-sm text-slate-500">Fields marked with * are required.</p>

            <div className="mt-7 grid gap-5 sm:grid-cols-2">
              <Field label="Department *" name="department" value={form.department} onChange={update} placeholder="e.g. Computer Science" required maxLength={100} />
              <Field label="Course *" name="course" value={form.course} onChange={update} placeholder="e.g. B.Tech" required maxLength={100} />
              <label className="block text-sm font-semibold text-slate-700">
                Academic status *
                <select name="academicStatus" value={form.academicStatus} onChange={update} className="form-control mt-2" required>
                  <option value="Student">Student</option>
                  <option value="Alumni">Alumni</option>
                </select>
              </label>
              <label className="block text-sm font-semibold text-slate-700">
                Graduation year *
                <select name="graduationYear" value={form.graduationYear} onChange={update} className="form-control mt-2" required>
                  {yearOptions.map((year) => <option key={year} value={year}>{year}</option>)}
                </select>
              </label>
              <Field label="Phone (optional)" name="phone" value={form.phone} onChange={update} placeholder="For coordinating a handoff" maxLength={30} type="tel" />
              <label className="block text-sm font-semibold text-slate-700 sm:col-span-2">
                A little about you (optional)
                <textarea name="bio" value={form.bio} onChange={update} className="form-control mt-2 min-h-24 resize-y" placeholder="What are you studying or into?" maxLength={200} />
                <span className="mt-1 block text-right text-xs font-normal text-slate-400">{form.bio.length}/200</span>
              </label>
            </div>

            {error && <p className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">{error}</p>}
            <button type="submit" disabled={submitting || loading} className="mt-6 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-campus-ink px-5 text-sm font-bold text-white transition hover:bg-slate-800 disabled:cursor-wait disabled:opacity-60">
              {submitting ? "Saving your profile…" : "Join your campus"}<Icon name="arrow" size={18} />
            </button>
            <button type="button" onClick={() => loginWithGoogle("/")} className="mt-4 w-full text-center text-xs font-semibold text-slate-500 underline decoration-slate-300 underline-offset-4 hover:text-campus-ink">Sign in with Google again</button>
          </form>
        </div>
      </div>
    </main>
  );
}

function Field({ label, name, value, onChange, placeholder, required = false, maxLength, type = "text" }) {
  return (
    <label className="block text-sm font-semibold text-slate-700">
      {label}
      <input name={name} type={type} value={value} onChange={onChange} className="form-control mt-2" placeholder={placeholder} required={required} maxLength={maxLength} />
    </label>
  );
}
