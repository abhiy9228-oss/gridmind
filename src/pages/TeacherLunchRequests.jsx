import React, { useEffect, useState } from "react";
import "../styles/teacher.css";

import { db } from "../firebase";
import {
  collection,
  query,
  where,
  getDocs,
  updateDoc,
  doc
} from "firebase/firestore";
import { createHodNotification, createStudentNotification } from "../services/notificationService";
import { getBranchFromClass } from "../constants/classOptions";

export default function TeacherLunchRequests() {
  const [requests, setRequests] = useState([]);
  const [teacherClass, setTeacherClass] = useState("");
  const [loading, setLoading] = useState(true);

  // 🔥 Load teacher class from localStorage
  useEffect(() => {
    const stored = localStorage.getItem("teacher");

    if (stored) {
      const teacher = JSON.parse(stored);
      setTeacherClass(teacher.classTeacher || "");
    }
  }, []);

  // 🔥 Fetch lunch pass requests
  useEffect(() => {
    if (!teacherClass) return;

    const fetchRequests = async () => {
      setLoading(true);

      const q = query(
        collection(db, "lunchPassRequests"),
        where("class", "==", teacherClass),
        where("status", "==", "pending")
      );

      const snapshot = await getDocs(q);

      const data = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data()
      }));

      setRequests(data);
      setLoading(false);
    };

    fetchRequests();
  }, [teacherClass]);

  // ✅ Approve / Reject
  const updateStatus = async (id, status) => {
    try {
      const payload =
        status === "approved"
          ? {
              status: "teacher_approved",
              teacherApproved: true,
              teacherApprovedAt: new Date(),
              hodApproved: false,
              hodStatus: "pending",
            }
          : {
              status: "rejected",
              teacherApproved: false,
              hodApproved: false,
              hodStatus: "not_required",
              rejectionReason: "Rejected by class teacher",
            };

      const requestToApprove = requests.find((item) => item.id === id);
      await updateDoc(doc(db, "lunchPassRequests", id), payload);

      if (status === "approved") {
        const branch = getBranchFromClass(requestToApprove?.class || teacherClass || "");
        await createHodNotification({
          requestType: "lunch pass",
          requestId: id,
          studentName: requestToApprove?.name,
          className: requestToApprove?.class,
          branchName: branch,
          requestCollection: "lunchPassRequests",
        });

        await createStudentNotification({
          requestType: "lunch pass",
          requestId: id,
          studentUid: requestToApprove?.uid,
          studentName: requestToApprove?.name,
          className: requestToApprove?.class,
          requestCollection: "lunchPassRequests",
          status: "teacher-approved",
          message: `Your lunch pass request has been approved by the class teacher. HOD approval is pending.`,
        });
      } else {
        await createStudentNotification({
          requestType: "lunch pass",
          requestId: id,
          studentUid: requestToApprove?.uid,
          studentName: requestToApprove?.name,
          className: requestToApprove?.class,
          requestCollection: "lunchPassRequests",
          status: "rejected",
          message: `Your lunch pass request was rejected by the class teacher.`,
        });
      }

      setRequests((prev) => prev.filter((r) => r.id !== id));
    } catch (error) {
      console.log(error);
      alert("❌ Failed to update");
    }
  };

  return (
    <div className="teacher-container">

      <h2 style={{ textAlign: "center", marginTop: "20px" }}>
        Lunch Pass Requests ({teacherClass || "Loading..."})
      </h2>

      {loading && <p style={{ textAlign: "center" }}>Loading...</p>}

      <div className="request-grid">

        {!loading && requests.length === 0 && (
          <p>No pending requests</p>
        )}

        {requests.map((req) => (
          <div className="request-card" key={req.id}>

            <h3>{req.name}</h3>

            <p><b>Class:</b> {req.class}</p>
            <p><b>Date:</b> {req.date}</p>

            <p><b>Student Phone:</b> {req.studentPhone}</p>
            <p><b>Parent Phone:</b> {req.parentPhone}</p>

            <p><b>PG Name:</b> {req.pgName}</p>
            <p><b>PG Location:</b> {req.pgLocation}</p>
            <p><b>PG Phone:</b> {req.pgPhone}</p>

            {/* Buttons */}
            <div style={{ marginTop: "10px" }}>
              <button
                onClick={() => updateStatus(req.id, "approved")}
                style={{ marginRight: "10px", background: "green" }}
              >
                Approve
              </button>

              <button
                onClick={() => updateStatus(req.id, "rejected")}
                style={{ background: "red" }}
              >
                Reject
              </button>
            </div>

          </div>
        ))}

      </div>
    </div>
  );
}