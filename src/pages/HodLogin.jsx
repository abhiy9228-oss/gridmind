import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, db } from "../firebase";
import { BRANCH_OPTIONS } from "../constants/classOptions";
import { getValidSession, isStrongPassword, saveSession, sanitizeEmail } from "../utils/sessionManager";
import { enableFcmForUser } from "../services/fcmService";
import "../styles/auth.css";

export default function HodLogin() {
  const navigate = useNavigate();

  useEffect(() => {
    const saved = getValidSession("hod");
    if (saved) {
      navigate("/hod-page");
    }
  }, [navigate]);

  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "", designation: "HOD", branches: [] });
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleBranchToggle = (branch) => {
    setForm((prev) => {
      const exists = prev.branches.includes(branch);
      return { ...prev, branches: exists ? prev.branches.filter((item) => item !== branch) : [...prev.branches, branch] };
    });
  };

  const saveHodSession = (hodData) => {
    saveSession("hod", {
      ...hodData,
      uid: hodData.uid || hodData.id,
      branches: hodData.branches || [],
      role: "hod",
    });
  };

  const handleLogin = async () => {
    setMessage("");
    const normalizedEmail = sanitizeEmail(form.email);

    if (!normalizedEmail || !form.password) {
      setMessage("❌ Enter email and password");
      return;
    }

    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
      setMessage("❌ Please enter a valid email address");
      return;
    }

    setLoading(true);

    try {
      const userCred = await signInWithEmailAndPassword(auth, normalizedEmail, form.password);
      const uid = userCred.user.uid;
      const hodRef = doc(db, "hods", uid);
      const hodSnap = await getDoc(hodRef);

      if (!hodSnap.exists()) {
        await signOut(auth);
        setMessage("❌ This account is not registered as HOD");
        return;
      }

      const hod = hodSnap.data();
      saveHodSession({ ...hod, uid });
      await enableFcmForUser({ role: "hod", uid, collectionName: "hods" });
      setMessage("✅ HOD login successful");
      setTimeout(() => navigate("/hod-page"), 600);
    } catch (error) {
      if (error.code === "auth/user-not-found") {
        setMessage("❌ User not found");
      } else if (error.code === "auth/wrong-password") {
        setMessage("❌ Wrong password");
      } else if (error.code === "auth/too-many-requests") {
        setMessage("❌ Too many failed attempts. Please try again later.");
      } else {
        setMessage("❌ " + error.message);
      }
    }

    setLoading(false);
  };

  const handleCreateHod = async () => {
    setMessage("");

    const normalizedEmail = sanitizeEmail(form.email);
    if (!form.name || !normalizedEmail || !form.password || !form.branches.length) {
      setMessage("❌ Enter name, email, password and select at least one branch");
      return;
    }

    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
      setMessage("❌ Please enter a valid email address");
      return;
    }

    if (!isStrongPassword(form.password)) {
      setMessage("❌ Password must be at least 8 characters and include uppercase, lowercase, and a number");
      return;
    }

    setLoading(true);

    try {
      const userCred = await createUserWithEmailAndPassword(auth, normalizedEmail, form.password);
      const uid = userCred.user.uid;
      const hodData = {
        uid,
        name: form.name.trim(),
        email: normalizedEmail,
        designation: form.designation || "HOD",
        branches: form.branches,
      };

      await setDoc(doc(db, "hods", uid), hodData);
      saveHodSession(hodData);
      await enableFcmForUser({ role: "hod", uid, collectionName: "hods" });
      setMessage("✅ New HOD account created successfully");
      setTimeout(() => navigate("/hod-page"), 600);
    } catch (error) {
      if (error.code === "auth/email-already-in-use") {
        setMessage("❌ This email is already registered");
      } else if (error.code === "auth/weak-password") {
        setMessage("❌ Password should be at least 6 characters");
      } else if (error.code === "auth/admin-restricted-operation") {
        setMessage("❌ Firebase Email/Password sign-in is disabled. Enable it in Firebase Console → Authentication → Sign-in method.");
      } else {
        setMessage("❌ " + error.message);
      }
    }

    setLoading(false);
  };

  const handleSubmit = () => {
    if (mode === "create") {
      handleCreateHod();
      return;
    }

    handleLogin();
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="auth-badge">H</div>
          <div>
            <h2>{mode === "create" ? "Create HOD" : "HOD Login"}</h2>
          </div>
        </div>
        <p>Approve requests after class teacher review</p>

        <div className="auth-form">
          {mode === "create" && (
            <>
              <input type="text" name="name" placeholder="HOD Full Name" onChange={handleChange} value={form.name} />
              <input type="text" name="designation" placeholder="Designation" onChange={handleChange} value={form.designation} />

              <div style={{ marginTop: "8px", marginBottom: "12px" }}>
                <p style={{ margin: "0 0 10px", fontSize: "14px", color: "#374151" }}>Select all branches this HOD should approve</p>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "8px" }}>
                  {BRANCH_OPTIONS.map((branch) => (
                    <label key={branch} style={{ display: "flex", alignItems: "center", gap: "8px", background: "#f3f4f6", padding: "8px 10px", borderRadius: "8px", fontSize: "14px", textTransform: "uppercase" }}>
                      <input type="checkbox" checked={form.branches.includes(branch)} onChange={() => handleBranchToggle(branch)} />
                      <span>{branch}</span>
                    </label>
                  ))}
                </div>
              </div>
            </>
          )}

          <input type="email" name="email" placeholder="Enter HOD Email" onChange={handleChange} value={form.email} autoComplete="email" />
          <input type="password" name="password" placeholder="Enter Password" onChange={handleChange} value={form.password} autoComplete="current-password" />

          <button onClick={handleSubmit} disabled={loading}>{loading ? mode === "create" ? "Creating account..." : "Logging in..." : mode === "create" ? "Create HOD Login" : "Login"}</button>
        </div>

        <button type="button" className="toggle-text" onClick={() => { setMode(mode === "login" ? "create" : "login"); setMessage(""); }} style={{ background: "transparent", border: "none", color: "#3b82f6", cursor: "pointer", marginTop: "10px" }}>
          {mode === "login" ? "Create new HOD login" : "Already have an HOD login? Login"}
        </button>

        <a className="toggle-text" href="/teacher-auth">Back to teacher login</a>
        {message && <p className="msg">{message}</p>}
      </div>
    </div>
  );
}
