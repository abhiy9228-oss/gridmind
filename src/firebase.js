import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getMessaging } from "firebase/messaging";

const firebaseConfig = {
  apiKey: "AIzaSyBmhYW2U83q5PQrAyKHVu_ajB2y0X2_5lk",
  authDomain: "project-expo-2026.firebaseapp.com",
  projectId: "project-expo-2026",
  storageBucket: "project-expo-2026.firebasestorage.app",
  messagingSenderId: "599195356463",
  appId: "1:599195356463:web:95862cb09a8ed3c670e5da"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const messaging = getMessaging(app);