import React, { useEffect, useState } from "react";
import "../styles/auth.css";

import { auth, db } from "../firebase";
import { signInWithEmailAndPassword, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";

import { useNavigate } from "react-router-dom";
import { getBranchFromClass } from "../constants/classOptions";
import { getValidSession, saveSession, sanitizeEmail } from "../utils/sessionManager";

export default function StudentAuth() {
  const navigate = useNavigate();

  useEffect(() => {
    const saved = getValidSession("student");
    if (saved) {
      navigate("/home-page");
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
      setMessage("❌ Please enter email and password");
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

      const studentRef = doc(db, "students", uid);
      const snap = await getDoc(studentRef);

      if (!snap.exists()) {
        await signOut(auth);
        setMessage("❌ This account is not registered as a student");
        return;
      }

      const studentData = snap.data();
      const studentClass = studentData.class || "";

      saveSession("student", {
        uid,
        email: normalizedEmail,
        name: studentData.name || "",
        rollNo: studentData.rollNo || "",
        class: studentClass,
        branch: studentData.branch || getBranchFromClass(studentClass),
        role: "student",
      });

      setMessage("✅ Login successful");
      setTimeout(() => navigate("/home-page"), 600);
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
          <div className="auth-badge">S</div>
          <div>
            <h2>Student Login</h2>
          </div>
        </div>
        <p>Access your smart campus dashboard</p>

        <div className="auth-form">
          <input type="email" name="email" placeholder="Enter Email" onChange={handleChange} autoComplete="email" value={form.email} />
          <input type="password" name="password" placeholder="Enter Password" onChange={handleChange} autoComplete="current-password" value={form.password} />
          <button onClick={handleSubmit} disabled={loading}>{loading ? "Logging in..." : "Login"}</button>
        </div>

        <a className="toggle-text" href="/teacher-auth">Are you a teacher?</a>
        {message && <p className="msg">{message}</p>}
      </div>
    </div>
  );
}