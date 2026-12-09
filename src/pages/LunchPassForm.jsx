import React, { useEffect, useState } from "react";
import "../styles/outpass.css";

import { db } from "../firebase";
import { collection, addDoc } from "firebase/firestore";
import { createTeacherNotification } from "../services/notificationService";

export default function LunchPassForm() {
  // 🔥 Get from localStorage

const student = JSON.parse(localStorage.getItem("student"));
const studentName = student?.name || "";
const studentEmail = student?.email || "";
const uid = student?.uid || "";
const className = student?.class || "";

  const [form, setForm] = useState({
    studentPhone: "",
    parentPhone: "",
    pgName: "",
    pgLocation: "",
    pgPhone: "",
    date: "",
  });

  const [message, setMessage] = useState("");

  // 📅 Set today's date
  useEffect(() => {
    const today = new Date().toISOString().split("T")[0];
    setForm((prev) => ({ ...prev, date: today }));
  }, []);

  // Handle input
  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  // Submit
  const handleSubmit = async () => {
    if (
      !form.studentPhone ||
      !form.parentPhone ||
      !form.pgName ||
      !form.pgLocation ||
      !form.pgPhone
    ) {
      setMessage("❌ Please fill all fields");
      return;
    }

    try {
      const docRef = await addDoc(collection(db, "lunchPassRequests"), {
        name: studentName,
        email: studentEmail,
        uid: uid,
        class: className,
        date: form.date,

        studentPhone: form.studentPhone,
        parentPhone: form.parentPhone,
        pgName: form.pgName,
        pgLocation: form.pgLocation,
        pgPhone: form.pgPhone,

        status: "pending",
        teacherApproved: false,
        hodApproved: false,
        hodStatus: "pending",
        qrGenerated: false,
        createdAt: new Date(),
      });

      await createTeacherNotification({
        requestType: "lunch pass",
        requestId: docRef.id,
        studentName,
        className,
        requestCollection: "lunchPassRequests",
      });

      setMessage("✅ Lunch Pass Request Sent");

      // reset form
      setForm({
        studentPhone: "",
        parentPhone: "",
        pgName: "",
        pgLocation: "",
        pgPhone: "",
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

        <h2>Lunch Pass Application</h2>

        {/* Auto-filled */}
    <input value={studentName || ""} disabled />
        <input value={studentEmail || ""} disabled />
        <input value={form.date} disabled />
        <input value={className || ""} disabled/>


        {/* Student Phone */}
        <input
          type="number"
          name="studentPhone"
          placeholder="Student Phone Number"
          value={form.studentPhone}
          onChange={handleChange}
        />

        {/* Parent Phone */}
        <input
          type="number"
          name="parentPhone"
          placeholder="Parent Phone Number"
          value={form.parentPhone}
          onChange={handleChange}
        />

        {/* PG Name */}
        <input
          type="text"
          name="pgName"
          placeholder="PG Name"
          value={form.pgName}
          onChange={handleChange}
        />

        {/* PG Location */}
        <input
          type="text"
          name="pgLocation"
          placeholder="PG Location"
          value={form.pgLocation}
          onChange={handleChange}
        />

        {/* PG Phone */}
        <input
          type="number"
          name="pgPhone"
          placeholder="PG Owner Phone Number"
          value={form.pgPhone}
          onChange={handleChange}
        />

        {/* Submit */}
        <button onClick={handleSubmit}>
          Apply Lunch Pass
        </button>

        {/* Message */}
        {message && <p className="msg">{message}</p>}

      </div>
    </div>
  );
}