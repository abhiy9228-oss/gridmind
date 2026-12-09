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
  doc,
} from "firebase/firestore";
import { createHodNotification, createStudentNotification } from "../services/notificationService";
import { getBranchFromClass } from "../constants/classOptions";

export default function NamazTeacherRequests() {
  const [requests, setRequests] = useState([]);
  const [teacherClass, setTeacherClass] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem("teacher");
    if (stored) {
      const teacher = JSON.parse(stored);
      setTeacherClass(teacher.classTeacher || "");
    }
  }, []);

  useEffect(() => {
    if (teacherClass) return;

    const fetchTeacher = async () => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;

      const q = query(collection(db, "teachers"), where("uid", "==", uid));
      const snapshot = await getDocs(q);

      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        setTeacherClass(data.classTeacher || "");
        localStorage.setItem("teacher", JSON.stringify(data));
      });
    };

    fetchTeacher();
  }, [teacherClass]);

  useEffect(() => {
    if (!teacherClass) return;

    const fetchRequests = async () => {
      setLoading(true);
      const today = new Date().toISOString().split("T")[0];

      try {
        const allRequests = await getDocs(collection(db, "namazPassRequests"));
        const staleRequests = allRequests.docs.filter((docSnap) => {
          const data = docSnap.data() || {};
          const requestDate = String(data.date || "").trim();
          return requestDate && requestDate !== today;
        });

        await Promise.all(
          staleRequests.map((docSnap) => deleteDoc(doc(db, "namazPassRequests", docSnap.id)))
        );
      } catch (error) {
        console.log("Cleanup failed for stale namaz passes:", error);
      }

      const q = query(
        collection(db, "namazPassRequests"),
        where("class", "==", teacherClass),
        where("status", "==", "pending"),
        where("date", "==", today)
      );

      const snapshot = await getDocs(q);
      const data = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...docSnap.data(),
      }));

      setRequests(data);
      setLoading(false);
    };

    fetchRequests();
  }, [teacherClass]);

  const updateStatus = async (id, status) => {
    try {
      const requestToApprove = requests.find((item) => item.id === id);
      const normalizedStatus = status === "approved" ? "teacher_approved" : status;

      await updateDoc(doc(db, "namazPassRequests", id), {
        status: normalizedStatus,
        teacherApproved: status === "approved",
        hodApproved: false,
        hodStatus: status === "approved" ? "pending" : "not_required",
      });

      if (status === "approved") {
        const branch = getBranchFromClass(requestToApprove?.class || teacherClass || "");
        await createHodNotification({
          requestType: "namaz pass",
          requestId: id,
          studentName: requestToApprove?.name,
          className: requestToApprove?.class,
          branchName: branch,
          requestCollection: "namazPassRequests",
        });

        await createStudentNotification({
          requestType: "namaz pass",
          requestId: id,
          studentUid: requestToApprove?.uid,
          studentName: requestToApprove?.name,
          className: requestToApprove?.class,
          requestCollection: "namazPassRequests",
          status: "teacher-approved",
          message: `Your namaz pass request has been approved by the class teacher. HOD approval is pending.`,
        });
      } else {
        await createStudentNotification({
          requestType: "namaz pass",
          requestId: id,
          studentUid: requestToApprove?.uid,
          studentName: requestToApprove?.name,
          className: requestToApprove?.class,
          requestCollection: "namazPassRequests",
          status: "rejected",
          message: `Your namaz pass request was rejected by the class teacher.`,
        });
      }

      setRequests((prev) => prev.filter((req) => req.id !== id));
    } catch (err) {
      console.log(err);
      alert("❌ Failed to update");
    }
  };

  return (
    <div className="teacher-container">
      <h2 style={{ textAlign: "center", marginTop: "20px" }}>
        Namaz Pass Requests ({teacherClass || "Loading..."})
      </h2>

      {loading && <p style={{ textAlign: "center" }}>Loading...</p>}

      <div className="request-grid">
        {!loading && requests.length === 0 && (
          <p>No pending Friday Namaz requests</p>
        )}

        {requests.map((req) => (
          <div className="request-card" key={req.id}>
            <h3>{req.name}</h3>
            <p><b>Class:</b> {req.class}</p>
            <p><b>Date:</b> {req.date}</p>
            <p><b>Phone:</b> {req.phone}</p>
            <p>
              <b>Status:</b>{" "}
              <span style={{
                color: "#b45309",
                fontWeight: 700,
                background: "#fef3c7",
                padding: "4px 8px",
                borderRadius: "999px",
                display: "inline-block"
              }}>
                {req.status || "pending"}
              </span>
            </p>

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
