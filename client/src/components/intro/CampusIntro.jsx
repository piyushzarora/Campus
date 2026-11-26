import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useState } from "react";

const introKey = "campus-intro-seen-v1";

function hasSeenIntro() {
  try {
    return window.sessionStorage.getItem(introKey) === "true";
  } catch {
    return false;
  }
}

export default function CampusIntro() {
  const reduceMotion = useReducedMotion();
  const [visible, setVisible] = useState(() => !hasSeenIntro());

  const finish = useCallback(() => {
    try {
      window.sessionStorage.setItem(introKey, "true");
    } catch {
      // The intro still works when session storage is unavailable.
    }
    setVisible(false);
  }, []);

  useEffect(() => {
    if (!visible) return undefined;
    if (reduceMotion) {
      finish();
      return undefined;
    }
    const timeout = window.setTimeout(finish, 1900);
    return () => window.clearTimeout(timeout);
  }, [visible, reduceMotion, finish]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          type="button"
          key="campus-intro"
          onClick={finish}
          aria-label="Skip CAMPUS intro animation"
          className="fixed inset-0 z-[100] flex cursor-pointer items-center justify-center overflow-hidden border-0 bg-[#080a10] text-white outline-none"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.24, ease: "easeOut" }}
        >
          <span className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_52%_52%,rgba(169,220,63,0.13),transparent_43%)]" />
          <motion.span
            className="pointer-events-none relative text-5xl font-black tracking-[0.12em] sm:text-7xl md:text-8xl"
            initial={{ scale: 1, opacity: 1, letterSpacing: "0.12em" }}
            animate={{ scale: 17, opacity: 0, letterSpacing: "0.34em" }}
            transition={{ duration: 1.65, ease: [0.72, 0, 0.25, 1] }}
            onAnimationComplete={finish}
          >
            CAMPUS
          </motion.span>
          <span className="absolute bottom-8 left-0 right-0 text-center text-[10px] font-semibold uppercase tracking-[0.28em] text-white/45">Tap anywhere to skip</span>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
