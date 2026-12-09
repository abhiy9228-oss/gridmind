import React, { useEffect, useState } from "react";
import "../styles/outpass.css";

import { db } from "../firebase";
import { collection, query, where, getDocs } from "firebase/firestore";

import { QRCodeCanvas } from "qrcode.react";

export default function StudentOutpassStatus() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  const student = JSON.parse(localStorage.getItem("student"));
  const uid = student?.uid;
  const today = new Date().toISOString().split("T")[0];

  // 🔥 Fetch only today's outpass requests for the student
  useEffect(() => {
    const fetchRequests = async () => {
      try {
        const q = query(
          collection(db, "outpassRequests"),
          where("uid", "==", uid),
          where("date", "==", today)
        );

        const snapshot = await getDocs(q);

        const data = snapshot.docs
          .map((doc) => ({
            id: doc.id,
            ...doc.data(),
          }))
          .filter((req) => req.date === today);

        setRequests(data);
      } catch (error) {
        console.log(error);
      }

      setLoading(false);
    };

    if (uid) fetchRequests();
  }, [uid, today]);

  return (
    <div className="outpass-container">
      <div style={{ width: "90%", maxWidth: "800px" }}>

        <h2 style={{ textAlign: "center", marginBottom: "20px" }}>
          My Outpass Requests
        </h2>

        {/* Loading */}
        {loading && <p style={{ textAlign: "center" }}>Loading...</p>}

        {/* No Data */}
        {!loading && requests.length === 0 && (
          <p style={{ textAlign: "center" }}>No requests found</p>
        )}

        {/* Requests */}
        {requests.map((req) => (
          <div className="outpass-card" key={req.id}>

            <h3>{req.name}</h3>

            <p><b>Class:</b> {req.class}</p>
            <p><b>Date:</b> {req.date}</p>
            <p><b>Reason:</b> {req.reason}</p>
            <p><b>Phone:</b> {req.phone}</p>

            {/* STATUS */}
            <p>
              <b>Status:</b>{" "}
              {req.status === "pending" && (
                <span style={{ color: "orange" }}>⏳ Class Teacher Pending</span>
              )}
              {req.status === "teacher_approved" && (
                <span style={{ color: "#b45309" }}>✅ Class Teacher Approved | HOD Pending</span>
              )}
              {req.status === "rejected" && (
                <span style={{ color: "red" }}>❌ Rejected</span>
              )}
              {req.status === "approved" && (
                <span style={{ color: "green" }}>✅ Approved by both</span>
              )}
              {req.status === "used" && (
                <span style={{ color: "gray" }}>🚫 Already Used</span>
              )}
            </p>

            {/* QR CODE */}
            {req.status === "approved" && (
              <div style={{ marginTop: "15px", textAlign: "center" }}>
                <QRCodeCanvas
                  value={JSON.stringify({
                    id: req.id,
                    requestId: req.id,
                    docId: req.id,
                    name: req.name,
                    class: req.class,
                    date: req.date,
                    phone: req.phone,
                    type: "outpass"
                  })}
                  size={150}
                />
                <p style={{ marginTop: "10px" }}>
                  Show this QR at gate
                </p>
              </div>
            )}

            {/* USED MESSAGE */}
            {req.status === "used" && (
              <div style={{ marginTop: "10px", color: "red", textAlign: "center" }}>
                ⚠️ This outpass has already been used
              </div>
            )}

          </div>
        ))}

      </div>
    </div>
  );
}