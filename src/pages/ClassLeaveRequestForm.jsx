import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { addDoc, collection, doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";
import "../styles/outpass.css";

export default function ClassLeaveRequestForm() {
  const navigate = useNavigate();
  const storedStudent = JSON.parse(localStorage.getItem("student") || "{}");

  const today = new Date().toISOString().split("T")[0];
  const [form, setForm] = useState({
    name: storedStudent.name || "",
    rollNo: storedStudent.rollNo || "",
    className: storedStudent.class || "",
    date: today,
    eventName: "",
    reason: "",
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const fetchStudentDetails = async () => {
      if (!storedStudent?.uid) return;

      try {
        const studentRef = doc(db, "students", storedStudent.uid);
        const snap = await getDoc(studentRef);

        if (!snap.exists()) return;

        const studentData = snap.data();
        const nextForm = {
          name: studentData.name || storedStudent.name || "",
          rollNo: studentData.rollNo || storedStudent.rollNo || "",
          className: studentData.class || storedStudent.class || "",
          date: today,
          eventName: form.eventName,
          reason: form.reason,
        };

        setForm((prev) => ({ ...prev, ...nextForm }));
      } catch (error) {
        console.error("Failed to fetch student details for request form:", error);
      }
    };

    fetchStudentDetails();
  }, [storedStudent?.uid]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.name || !form.rollNo || !form.className || !form.reason.trim()) {
      setMessage("Please fill in your name, roll number, class, and leave reason.");
      return;
    }

    setLoading(true);

    try {
      await addDoc(collection(db, "classLeaveRequests"), {
        uid: storedStudent.uid || "",
        studentUid: storedStudent.uid || "",
        name: form.name,
        rollNo: form.rollNo,
        class: form.className,
        date: form.date || today,
        eventName: form.eventName || "College Event",
        reason: form.reason,
        type: "class_leave",
        status: "pending",
        teacherApproved: false,
        hodApproved: false,
        teacherStatus: "pending",
        hodStatus: "pending",
        createdAt: new Date(),
      });

      setMessage("✅ Leave request submitted successfully.");
      setTimeout(() => navigate("/class-leave-status"), 700);
    } catch (error) {
      console.error(error);
      setMessage("❌ Failed to submit request. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="outpass-container">
      <div className="outpass-box" style={{ maxWidth: 700 }}>
        <h2 style={{ textAlign: "center", marginBottom: 18 }}>Apply Request Pass</h2>

        {message && (
          <p style={{ marginBottom: 18, color: message.includes("✅") ? "green" : "#b91c1c", fontWeight: 600 }}>
            {message}
          </p>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <label>
              Name
              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                readOnly={Boolean(storedStudent.name)}
                required
              />
            </label>

            <label>
              Roll No
              <input
                name="rollNo"
                value={form.rollNo}
                onChange={handleChange}
                readOnly={Boolean(storedStudent.rollNo)}
                required
              />
            </label>

            <label>
              Class
              <input
                name="className"
                value={form.className}
                onChange={handleChange}
                readOnly={Boolean(storedStudent.class)}
                required
              />
            </label>

            <label>
              Date
              <input type="date" name="date" value={form.date} onChange={handleChange} required />
            </label>

            <label style={{ gridColumn: "1 / -1" }}>
              Event / Reason for leaving class
              <input
                name="eventName"
                value={form.eventName}
                onChange={handleChange}
                placeholder="Example: Festicaval college event"
              />
            </label>

            <label style={{ gridColumn: "1 / -1" }}>
              Reason for leaving class
              <textarea
                name="reason"
                value={form.reason}
                onChange={handleChange}
                rows={5}
                placeholder="Example: Attending the Festicaval organising in college and representing the class."
                required
              />
            </label>
          </div>

          <div style={{ display: "flex", gap: 12, marginTop: 20, flexWrap: "wrap" }}>
            <button type="submit" className="submit-btn" disabled={loading}>
              {loading ? "Submitting..." : "Submit Request"}
            </button>
            <button type="button" className="secondary-btn" onClick={() => navigate("/home-page")}>
              Back to Home
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
