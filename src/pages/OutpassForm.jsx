import React, { useState, useEffect } from "react";
import "../styles/outpass.css";

// Firebase
import { db } from "../firebase";
import { collection, addDoc, getDocs, query, where } from "firebase/firestore";import { createTeacherNotification } from "../services/notificationService";
// QR
import { QRCodeSVG } from "qrcode.react";

export default function OutpassForm() {

  // 🔥 LocalStorage
const student = JSON.parse(localStorage.getItem("student"));
const studentName = student?.name || "";
const studentEmail = student?.email || "";
const uid = student?.uid || "";
const className = student?.class || "";

  const [form, setForm] = useState({
    reason: "",
    phone: "",
    date: "",
  });

  const [message, setMessage] = useState("");
  const [qrData, setQrData] = useState(null); // 🔥 NEW
  const [dailyLimitReached, setDailyLimitReached] = useState(false);
  const [checkingLimit, setCheckingLimit] = useState(true);

  // 📅 Today's date
  useEffect(() => {
    const today = new Date().toISOString().split("T")[0];
    setForm((prev) => ({ ...prev, date: today }));
  }, []);

  useEffect(() => {
    const checkDailyLimit = async () => {
      if (!uid) {
        setCheckingLimit(false);
        return;
      }

      try {
        const today = new Date().toISOString().split("T")[0];
        const existingQuery = query(
          collection(db, "outpassRequests"),
          where("uid", "==", uid),
          where("date", "==", today)
        );

        const existingSnap = await getDocs(existingQuery);
        const hasActiveRequest = existingSnap.docs.some((docSnap) => {
          const data = docSnap.data() || {};
          return ["pending", "approved", "used"].includes(data.status);
        });

        setDailyLimitReached(hasActiveRequest);
      } catch (error) {
        console.log(error);
      } finally {
        setCheckingLimit(false);
      }
    };

    checkDailyLimit();
  }, [uid]);

  // Handle input
  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  // 🚀 Submit
  const handleSubmit = async () => {
    if (!form.reason || !form.phone) {
      setMessage("❌ Fill all fields");
      return;
    }

    if (!uid) {
      setMessage("❌ Student session is not available. Please login again.");
      return;
    }

    try {
      const today = form.date || new Date().toISOString().split("T")[0];

      const existingQuery = query(
        collection(db, "outpassRequests"),
        where("uid", "==", uid),
        where("date", "==", today)
      );

      const existingSnap = await getDocs(existingQuery);
      const existingRequests = existingSnap.docs.filter((docSnap) => {
        const data = docSnap.data() || {};
        return ["pending", "approved", "used"].includes(data.status);
      });

      if (existingRequests.length > 0) {
        setDailyLimitReached(true);
        setMessage("🚫 You already have an outpass request for today. You cannot apply again for the rest of the day.");
        return;
      }

      const docRef = await addDoc(collection(db, "outpassRequests"), {
        name: studentName,
        email: studentEmail,
        uid: uid,
        class: className,
        reason: form.reason,
        phone: form.phone,
        date: today,
        status: "pending",
        teacherApproved: false,
        hodApproved: false,
        hodStatus: "pending",
        qrGenerated: false,
        createdAt: new Date()
      });

      await createTeacherNotification({
        requestType: "outpass",
        requestId: docRef.id,
        studentName: studentName,
        className,
        requestCollection: "outpassRequests",
      });

      // 🔥 CREATE QR DATA
      const qr = JSON.stringify({
        id: docRef.id, // 🔥 IMPORTANT (used in scanner)
        name: studentName,
        class: className,
        type: "outpass"
      });

      setQrData(qr);

      setMessage("✅ Request sent & QR generated");

      // Reset form
      setForm({
        reason: "",
        phone: "",
        date: form.date,
      });

    } catch (error) {
      console.log(error);
      setMessage("❌ Error sending request");
    }
  };

  return (
    <div className="outpass-container">
      <div className="outpass-card">
        <p style={{ marginBottom: 12, color: "#b91c1c", fontWeight: 600 }}>
          Daily limit: one outpass request per student per day.
        </p>

        {checkingLimit ? (
          <p style={{ fontSize: 16, fontWeight: 600, color: "#374151" }}>Checking your daily request status...</p>
        ) : dailyLimitReached ? (
          <div style={{ padding: 20, border: "2px solid #b91c1c", borderRadius: 12, background: "#fef2f2" }}>
            <h3 style={{ color: "#b91c1c", marginBottom: 10 }}>Daily Limit Reached</h3>
            <p style={{ fontSize: 18, fontWeight: 700, color: "#991b1b" }}>
              You already have an outpass request for today.
            </p>
            <p style={{ fontSize: 16, marginTop: 8 }}>
              You cannot apply for another outpass until the next day.
            </p>
          </div>
        ) : (
          <>
            <h2>Outpass Request</h2>

            {/* Auto-filled */}
            <input value={studentName || ""} disabled />
            <input value={studentEmail || ""} disabled />
            <input value={form.date} disabled />
            <input value={className || ""} disabled />

            {/* Phone */}
            <input
              type="number"
              name="phone"
              placeholder="Parent Phone Number"
              value={form.phone}
              onChange={handleChange}
            />

            {/* Reason */}
            <textarea
              name="reason"
              placeholder="Enter reason for leave"
              value={form.reason}
              onChange={handleChange}
            />

            {/* Submit */}
            <button onClick={handleSubmit}>
              Submit Request
            </button>

            {/* Message */}
            {message && <p className="msg">{message}</p>}
          </>
        )}

        {/* 🔥 QR DISPLAY AFTER SUBMIT */}
      </div>
    </div>
  );
}