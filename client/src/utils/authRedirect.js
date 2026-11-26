const returnPathKey = "campus-post-auth-path";
const allowedPostAuthPaths = new Set(["/", "/search", "/sell", "/chat", "/profile"]);

export function normalizePostAuthPath(path) {
  if (typeof path !== "string") return "/";
  const cleanPath = path.split(/[?#]/, 1)[0];
  return allowedPostAuthPaths.has(cleanPath) ? cleanPath : "/";
}

export function takePostAuthPath() {
  try {
    const path = window.sessionStorage.getItem(returnPathKey);
    window.sessionStorage.removeItem(returnPathKey);
    return normalizePostAuthPath(path);
  } catch {
    return "/";
  }
}

export function rememberPostAuthPath(path) {
  try {
    window.sessionStorage.setItem(returnPathKey, normalizePostAuthPath(path));
  } catch {
    // Sign-in still proceeds when session storage is unavailable.
  }
}
