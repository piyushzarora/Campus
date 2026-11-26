import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { takePostAuthPath } from "../utils/authRedirect.js";

export default function AuthCallback() {
  const { isAuthenticated, loading } = useAuth();
  const navigate = useNavigate();
  const handled = useRef(false);

  useEffect(() => {
    if (loading || handled.current) return;
    handled.current = true;
    navigate(isAuthenticated ? takePostAuthPath() : "/login?error=google_sign_in_failed", { replace: true });
  }, [isAuthenticated, loading, navigate]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-campus-ink px-6 text-white">
      <div className="text-center" role="status" aria-live="polite">
        <span className="mx-auto block h-10 w-10 animate-spin rounded-full border-2 border-campus-lime border-t-transparent" />
        <p className="mt-5 text-sm text-white/70">Finishing your sign-in…</p>
      </div>
    </main>
  );
}
