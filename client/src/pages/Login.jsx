import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import Icon from "../components/common/Icon.jsx";
import { api } from "../services/api.js";
import { normalizePostAuthPath } from "../utils/authRedirect.js";

const messages = {
  google_sign_in_cancelled: "Google sign-in was cancelled. You can try again whenever you’re ready.",
  google_sign_in_failed: "We couldn’t finish Google sign-in. Please try again.",
  account_deactivated: "Your account has been deactivated. Contact support if you’d like help restoring access.",
};

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="h-5 w-5">
      <path fill="#FFC107" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5h6.7c3.9-3.6 6-8.8 6-14.9Z" />
      <path fill="#FF3D00" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.7-5c-1.8 1.2-4 2-6.8 2-5.2 0-9.6-3.5-11.2-8.2H5.9v5.1A20 20 0 0 0 24 44Z" />
      <path fill="#4CAF50" d="M12.8 28a12 12 0 0 1 0-7.9V15H5.9a20 20 0 0 0 0 17.1l6.9-4.1Z" />
      <path fill="#1976D2" d="M24 12c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6 29.5 4 24 4A20 20 0 0 0 5.9 15l6.9 5.1C14.4 15.5 18.8 12 24 12Z" />
    </svg>
  );
}

export default function Login() {
  const { isAuthenticated, loading, loginWithGoogle } = useAuth();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [redirecting, setRedirecting] = useState(false);
  const [setupStatus, setSetupStatus] = useState("loading");
  const returnTo = normalizePostAuthPath(location.state?.from?.pathname || "/");
  const errorMessage = messages[searchParams.get("error")] || "";

  useEffect(() => {
    if (!loading && isAuthenticated) navigate(returnTo, { replace: true });
  }, [isAuthenticated, loading, navigate, returnTo]);

  useEffect(() => {
    let active = true;
    api.get("/auth/status")
      .then(({ data }) => {
        if (active) {
          setSetupStatus(!data.databaseConnected ? "database" : !data.googleOAuthConfigured || !data.jwtConfigured ? "unconfigured" : "ready");
        }
      })
      .catch(() => {
        if (active) setSetupStatus("unavailable");
      });
    return () => { active = false; };
  }, []);

  const beginGoogleSignIn = () => {
    setRedirecting(true);
    loginWithGoogle(returnTo);
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#0c1019] px-4 py-10 text-white">
      <div className="pointer-events-none absolute -right-24 -top-24 h-[420px] w-[420px] rounded-full bg-lime-400/15 blur-[110px]" />
      <div className="pointer-events-none absolute -bottom-52 -left-20 h-[440px] w-[440px] rounded-full bg-blue-500/10 blur-[120px]" />
      <Link to="/" className="absolute left-5 top-5 flex items-center gap-2 text-sm font-bold text-white/75 transition hover:text-white sm:left-9 sm:top-8">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-campus-lime"><Icon name="box" size={18} /></span>
        CAMPUS
      </Link>
      <section className="relative w-full max-w-[460px] rounded-[32px] border border-white/10 bg-white/[0.07] p-7 shadow-[0_30px_100px_rgba(0,0,0,0.35)] backdrop-blur-2xl sm:p-10">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-campus-lime">Your campus marketplace</p>
        <h1 className="mt-4 text-3xl font-bold tracking-[-0.04em] sm:text-4xl">Good finds are closer.</h1>
        <p className="mt-3 text-sm leading-6 text-white/65">Sign in with your Google account to buy, sell, or pass something along in your college community.</p>

        {errorMessage && (
          <p className="mt-6 rounded-2xl border border-rose-300/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-100" role="alert">
            {errorMessage}
          </p>
        )}

        <button
          type="button"
          onClick={beginGoogleSignIn}
          disabled={redirecting || loading || setupStatus !== "ready"}
          className="mt-8 flex min-h-14 w-full items-center justify-center gap-3 rounded-2xl bg-white px-5 text-sm font-bold text-slate-800 shadow-lg shadow-black/10 transition hover:-translate-y-0.5 hover:bg-slate-50 disabled:cursor-wait disabled:opacity-70"
        >
          <GoogleMark />
          {redirecting ? "Connecting to Google…" : setupStatus === "ready" ? "Continue with Google" : setupStatus === "loading" ? "Checking sign-in setup…" : "Sign-in setup needed"}
        </button>
        {setupStatus === "unconfigured" && (
          <p className="mt-4 rounded-2xl border border-amber-200/20 bg-amber-300/10 px-4 py-3 text-xs leading-5 text-amber-100" role="status">
            Sign-in is not configured yet. Add the Google OAuth and JWT secret values from the project’s <code className="font-semibold">.env.example</code> to the project root <code className="font-semibold">.env</code> file.
          </p>
        )}
        {setupStatus === "database" && (
          <p className="mt-4 rounded-2xl border border-amber-200/20 bg-amber-300/10 px-4 py-3 text-xs leading-5 text-amber-100" role="status">
            The marketplace database is not connected yet. Add <code className="font-semibold">MONGODB_URI</code> to the project root <code className="font-semibold">.env</code> file.
          </p>
        )}
        {setupStatus === "unavailable" && (
          <p className="mt-4 rounded-2xl border border-rose-200/20 bg-rose-300/10 px-4 py-3 text-xs leading-5 text-rose-100" role="alert">
            We can’t reach the sign-in service right now. Please check the server and try again.
          </p>
        )}
        <p className="mt-5 text-center text-xs leading-5 text-white/45">By continuing, you agree to keep CAMPUS a respectful place for your college community.</p>
      </section>
      <p className="absolute bottom-5 px-5 text-center text-[11px] text-white/35">A little more life for the things we already own.</p>
    </main>
  );
}
