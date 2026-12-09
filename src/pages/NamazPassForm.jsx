import React, { useEffect, useState } from "react";
import "../styles/outpass.css";

import { db } from "../firebase";
import { collection, addDoc, getDocs, query, where } from "firebase/firestore";
import { createTeacherNotification } from "../services/notificationService";

export default function NamazPassForm() {
  const student = JSON.parse(localStorage.getItem("student"));
  const studentName = student?.name || "";
  const studentEmail = student?.email || "";
  const uid = student?.uid || "";
  const className = student?.class || "";

  const [form, setForm] = useState({
    phone: "",
    date: "",
  });

  const [message, setMessage] = useState("");
  const [dailyLimitReached, setDailyLimitReached] = useState(false);
  const [checkingLimit, setCheckingLimit] = useState(true);
  const [isFriday, setIsFriday] = useState(true);

  useEffect(() => {
    const today = new Date();
    const friday = today.getDay() === 5;
    setIsFriday(friday);
    setForm((prev) => ({ ...prev, date: today.toISOString().split("T")[0] }));
  }, []);

  const isNamazPassAllowedToday = () => {
    return new Date().getDay() === 5;
  };

  useEffect(() => {
    const checkDailyLimit = async () => {
      if (!uid) {
        setCheckingLimit(false);
        return;
      }

      try {
        const today = new Date().toISOString().split("T")[0];
        const existingQuery = query(
          collection(db, "namazPassRequests"),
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

    if (uid) checkDailyLimit();
  }, [uid]);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async () => {
    if (!form.phone) {
      setMessage("❌ Fill all fields");
      return;
    }

    if (!uid) {
      setMessage("❌ Student session is not available. Please login again.");
      return;
    }

    if (!isNamazPassAllowedToday()) {
      setMessage("❌ Namaz pass requests are allowed only on Friday.");
      return;
    }

    try {
      const today = new Date();
      const requestDate = form.date || today.toISOString().split("T")[0];
      const existingQuery = query(
        collection(db, "namazPassRequests"),
        where("uid", "==", uid),
        where("date", "==", requestDate)
      );

      const existingSnap = await getDocs(existingQuery);
      const existingRequests = existingSnap.docs.filter((docSnap) => {
        const data = docSnap.data() || {};
        return ["pending", "approved", "used"].includes(data.status);
      });

      if (existingRequests.length > 0) {
        setDailyLimitReached(true);
        setMessage("🚫 You already have a Friday Namaz pass request for today.");
        return;
      }

      const docRef = await addDoc(collection(db, "namazPassRequests"), {
        name: studentName,
        email: studentEmail,
        uid: uid,
        class: className,
        phone: form.phone,
        date: requestDate,
        status: "pending",
        type: "namaz",
        validOn: "Friday",
        createdAt: new Date(),
      });

      await createTeacherNotification({
        requestType: "namaz pass",
        requestId: docRef.id,
        studentName,
        className,
        requestCollection: "namazPassRequests",
      });

      setMessage("✅ Namaz pass request sent to your class teacher.");
      setForm({
        phone: "",
        date: requestDate,
      });
      setDailyLimitReached(true);
    } catch (error) {
      console.log(error);
      setMessage("❌ Error sending request");
    }
  };

  return (
    <div className="outpass-container">
      <div className="outpass-card">
        <p style={{ marginBottom: 12, color: "#0f766e", fontWeight: 600 }}>
          Friday-only pass for prayer / namaz outside campus.
        </p>

        {!isFriday ? (
          <div style={{ padding: 20, border: "2px solid #f59e0b", borderRadius: 12, background: "#fffbeb" }}>
            <h3 style={{ color: "#b45309", marginBottom: 10 }}>Not Available Today</h3>
            <p style={{ fontSize: 18, fontWeight: 700, color: "#92400e" }}>
              Namaz pass requests can only be submitted on Friday.
            </p>
          </div>
        ) : checkingLimit ? (
          <p style={{ fontSize: 16, fontWeight: 600, color: "#374151" }}>
            Checking your Friday request status...
          </p>
        ) : dailyLimitReached ? (
          <div style={{ padding: 20, border: "2px solid #0f766e", borderRadius: 12, background: "#ecfeff" }}>
            <h3 style={{ color: "#115e59", marginBottom: 10 }}>Request Already Sent</h3>
            <p style={{ fontSize: 18, fontWeight: 700, color: "#134e4a" }}>
              You already submitted a Friday Namaz pass request for today.
            </p>
          </div>
        ) : (
          <>
            <h2>Namaz Pass Request</h2>

            <input value={studentName || ""} disabled />
            <input value={studentEmail || ""} disabled />
            <input value={form.date} disabled />
            <input value={className || ""} disabled />

            <input
              type="number"
              name="phone"
              placeholder="Parent Phone Number"
              value={form.phone}
              onChange={handleChange}
            />

            <button onClick={handleSubmit}>Submit Request</button>
            {message && <p className="msg">{message}</p>}
          </>
        )}
      </div>
    </div>
  );
}
