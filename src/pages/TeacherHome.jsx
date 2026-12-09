import React, { useEffect, useState } from "react";
import "../styles/teacher.css";
import { useNavigate } from "react-router-dom";
import { markAbsentees } from "../utils/markAbsentees";
import { BRANCH_OPTIONS, getClassOptionsForBranch } from "../constants/classOptions";
import { clearSession, logoutAllSessions } from "../utils/sessionManager";
import { fetchTeacherNotifications, markNotificationRead } from "../services/notificationService";
import GateScanLogPanel from "../components/GateScanLogPanel";

// Firebase
import { auth, db } from "../firebase";
import {
  collection,
  query,
  where,
  getDocs,
  updateDoc,
  doc,
} from "firebase/firestore";

export default function TeacherHome() {
  const [teacher, setTeacher] = useState(null);
  const [docId, setDocId] = useState("");
  const [isClassTeacher, setIsClassTeacher] = useState(false);
  const [selectedBranch, setSelectedBranch] = useState("");
  const [selectedClass, setSelectedClass] = useState("");
  const [notifications, setNotifications] = useState([]);
  const [showScanLog, setShowScanLog] = useState(false);

  const navigate = useNavigate();
  const teacherClass = selectedClass || teacher?.classTeacher;
  const classOptions = getClassOptionsForBranch(selectedBranch || teacher?.branch || teacher?.department || "");

  useEffect(() => {
    const stored = localStorage.getItem("teacher");

    if (stored) {
      const data = JSON.parse(stored);
      setTeacher(data);

      if (data.classTeacher) {
        setIsClassTeacher(true);
        setSelectedClass(data.classTeacher);
        const branchFromClass = data.branch || data.department || data.classTeacher.split("-")[0];
        setSelectedBranch(branchFromClass);
      }
    }
  }, []);

  useEffect(() => {
    const fetchTeacher = async () => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;

      const q = query(
        collection(db, "teachers"),
        where("uid", "==", uid)
      );

      const snapshot = await getDocs(q);
      const docSnap = snapshot.docs[0];

      if (docSnap) {
        const data = docSnap.data();

        setTeacher(data);
        setDocId(docSnap.id);

        localStorage.setItem("teacher", JSON.stringify(data));

        if (data.classTeacher) {
          setIsClassTeacher(true);
          setSelectedClass(data.classTeacher);
          const branchFromClass = data.branch || data.department || data.classTeacher.split("-")[0];
          setSelectedBranch(branchFromClass);
        }
      }
    };

    fetchTeacher();
  }, []);

  useEffect(() => {
    const loadNotifications = async () => {
      if (!teacherClass) return;

      const items = await fetchTeacherNotifications(teacherClass);
      setNotifications(items);
    };

    loadNotifications();
  }, [teacherClass]);

  const handleUpdate = async () => {
    if (!docId) return;

    try {
      const updatedClass = isClassTeacher ? selectedClass : "";
      const updatedBranch = isClassTeacher ? selectedBranch : "";

      await updateDoc(doc(db, "teachers", docId), {
        classTeacher: updatedClass,
        branch: updatedBranch,
        department: updatedBranch,
        class: updatedClass,
      });

      const updatedTeacher = {
        ...teacher,
        classTeacher: updatedClass,
        branch: updatedBranch,
        department: updatedBranch,
        class: updatedClass,
      };

      localStorage.setItem("teacher", JSON.stringify(updatedTeacher));
      setTeacher(updatedTeacher);

      alert("✅ Updated successfully");
    } catch (error) {
      console.log(error);
      alert("❌ Error updating");
    }
  };

  const handleNotificationRead = async (notificationId) => {
    if (!notificationId) return;

    await markNotificationRead(notificationId);
    setNotifications((prev) => prev.filter((item) => item.id !== notificationId));
  };

  const handleEnableNotifications = async () => {
    if (!("Notification" in window)) {
      alert("❌ This browser does not support notifications.");
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      if (permission === "granted") {
        alert("✅ Notifications enabled. You will receive approval alerts on this device.");
      } else {
        alert("⚠️ Notifications were not enabled. To receive alerts, allow notifications in the browser settings.");
      }
    } catch (error) {
      console.error("Notification permission failed:", error);
      alert("❌ Notification permission could not be enabled.");
    }
  };

  return (
    <div className="teacher-container">
      <nav className="teacher-navbar">
        <h2 className="teacher-logo">SMS - Teacher</h2>

        <div className="teacher-profile">
          <span>{teacher?.name}</span>
          <button
            type="button"
            className="save-cr-btn"
            onClick={() => {
              logoutAllSessions();
              clearSession("teacher");
              navigate("/teacher-auth");
            }}
            style={{ marginLeft: 12 }}
          >
            Logout
          </button>
          <span className="profile-icon">👤</span>
        </div>
      </nav>

      <div className="teacher-shell">
        <div className="teacher-info-card">
          <h2>{teacher?.name}</h2>
          <p>{teacher?.designation}</p>

          <div style={{ marginTop: 18, padding: 14, borderRadius: 14, background: "#f8fafc", border: "1px solid rgba(148,163,184,0.2)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 10 }}>
              <strong style={{ fontSize: 15, color: "#0f172a" }}>Notifications</strong>
              <button
                type="button"
                onClick={handleEnableNotifications}
                style={{ marginTop: 0, padding: "0.55rem 0.8rem", fontSize: 12, background: "#2563eb" }}
              >
                {Notification.permission === "granted" ? "Enabled" : "Enable Notifications"}
              </button>
            </div>

            <div style={{ marginBottom: 10 }}>
              <span style={{ fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", color: "#3b82f6", fontWeight: 800 }}>
                {notifications.length} new
              </span>
            </div>

            {notifications.length === 0 ? (
              <p style={{ margin: 0, color: "#64748b" }}>No new notifications.</p>
            ) : (
              <div style={{ display: "grid", gap: 8 }}>
                {notifications.slice(0, 5).map((item) => (
                  <div key={item.id} style={{ padding: 10, borderRadius: 10, background: "#fff", border: "1px solid rgba(59,130,246,0.15)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
                      <strong style={{ fontSize: 13, color: "#0f172a" }}>{item.studentName || "Student"}</strong>
                      <button
                        type="button"
                        onClick={() => handleNotificationRead(item.id)}
                        style={{ border: "none", background: "transparent", color: "#2563eb", fontWeight: 700, cursor: "pointer" }}
                      >
                        Mark read
                      </button>
                    </div>
                    <p style={{ margin: "6px 0 0", color: "#475569", fontSize: 12 }}>{item.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="teacher-info-row">
            <label>
              <input
                type="checkbox"
                checked={isClassTeacher}
                onChange={(e) => setIsClassTeacher(e.target.checked)}
              />
              Are you Class Teacher?
            </label>

            <button onClick={handleUpdate}>Save</button>
          </div>

          {isClassTeacher && (
            <>
              <select
                value={selectedBranch}
                onChange={(e) => {
                  setSelectedBranch(e.target.value);
                  setSelectedClass("");
                }}
              >
                <option value="">Select Branch</option>
                {BRANCH_OPTIONS.map((branch) => (
                  <option key={branch} value={branch}>{branch}</option>
                ))}
              </select>

              {selectedBranch && (
                <select
                  value={selectedClass}
                  onChange={(e) => setSelectedClass(e.target.value)}
                >
                  <option value="">Select Class</option>
                  {classOptions.map((className) => (
                    <option key={className} value={className}>{className}</option>
                  ))}
                </select>
              )}
            </>
          )}
        </div>

        <div style={{ maxWidth: 900, margin: "0 auto 1.5rem", display: "flex", justifyContent: "flex-end" }}>
          <button
            type="button"
            className="save-cr-btn"
            onClick={() => setShowScanLog((prev) => !prev)}
          >
            {showScanLog ? "Hide Scanned Log" : "View Scanned Log"}
          </button>
        </div>

        {showScanLog && (
          <GateScanLogPanel role="teacher" teacherClass={teacherClass || teacher?.classTeacher || ""} />
        )}

        <div className="requests-section">
          <h2>Teacher Dashboard</h2>

          <div className="request-grid">
            <div className="request-card">
              <h3>📄 Outpass Requests</h3>
              <p>Approve student outpass requests</p>
              <button onClick={() => navigate("/outpass-teacher-request")}>
                View Requests
              </button>
            </div>

            <div className="request-card">
              <h3>🍱 Lunch Pass</h3>
              <p>Approve and generate QR passes</p>
              <button onClick={() => navigate("/lunchpass-teacher-request")}>
                View Requests
              </button>
            </div>

            <div className="request-card">
              <h3>🕌 Namaz Pass</h3>
              <p>Review Friday prayer requests routed to the class teacher</p>
              <button onClick={() => navigate("/namazpass-teacher-request")}>
                View Requests
              </button>
            </div>

            <div className="request-card">
              <h3>🕒 Request Pass</h3>
              <p>Approve or reject class leave requests with timing permission</p>
              <button onClick={() => navigate("/teacher-class-leave-request")}>
                View Requests
              </button>
            </div>

            <div className="request-card">
              <h3>🧑‍🏫 CR Map</h3>
              <p>Assign class reps for the selected class</p>
              <button onClick={() => navigate("/teacher-cr-map")}>
                Open CR Map
              </button>
            </div>

            <div className="request-card">
              <h3>📉 Absentees</h3>
              <p>View absent students</p>
              <button onClick={() => navigate("/absent-student-details")}>
                View Absentees
              </button>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}