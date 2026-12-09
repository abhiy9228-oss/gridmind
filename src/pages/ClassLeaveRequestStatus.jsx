import React, { useEffect, useState } from "react";
import { collection, query, where, getDocs } from "firebase/firestore";
import { db } from "../firebase";
import "../styles/outpass.css";

export default function ClassLeaveRequestStatus() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  const student = JSON.parse(localStorage.getItem("student") || "{}");
  const uid = student?.uid;

  useEffect(() => {
    const fetchRequests = async () => {
      if (!uid) {
        setLoading(false);
        return;
      }

      try {
        const q = query(collection(db, "classLeaveRequests"), where("uid", "==", uid));
        const snapshot = await getDocs(q);
        const data = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
        setRequests(data);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };

    fetchRequests();
  }, [uid]);

  return (
    <div className="outpass-container">
      <div style={{ width: "90%", maxWidth: "900px" }}>
        <h2 style={{ textAlign: "center", marginBottom: 18 }}>My Class Leave Requests</h2>

        {loading && <p style={{ textAlign: "center" }}>Loading...</p>}

        {!loading && requests.length === 0 && (
          <p style={{ textAlign: "center" }}>No class leave requests found.</p>
        )}

        {requests.map((req) => (
          <div className="outpass-card" key={req.id}>
            <h3>{req.name}</h3>
            <p><b>Roll No:</b> {req.rollNo}</p>
            <p><b>Class:</b> {req.class}</p>
            <p><b>Date:</b> {req.date}</p>
            <p><b>Event:</b> {req.eventName || "College Event"}</p>
            <p><b>Reason:</b> {req.reason}</p>

            <p>
              <b>Class Teacher:</b>{" "}
              {req.teacherStatus === "approved" ? "✅ Approved" : req.teacherStatus === "rejected" ? "❌ Rejected" : "⏳ Pending"}
            </p>

            <p>
              <b>HOD:</b>{" "}
              {req.hodStatus === "approved" ? "✅ Approved" : req.hodStatus === "rejected" ? "❌ Rejected" : "⏳ Pending"}
            </p>

            <p>
              <b>Final Status:</b>{" "}
              {req.status === "approved" ? "✅ Approved to leave class" : req.status === "rejected" ? "❌ Rejected" : "⏳ Pending review"}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
