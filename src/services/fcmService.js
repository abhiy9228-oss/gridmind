import { doc, setDoc } from "firebase/firestore";
import { getToken, onMessage } from "firebase/messaging";
import { db, messaging } from "../firebase";

export async function registerFirebaseMessagingSw() {
  if (!("serviceWorker" in navigator)) return false;

  try {
    await navigator.serviceWorker.register("/firebase-messaging-sw.js");
    return true;
  } catch (error) {
    console.error("FCM service worker registration failed:", error);
    return false;
  }
}

export async function enableFcmForUser({ role, uid, collectionName }) {
  if (!role || !uid) return null;

  if (!("Notification" in window)) {
    console.warn("This browser does not support notifications.");
    return null;
  }

  if (Notification.permission === "default") {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return null;
  }

  if (Notification.permission !== "granted") {
    return null;
  }

  await registerFirebaseMessagingSw();

  const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;
  if (!vapidKey) {
    console.warn("Missing VITE_FIREBASE_VAPID_KEY in environment. Add it from Firebase Console > Cloud Messaging > Web configuration.");
    return null;
  }

  try {
    const token = await getToken(messaging, { vapidKey });
    if (!token) return null;

    const targetCollection = collectionName || (role === "hod" ? "hods" : "teachers");
    const targetRef = doc(db, targetCollection, uid);
    await setDoc(targetRef, { fcmToken: token, fcmTokens: [token] }, { merge: true });

    return token;
  } catch (error) {
    console.error("FCM token registration failed:", error);
    return null;
  }
}

export function listenForIncomingFcmMessages(callback) {
  if (!messaging) return null;

  return onMessage(messaging, (payload) => {
    if (typeof callback === "function") {
      callback(payload);
    }
  });
}
