import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { db } from "../firebase";
import { collection, query, where, getDocs, updateDoc, doc } from "firebase/firestore";
import { createHodNotification, createStudentNotification } from "../services/notificationService";
import { getBranchFromClass } from "../constants/classOptions";
import "../styles/teacher.css";

export default function TeacherClassLeaveRequests() {
  const navigate = useNavigate();
  const [requests, setRequests] = useState([]);
  const [teacherClass, setTeacherClass] = useState("");
  const [loading, setLoading] = useState(true);
  const [timeSelections, setTimeSelections] = useState({});

  useEffect(() => {
    const stored = localStorage.getItem("teacher");
    if (stored) {
      const teacher = JSON.parse(stored);
      setTeacherClass(teacher.classTeacher || "");
    }
  }, []);

  useEffect(() => {
    if (!teacherClass) return;

    const fetchRequests = async () => {
      setLoading(true);
      try {
        const q = query(collection(db, "classLeaveRequests"), where("class", "==", teacherClass), where("status", "==", "pending"));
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
  }, [teacherClass]);

  const handleTimeChange = (requestId, field, value) => {
    setTimeSelections((prev) => ({
      ...prev,
      [requestId]: {
        ...(prev[requestId] || {}),
        [field]: value,
      },
    }));
  };

  const updateTeacherStatus = async (id, decision) => {
    const target = requests.find((req) => req.id === id);
    if (!target) return;

    const selection = timeSelections[id] || {};
    const fromTime = selection.fromTime || target.permissionFrom || "09:00";
    const toTime = selection.toTime || target.permissionTo || "10:00";

    if (decision === "approved" && (!fromTime || !toTime)) {
      alert("Please select the time permission from and to values before approving.");
      return;
    }

    await updateDoc(doc(db, "classLeaveRequests", id), {
      teacherApproved: decision === "approved",
      teacherStatus: decision,
      status: decision === "approved" ? "pending" : "rejected",
      teacherApprovedAt: new Date(),
      hodStatus: decision === "approved" ? "pending" : "not_required",
      permissionFrom: decision === "approved" ? fromTime : "",
      permissionTo: decision === "approved" ? toTime : "",
      timePermission: decision === "approved" ? `${fromTime} - ${toTime}` : "",
    });

    await createStudentNotification({
      requestType: "class leave",
      requestId: id,
      studentUid: target?.uid,
      studentName: target?.name,
      className: target?.class,
      requestCollection: "classLeaveRequests",
      status: decision === "approved" ? "teacher-approved" : "rejected",
      message: decision === "approved"
        ? `Your class leave request has been approved by the class teacher. HOD approval is pending.`
        : `Your class leave request was rejected by the class teacher.`,
    });

    if (decision === "approved") {
      const branch = getBranchFromClass(target?.class || teacherClass || "");
      await createHodNotification({
        requestType: "class_leave",
        requestId: id,
        studentName: target?.name,
        className: target?.class,
        branchName: branch,
        requestCollection: "classLeaveRequests",
      });
    }

    setRequests((prev) => prev.filter((req) => req.id !== id));
  };

  return (
    <div className="teacher-container">
      <nav className="teacher-navbar">
        <h2 className="teacher-logo">Class Leave Requests</h2>
        <button className="back-btn" onClick={() => navigate("/teacher-page")}>← Back</button>
      </nav>

      <div className="requests-section" style={{ maxWidth: 1200 }}>
        <h2>{teacherClass || "Loading..."}</h2>

        {loading ? (
          <p>Loading requests...</p>
        ) : requests.length === 0 ? (
          <div className="empty-box">No pending class leave requests.</div>
        ) : (
          <div className="request-grid">
            {requests.map((req) => (
              <div className="request-card" key={req.id}>
                <h3>{req.name}</h3>
                <p><b>Roll No:</b> {req.rollNo}</p>
                <p><b>Class:</b> {req.class}</p>
                <p><b>Date:</b> {req.date}</p>
                <p><b>Event:</b> {req.eventName || "College Event"}</p>
                <p><b>Reason:</b> {req.reason}</p>

                <div style={{ marginTop: 12, display: "grid", gap: 8 }}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <label style={{ fontWeight: 700, color: "#334155" }}><span role="img" aria-label="clock">⏰</span> From</label>
                    <input
                      type="time"
                      value={timeSelections[req.id]?.fromTime || req.permissionFrom || "09:00"}
                      onChange={(e) => handleTimeChange(req.id, "fromTime", e.target.value)}
                      style={{ padding: "8px 10px", borderRadius: 10, border: "1px solid #cbd5e1", minWidth: 110 }}
                    />
                  </div>

                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <label style={{ fontWeight: 700, color: "#334155" }}><span role="img" aria-label="clock">⏰</span> To</label>
                    <input
                      type="time"
                      value={timeSelections[req.id]?.toTime || req.permissionTo || "10:00"}
                      onChange={(e) => handleTimeChange(req.id, "toTime", e.target.value)}
                      style={{ padding: "8px 10px", borderRadius: 10, border: "1px solid #cbd5e1", minWidth: 110 }}
                    />
                  </div>
                </div>

                <div style={{ display: "flex", gap: 10, marginTop: 12, flexWrap: "wrap" }}>
                  <button type="button" style={{ background: "green" }} onClick={() => updateTeacherStatus(req.id, "approved")}>Approve</button>
                  <button type="button" style={{ background: "red" }} onClick={() => updateTeacherStatus(req.id, "rejected")}>Reject</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
