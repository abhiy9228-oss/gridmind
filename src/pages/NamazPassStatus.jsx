import React, { useEffect, useState } from "react";
import "../styles/outpass.css";

import { db } from "../firebase";
import { collection, query, where, getDocs } from "firebase/firestore";

import { QRCodeCanvas } from "qrcode.react";

export default function NamazPassStatus() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  const student = JSON.parse(localStorage.getItem("student"));
  const uid = student?.uid;

  useEffect(() => {
    const fetchRequests = async () => {
      try {
        if (!uid) {
          setLoading(false);
          return;
        }

        const q = query(
          collection(db, "namazPassRequests"),
          where("uid", "==", uid)
        );

        const snapshot = await getDocs(q);

        const data = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));

        setRequests(data);
      } catch (error) {
        console.log(error);
      }

      setLoading(false);
    };

    if (uid) {
      fetchRequests();
      const interval = setInterval(fetchRequests, 5000);
      return () => clearInterval(interval);
    }

    setLoading(false);
  }, [uid]);

  return (
    <div className="outpass-container">
      <div style={{ width: "90%", maxWidth: "800px" }}>
        <h2 style={{ textAlign: "center", marginBottom: "20px" }}>
          My Namaz Pass Requests
        </h2>

        {loading && <p style={{ textAlign: "center" }}>Loading...</p>}

        {!loading && requests.length === 0 && (
          <p style={{ textAlign: "center" }}>No requests found</p>
        )}

        {requests.map((req) => (
          <div className="outpass-card" key={req.id}>
            <h3>{req.name}</h3>
            <p><b>Class:</b> {req.class}</p>
            <p><b>Date:</b> {req.date}</p>
            <p><b>Phone:</b> {req.phone}</p>
            <p><b>Type:</b> {req.type || "namaz"}</p>

            <p>
              <b>Status:</b>{" "}
              {req.status === "pending" && (
                <span style={{ color: "orange" }}>⏳ Pending</span>
              )}
              {req.status === "rejected" && (
                <span style={{ color: "red" }}>❌ Rejected</span>
              )}
              {req.status === "approved" && (
                <span style={{ color: "green" }}>✅ Approved</span>
              )}
              {req.status === "used" && (
                <span style={{ color: "gray" }}>🚫 Already Used</span>
              )}
            </p>

            {req.status === "approved" && (
              <div style={{ marginTop: "18px" }}>
                <div
                  style={{
                    border: "2px solid #22c55e",
                    borderRadius: "18px",
                    background: "linear-gradient(135deg, #ecfdf5 0%, #f0fdf4 100%)",
                    padding: "18px 16px",
                    textAlign: "center",
                    boxShadow: "0 10px 25px rgba(34, 197, 94, 0.12)",
                  }}
                >
                  <div
                    style={{
                      display: "inline-block",
                      background: "#16a34a",
                      color: "#fff",
                      fontWeight: 700,
                      borderRadius: "999px",
                      padding: "6px 12px",
                      fontSize: "12px",
                      letterSpacing: "0.08em",
                      textTransform: "uppercase",
                      marginBottom: "12px",
                    }}
                  >
                    QR Pass
                  </div>

                  <p style={{ margin: "0 0 10px", fontWeight: 700, color: "#14532d" }}>
                    Namaz Access Approved
                  </p>

                  <div
                    style={{
                      display: "inline-block",
                      background: "#fff",
                      borderRadius: "16px",
                      padding: "12px",
                      border: "1px solid rgba(34, 197, 94, 0.2)",
                    }}
                  >
                    <QRCodeCanvas
                      value={JSON.stringify({
                        id: req.id,
                        requestId: req.id,
                        docId: req.id,
                        name: req.name,
                        class: req.class,
                        date: req.date,
                        phone: req.phone,
                        type: "namaz",
                      })}
                      size={160}
                    />
                  </div>

                  <p style={{ marginTop: "12px", marginBottom: 0, color: "#166534", fontWeight: 600 }}>
                    Show this QR pass to access the gate
                  </p>
                </div>
              </div>
            )}

            {req.status === "used" && (
              <div style={{ marginTop: "10px", color: "red", textAlign: "center" }}>
                ⚠️ This namaz pass has already been used
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
