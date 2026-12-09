import React, { useEffect, useState } from "react";
import "../styles/teacher.css";

import { auth, db } from "../firebase";
import {
  collection,
  query,
  where,
  getDocs,
  updateDoc,
  deleteDoc,
  doc
} from "firebase/firestore";
import { createHodNotification, createStudentNotification } from "../services/notificationService";
import { getBranchFromClass } from "../constants/classOptions";

export default function TeacherRequests() {
  const [requests, setRequests] = useState([]);
  const [teacherClass, setTeacherClass] = useState("");
  const [loading, setLoading] = useState(true);

  // 🔥 STEP 1: Load teacher from localStorage (FAST)
  useEffect(() => {
    const stored = localStorage.getItem("teacher");

    if (stored) {
      const teacher = JSON.parse(stored);
      setTeacherClass(teacher.classTeacher || "");
    }
  }, []);

  // 🔥 STEP 2: Fallback to Firebase (if needed)
  useEffect(() => {
    if (teacherClass) return; // already loaded

    const fetchTeacher = async () => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;

      const q = query(
        collection(db, "teachers"),
        where("uid", "==", uid)
      );

      const snapshot = await getDocs(q);

      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        setTeacherClass(data.classTeacher);

        // ✅ store for future (no reads)
        localStorage.setItem("teacher", JSON.stringify(data));
      });
    };

    fetchTeacher();
  }, [teacherClass]);

  // 🔥 STEP 3: Fetch today's outpass requests only
  useEffect(() => {
    if (!teacherClass) return;

    const fetchRequests = async () => {
      setLoading(true);
      const today = new Date().toISOString().split("T")[0];

      try {
        const allRequests = await getDocs(collection(db, "outpassRequests"));
        const staleRequests = allRequests.docs.filter((docSnap) => {
          const data = docSnap.data() || {};
          const requestDate = String(data.date || "").trim();
          return requestDate && requestDate !== today;
        });

        await Promise.all(
          staleRequests.map((docSnap) => deleteDoc(doc(db, "outpassRequests", docSnap.id)))
        );
      } catch (error) {
        console.log("Cleanup failed for stale outpasses:", error);
      }

      const q = query(
        collection(db, "outpassRequests"),
        where("class", "==", teacherClass),
        where("status", "==", "pending"),
        where("date", "==", today)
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
      await updateDoc(doc(db, "outpassRequests", id), payload);

      if (status === "approved") {
        const branch = getBranchFromClass(requestToApprove?.class || teacherClass || "");
        await createHodNotification({
          requestType: "outpass",
          requestId: id,
          studentName: requestToApprove?.name,
          className: requestToApprove?.class,
          branchName: branch,
          requestCollection: "outpassRequests",
        });

        await createStudentNotification({
          requestType: "outpass",
          requestId: id,
          studentUid: requestToApprove?.uid,
          studentName: requestToApprove?.name,
          className: requestToApprove?.class,
          requestCollection: "outpassRequests",
          status: "teacher-approved",
          message: `Your outpass request has been approved by the class teacher. HOD approval is pending.`,
        });
      } else {
        await createStudentNotification({
          requestType: "outpass",
          requestId: id,
          studentUid: requestToApprove?.uid,
          studentName: requestToApprove?.name,
          className: requestToApprove?.class,
          requestCollection: "outpassRequests",
          status: "rejected",
          message: `Your outpass request was rejected by the class teacher.`,
        });
      }

      setRequests((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      console.log(err);
      alert("❌ Failed to update");
    }
  };

  return (
    <div className="teacher-container">

      <h2 style={{ textAlign: "center", marginTop: "20px" }}>
        Outpass Requests ({teacherClass || "Loading..."})
      </h2>

      {/* Loading */}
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
            <p><b>Reason:</b> {req.reason}</p>
            <p><b>Phone:</b> {req.phone}</p>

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