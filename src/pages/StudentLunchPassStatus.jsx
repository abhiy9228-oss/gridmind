import React, { useEffect, useState } from "react";
import "../styles/outpass.css";

import { db } from "../firebase";
import { collection, query, where, getDocs } from "firebase/firestore";

import { QRCodeCanvas } from "qrcode.react";

export default function StudentLunchPassStatus() {
  const [requests, setRequests] = useState([]);
  const [today, setToday] = useState("");

const student = JSON.parse(localStorage.getItem("student"));

  const uid = student.uid
  // 📅 Get today's date (updates on reload)
  useEffect(() => {
    const currentDate = new Date().toISOString().split("T")[0];
    setToday(currentDate);
  }, []);

  // 🔥 Fetch approved lunch pass
  useEffect(() => {
    const fetchRequests = async () => {
      const q = query(
        collection(db, "lunchPassRequests"),
        where("uid", "==", uid)
      );

      const snapshot = await getDocs(q);

      const data = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));

      setRequests(data);
    };

    if (uid) fetchRequests();
  }, [uid]);

  return (
    <div className="outpass-container">
      <div style={{ width: "90%", maxWidth: "800px" }}>

        <h2 style={{ textAlign: "center" }}>
          My Lunch Pass
        </h2>

        {requests.length === 0 && (
          <p style={{ textAlign: "center" }}>No requests found</p>
        )}

        {requests.map((req) => (
          <div className="outpass-card" key={req.id}>

            <h3>{req.name}</h3>

            <p><b>Class:</b> {req.class}</p>
            <p><b>PG:</b> {req.pgName}</p>
            <p><b>Location:</b> {req.pgLocation}</p>

            {/* STATUS */}
            <p>
              <b>Status:</b>{" "}
              {req.status === "pending" && "⏳ Class Teacher Pending"}
              {req.status === "teacher_approved" && "✅ Class Teacher Approved | HOD Pending"}
              {req.status === "rejected" && "❌ Rejected"}
              {req.status === "approved" && "✅ Approved by both"}
            </p>
            <p>
              <b>Today:</b>{" "}
              {req.lastScannedDate === today ? "⚠️ Already scanned today" : "✅ Ready for scan"}
            </p>

            {/* 🔥 DYNAMIC DAILY QR */}
            {req.status === "approved" && (
              <div style={{ textAlign: "center", marginTop: "15px" }}>

                <QRCodeCanvas
                  value={JSON.stringify({
                    id: req.id,
                    requestId: req.id,
                    docId: req.id,
                    name: req.name,
                    class: req.class,
                    pgName: req.pgName,
                    date: today,
                    type: "lunch"
                  })}
                  size={180}
                />

                <p style={{ marginTop: "10px" }}>
                  Valid for: <b>{today}</b>
                </p>

                <p style={{ fontSize: "12px", color: "gray" }}>
                  This QR stays valid for daily use and will work again on the next day.
                </p>
              </div>
            )}

          </div>
        ))}

      </div>
    </div>
  );
}