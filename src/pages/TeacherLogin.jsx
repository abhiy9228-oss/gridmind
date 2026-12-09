import React, { useEffect, useState } from "react";
import "../styles/auth.css";

import { auth, db } from "../firebase";
import { signInWithEmailAndPassword, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";

import { useNavigate } from "react-router-dom";
import { getValidSession, saveSession, sanitizeEmail } from "../utils/sessionManager";
import { enableFcmForUser } from "../services/fcmService";

export default function TeacherLogin() {
  const navigate = useNavigate();

  useEffect(() => {
    const saved = getValidSession("teacher");
    if (saved) {
      navigate("/teacher-page");
    }
  }, [navigate]);

  const [form, setForm] = useState({ email: "", password: "" });
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async () => {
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
      const teacherRef = doc(db, "teachers", uid);
      const teacherSnap = await getDoc(teacherRef);

      if (!teacherSnap.exists()) {
        await signOut(auth);
        setMessage("❌ This account is not registered as a teacher");
        return;
      }

      const teacherData = teacherSnap.data();
      const teacherSession = {
        uid,
        email: normalizedEmail,
        name: teacherData.name || "",
        classTeacher: teacherData.classTeacher || "",
        branch: teacherData.branch || teacherData.department || "",
        designation: teacherData.designation || "Teacher",
        role: "teacher",
      };

      saveSession("teacher", teacherSession);
      localStorage.setItem("teacherName", teacherData.name || "");
      localStorage.setItem("teacherClass", teacherData.classTeacher || "");
      localStorage.setItem("designation", teacherData.designation || "Teacher");
      localStorage.setItem("teacherEmail", normalizedEmail);

      await enableFcmForUser({ role: "teacher", uid, collectionName: "teachers" });
      setMessage("✅ Login successful");
      setTimeout(() => navigate("/teacher-page"), 600);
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

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="auth-badge">T</div>
          <div>
            <h2>Teacher Login</h2>
          </div>
        </div>
        <p>Manage requests and approvals securely</p>

        <div className="auth-form">
          <input type="email" name="email" placeholder="Enter Teacher Email" onChange={handleChange} autoComplete="email" value={form.email} />
          <input type="password" name="password" placeholder="Enter Password" onChange={handleChange} autoComplete="current-password" value={form.password} />
          <button onClick={handleSubmit} disabled={loading}>{loading ? "Logging in..." : "Login"}</button>
        </div>

        <a className="toggle-text" href="/">Back to student login</a>
        {message && <p className="msg">{message}</p>}
      </div>
    </div>
  );
}