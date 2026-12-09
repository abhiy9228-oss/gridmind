const SESSION_TTL_MS = 15 * 24 * 60 * 60 * 1000;
const STORAGE_KEYS = [
  "student",
  "teacher",
  "hod",
  "teacherName",
  "teacherClass",
  "designation",
  "teacherEmail",
];

export function sanitizeEmail(email = "") {
  return String(email || "").trim().toLowerCase();
}

export function isStrongPassword(password = "") {
  const value = String(password || "");
  return value.length >= 8 && /[A-Z]/.test(value) && /[a-z]/.test(value) && /\d/.test(value);
}

export function saveSession(key, data) {
  if (!key) return;

  const sessionData = {
    ...data,
    expiresAt: Date.now() + SESSION_TTL_MS,
    loggedInAt: Date.now(),
  };

  sessionStorage.setItem(key, JSON.stringify(sessionData));
  localStorage.setItem(key, JSON.stringify(sessionData));
}

export function getValidSession(key) {
  if (!key) return null;

  try {
    const raw = sessionStorage.getItem(key) || localStorage.getItem(key);
    if (!raw) return null;

    const session = JSON.parse(raw);
    if (!session || !session.uid) {
      clearSession(key);
      return null;
    }

    const isExpired = !session.expiresAt || Date.now() > Number(session.expiresAt);
    if (isExpired) {
      clearSession(key);
      return null;
    }

    return session;
  } catch (error) {
    clearSession(key);
    return null;
  }
}

export function clearSession(key) {
  if (!key) return;
  sessionStorage.removeItem(key);
  localStorage.removeItem(key);
}

export function logoutAllSessions() {
  STORAGE_KEYS.forEach((key) => {
    clearSession(key);
  });
}
