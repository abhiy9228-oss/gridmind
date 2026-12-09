import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { db } from "../firebase";
import { updateDoc, doc, getDoc, collection, query, where, getDocs, deleteDoc } from "firebase/firestore";
import { getPendingBranchEvents } from "../services/eventService";
import { getBranchFromClass } from "../constants/classOptions";
import { clearSession, logoutAllSessions } from "../utils/sessionManager";
import { createStudentNotification, fetchHodNotifications, markNotificationRead } from "../services/notificationService";
import GateScanLogPanel from "../components/GateScanLogPanel";
import "../styles/teacher.css";

export default function HodDashboard() {
  const navigate = useNavigate();
  const [hod, setHod] = useState(null);
  const [requests, setRequests] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showScanLog, setShowScanLog] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("hod");
    if (stored) {
      setHod(JSON.parse(stored));
    }
  }, []);

  useEffect(() => {
    if (!hod) return;

    const loadNotifications = async () => {
      const items = await fetchHodNotifications(hod.branches || []);
      setNotifications(items);
    };

    loadNotifications();
  }, [hod]);

  useEffect(() => {
    if (!hod) return;

    const loadRequests = async () => {
      try {
        const today = new Date().toISOString().split("T")[0];

        for (const collectionName of ["outpassRequests", "namazPassRequests"]) {
          const staleSnapshot = await getDocs(collection(db, collectionName));
          const staleDocs = staleSnapshot.docs.filter((docSnap) => {
            const data = docSnap.data() || {};
            const requestDate = String(data.date || "").trim();
            return requestDate && requestDate !== today;
          });

          await Promise.all(
            staleDocs.map((docSnap) => deleteDoc(doc(db, collectionName, docSnap.id)))
          );
        }

        const events = await getPendingBranchEvents(hod.branches || []);

        const pendingItems = events.flatMap((event) =>
          (event.pendingBranches || []).map((branch) => ({
            id: event.id,
            category: "event",
            title: event.name,
            branch,
            subEvents: event.subEvents || [],
            totalFee: (event.subEvents || []).reduce((sum, item) => sum + Number(item.entryFee || 0), 0),
            event,
          }))
        );

        const classLeaveSnapshot = await getDocs(collection(db, "classLeaveRequests"));
        const classLeaveItems = classLeaveSnapshot.docs
          .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
          .filter((item) => {
            const status = String(item.status || "").trim().toLowerCase();
            const teacherApproved = Boolean(item.teacherApproved) || String(item.teacherStatus || "").trim().toLowerCase() === "approved";
            const hodStatus = String(item.hodStatus || "").trim().toLowerCase();
            return teacherApproved && status === "pending" && hodStatus !== "approved" && hodStatus !== "rejected";
          })
          .filter((item) => {
            const className = String(item.class || "").trim();
            const branch = getBranchFromClass(className).toLowerCase();
            const allowedBranches = (hod.branches || []).map((item) => String(item || "").trim().toLowerCase());
            return allowedBranches.includes(branch);
          })
          .map((item) => ({
            id: item.id,
            category: "class_leave",
            requestCollection: "classLeaveRequests",
            requestType: "class_leave",
            title: "Class Leave Request",
            studentName: item.name || "Student",
            className: item.class || "",
            branch: getBranchFromClass(item.class || ""),
            date: item.date || "",
            reason: item.reason || "Class leave request",
            details: item,
          }));

        const passCollections = [
          { name: "outpassRequests", label: "Outpass", type: "outpass" },
          { name: "lunchPassRequests", label: "Lunch Pass", type: "lunch" },
          { name: "namazPassRequests", label: "Namaz Pass", type: "namaz" },
        ];

        const passItems = [];

        for (const passCollection of passCollections) {
          const passQuery = passCollection.name === "lunchPassRequests"
            ? collection(db, passCollection.name)
            : query(collection(db, passCollection.name), where("date", "==", today));

          const passSnapshot = await getDocs(passQuery);

          passSnapshot.forEach((passDoc) => {
            const data = passDoc.data() || {};
            const status = String(data.status || "").trim().toLowerCase();
            const hodStatus = String(data.hodStatus || "").trim().toLowerCase();
            const isTeacherApproved = ["teacher_approved", "approved"].includes(status);

            if (!isTeacherApproved) return;
            if (["approved", "rejected"].includes(hodStatus)) return;

            const className = String(data.class || "").trim();
            const branch = getBranchFromClass(className).toLowerCase();
            const allowedBranches = (hod.branches || []).map((item) => String(item || "").trim().toLowerCase());

            if (!allowedBranches.includes(branch)) return;

            passItems.push({
              id: passDoc.id,
              category: "pass",
              requestCollection: passCollection.name,
              requestType: passCollection.type,
              title: passCollection.label,
              studentName: data.name || "Student",
              className,
              branch,
              date: data.date || "",
              reason: data.reason || data.pgName || data.phone || "",
              details: data,
            });
          });
        }

        setRequests([...pendingItems, ...passItems, ...classLeaveItems]);
      } catch (error) {
        console.log(error);
      } finally {
        setLoading(false);
      }
    };

    loadRequests();
  }, [hod]);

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

  const onApprove = async (request) => {
    if (request.category === "pass") {
      const ref = doc(db, request.requestCollection, request.id);
      await updateDoc(ref, {
        status: "approved",
        hodApproved: true,
        hodStatus: "approved",
        approvedBy: hod?.name || "HOD",
        approvedAt: new Date(),
      });

      await createStudentNotification({
        requestType: request.requestType,
        requestId: request.id,
        studentUid: request.details?.uid,
        studentName: request.studentName,
        className: request.className,
        requestCollection: request.requestCollection,
        status: "hod-approved",
        message: `Your ${request.title || "request"} has been approved by the HOD.`,
      });

      setRequests((prev) => prev.filter((item) => !(item.id === request.id && item.category === request.category && item.requestCollection === request.requestCollection)));
      return;
    }

    if (request.category === "class_leave") {
      const ref = doc(db, "classLeaveRequests", request.id);
      await updateDoc(ref, {
        status: "approved",
        hodApproved: true,
        hodStatus: "approved",
        approvedBy: hod?.name || "HOD",
        approvedAt: new Date(),
      });

      await createStudentNotification({
        requestType: "class leave",
        requestId: request.id,
        studentUid: request.details?.uid,
        studentName: request.studentName,
        className: request.className,
        requestCollection: "classLeaveRequests",
        status: "hod-approved",
        message: `Your class leave request has been approved by the HOD.`,
      });

      setRequests((prev) => prev.filter((item) => !(item.id === request.id && item.category === request.category && item.requestCollection === request.requestCollection)));
      return;
    }

    const ref = doc(db, "events", request.id);
    const snap = await getDoc(ref);
    const eventData = snap.data() || {};
    const approvals = Array.isArray(eventData.branchApprovals)
      ? eventData.branchApprovals.map((item) => {
          const sameBranch = String(item.branch || "").trim().toLowerCase() === String(request.branch || "").trim().toLowerCase();
          if (!sameBranch) return item;
          return {
            ...item,
            status: "approved",
            approvedBy: hod?.name || "HOD",
            rejectionReason: "",
            approvedAt: new Date().toISOString(),
          };
        })
      : [];

    await updateDoc(ref, {
      branchApprovals: approvals,
      approvedBranches: Array.from(new Set(approvals.filter((item) => item.status === "approved").map((item) => item.branch))),
      updatedAt: new Date(),
    });

    setRequests((prev) => prev.filter((item) => !(item.id === request.id && item.category === request.category && item.branch === request.branch)));
  };

  const onReject = async (request) => {
    if (request.category === "pass") {
      const ref = doc(db, request.requestCollection, request.id);
      await updateDoc(ref, {
        status: "rejected",
        hodApproved: false,
        hodStatus: "rejected",
        rejectionReason: "Rejected by HOD",
        rejectedBy: hod?.name || "HOD",
        rejectedAt: new Date(),
      });

      await createStudentNotification({
        requestType: request.requestType,
        requestId: request.id,
        studentUid: request.details?.uid,
        studentName: request.studentName,
        className: request.className,
        requestCollection: request.requestCollection,
        status: "rejected",
        message: `Your ${request.title || "request"} was rejected by the HOD.`,
      });

      setRequests((prev) => prev.filter((item) => !(item.id === request.id && item.category === request.category && item.requestCollection === request.requestCollection)));
      return;
    }

    if (request.category === "class_leave") {
      const ref = doc(db, "classLeaveRequests", request.id);
      await updateDoc(ref, {
        status: "rejected",
        hodApproved: false,
        hodStatus: "rejected",
        rejectionReason: "Rejected by HOD",
        rejectedBy: hod?.name || "HOD",
        rejectedAt: new Date(),
      });

      await createStudentNotification({
        requestType: "class leave",
        requestId: request.id,
        studentUid: request.details?.uid,
        studentName: request.studentName,
        className: request.className,
        requestCollection: "classLeaveRequests",
        status: "rejected",
        message: `Your class leave request was rejected by the HOD.`,
      });

      setRequests((prev) => prev.filter((item) => !(item.id === request.id && item.category === request.category && item.requestCollection === request.requestCollection)));
      return;
    }

    const ref = doc(db, "events", request.id);
    const snap = await getDoc(ref);
    const eventData = snap.data() || {};
    const approvals = Array.isArray(eventData.branchApprovals)
      ? eventData.branchApprovals.map((item) => {
          const sameBranch = String(item.branch || "").trim().toLowerCase() === String(request.branch || "").trim().toLowerCase();
          if (!sameBranch) return item;
          return {
            ...item,
            status: "rejected",
            approvedBy: hod?.name || "HOD",
            rejectionReason: "Rejected by HOD",
            approvedAt: new Date().toISOString(),
          };
        })
      : [];

    await updateDoc(ref, {
      branchApprovals: approvals,
      approvedBranches: Array.from(new Set(approvals.filter((item) => item.status === "approved").map((item) => item.branch))),
      updatedAt: new Date(),
    });

    setRequests((prev) => prev.filter((item) => !(item.id === request.id && item.category === request.category && item.branch === request.branch)));
  };

  return (
    <div className="teacher-container">
      <nav className="teacher-navbar">
        <h2 className="teacher-logo">HOD Panel</h2>
        <div className="teacher-profile">
          <span>{hod?.name || "Head of Department"}</span>
          <button
            type="button"
            className="save-cr-btn"
            onClick={() => {
              logoutAllSessions();
              clearSession("hod");
              navigate("/hod-auth");
            }}
            style={{ marginLeft: 12 }}
          >
            Logout
          </button>
          <span className="profile-icon">🏛️</span>
        </div>
      </nav>

      <div className="teacher-shell">
        <div className="teacher-info-card">
          <h2>{hod?.name || "HOD"}</h2>
          <p>{hod?.designation || "Department Head"}</p>

          <div style={{ marginTop: 18, padding: 14, borderRadius: 14, background: "#f8fafc", border: "1px solid rgba(148,163,184,0.2)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 10 }}>
              <strong style={{ fontSize: 15, color: "#0f172a" }}>HOD Notifications</strong>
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
              <p style={{ margin: 0, color: "#64748b" }}>No new approvals waiting.</p>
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

          <button type="button" onClick={() => navigate("/teacher-auth")} style={{ marginTop: 16 }}>
            Back to teacher login
          </button>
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
          <GateScanLogPanel role="hod" hodBranches={hod?.branches || []} />
        )}

        <div className="requests-section">
          <h2>HOD Approval Queue</h2>

          {loading ? (
            <p>Loading pending approvals...</p>
          ) : requests.length === 0 ? (
            <div className="empty-box">No requests waiting for HOD approval.</div>
          ) : (
            <div className="request-grid">
              {requests.map((req) => (
                <div className="request-card" key={`${req.category || "type"}-${req.id}-${req.branch || req.className || "branch"}`}>
                  <h3>{req.title}</h3>

                  {req.category === "event" ? (
                    <>
                      <p><b>Branch:</b> {req.branch}</p>
                      <p><b>Total Amount:</b> ₹{req.totalFee || 0}</p>
                      <div style={{ marginTop: 10 }}>
                        {(req.subEvents || []).map((subEvent, index) => (
                          <div key={`${req.id}-${subEvent.title || index}`} style={{ padding: "8px 10px", background: "#f8fafc", borderRadius: 8, marginBottom: 8 }}>
                            <p style={{ margin: 0, fontWeight: 700 }}>{subEvent.title || `Event ${index + 1}`}</p>
                            <p style={{ margin: "4px 0 0" }}><b>Date:</b> {subEvent.date || "TBD"}</p>
                            <p style={{ margin: "4px 0 0" }}><b>Fee:</b> ₹{Number(subEvent.entryFee || 0)}</p>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : req.category === "class_leave" ? (
                    <>
                      <p><b>Student:</b> {req.studentName}</p>
                      <p><b>Class:</b> {req.className}</p>
                      <p><b>Roll No:</b> {req.details?.rollNo || "N/A"}</p>
                      <p><b>Event:</b> {req.details?.eventName || "College Event"}</p>
                      <p><b>Leave Date:</b> {req.date || "N/A"}</p>
                      <p><b>Reason:</b> {req.reason || "Request pending review"}</p>
                    </>
                  ) : (
                    <>
                      <p><b>Student:</b> {req.studentName}</p>
                      <p><b>Class:</b> {req.className}</p>
                      <p><b>Branch:</b> {req.branch}</p>
                      <p><b>Date:</b> {req.date || "N/A"}</p>
                      <p><b>Details:</b> {req.reason || "Request pending review"}</p>
                    </>
                  )}

                  <div style={{ display: "flex", gap: 10, marginTop: 12, flexWrap: "wrap" }}>
                    <button type="button" onClick={() => onApprove(req)} style={{ background: "green" }}>
                      {req.category === "event" ? `Approve for ${req.branch}` : `Approve ${req.title}`}
                    </button>
                    <button type="button" onClick={() => onReject(req)} style={{ background: "red" }}>
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
