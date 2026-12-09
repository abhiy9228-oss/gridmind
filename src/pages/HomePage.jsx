import React, { useEffect, useState } from "react";
import "../styles/homepage.css";
import { useNavigate } from "react-router-dom";
import {
  confirmPayment,
  deleteRegistration,
  getAssignedCRsForClass,
  getBranchApprovedEvents,
  getClassCRBoard,
  hasEventDatePassed,
  getStudentBranch,
} from "../services/eventService";
import { clearSession, getValidSession, logoutAllSessions } from "../utils/sessionManager";
import { collection, getDocs, query, where, doc, setDoc } from "firebase/firestore";
import { db } from "../firebase";
import { fetchStudentNotifications, markStudentNotificationRead } from "../services/notificationService";

export default function HomePage() {
  const history = useNavigate();
  const [events, setEvents] = useState([]);
  const [isCr, setIsCr] = useState(false);
  const [crBoard, setCrBoard] = useState([]);
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [crBoardLoading, setCrBoardLoading] = useState(false);
  const [selectedCrEventId, setSelectedCrEventId] = useState("");
  const [showCrDetails, setShowCrDetails] = useState(false);
  const [studentNotifications, setStudentNotifications] = useState([]);

  const student = getValidSession("student");

  useEffect(() => {
    if (!student?.uid) return;

    const loadStudentNotifications = async () => {
      const items = await fetchStudentNotifications(student.uid);
      setStudentNotifications(items);
    };

    loadStudentNotifications();

    const handleCampusNotification = (event) => {
      const payload = event?.detail || {};
      if (payload.role !== "student") return;
      setStudentNotifications((prev) => [{
        id: payload.requestId || `live-${Date.now()}`,
        message: payload.body || "Campus update",
        createdAt: new Date(),
      }, ...prev].slice(0, 5));
    };

    window.addEventListener("campus-notification", handleCampusNotification);
    return () => {
      window.removeEventListener("campus-notification", handleCampusNotification);
    };
  }, [student?.uid]);

  useEffect(() => {
    const loadEvents = async () => {
      try {
        const branch = getStudentBranch(student || {});
        const data = await getBranchApprovedEvents(branch);
        const upcomingEvents = data.filter((event) => {
          const subEvents = Array.isArray(event.subEvents) ? event.subEvents : [];
          const eventDates = subEvents.length
            ? subEvents.map((subEvent) => subEvent.date)
            : [event.eventDate];

          return eventDates.some((date) => !hasEventDatePassed(date));
        });
        setEvents(upcomingEvents.slice(0, 4));
      } catch (error) {
        console.error("Failed to load events:", error);
      }
    };

    const loadCrStatus = async () => {
      if (!student?.class || !student?.uid) {
        setIsCr(false);
        setSelectedCrEventId("");
        setShowCrDetails(false);
        setCrBoard([]);
        setLeaveRequests([]);
        return;
      }

      try {
        const assigned = await getAssignedCRsForClass(student.class);
        const crUids = assigned[0]?.assignedCrUids || [];
        const isStudentCr = crUids.includes(student.uid);
        setIsCr(isStudentCr);

        if (isStudentCr) {
          setCrBoardLoading(true);
          const board = await getClassCRBoard(student.class, getStudentBranch(student || {}));
          setCrBoard(board);

          const leaveQuery = query(
            collection(db, "classLeaveRequests"),
            where("class", "==", student.class),
            where("status", "==", "approved"),
            where("hodStatus", "==", "approved")
          );
          const leaveSnapshot = await getDocs(leaveQuery);
          const leaveList = leaveSnapshot.docs
            .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
            .filter((item) => !item.attendanceMarked)
            .sort((a, b) => (a.name || "").localeCompare(b.name || ""));
          setLeaveRequests(leaveList);

          setSelectedCrEventId("");
          setShowCrDetails(false);
          setCrBoardLoading(false);
        } else {
          setCrBoard([]);
          setLeaveRequests([]);
          setSelectedCrEventId("");
          setShowCrDetails(false);
        }
      } catch (error) {
        setIsCr(false);
        setCrBoard([]);
        setLeaveRequests([]);
        setSelectedCrEventId("");
        setShowCrDetails(false);
      }
    };

    loadEvents();
    loadCrStatus();
  }, [student?.class, student?.uid]);

  const handleEnableStudentNotifications = async () => {
    if (!("Notification" in window)) {
      alert("❌ This browser does not support notifications.");
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      if (permission === "granted") {
        alert("✅ Student notifications enabled.");
      } else {
        alert("⚠️ Notifications were not enabled. Please allow them in browser settings.");
      }
    } catch (error) {
      console.error("Student notification permission failed:", error);
      alert("❌ Notification permission could not be enabled.");
    }
  };

  const handleNotificationRead = async (notificationId) => {
    if (!notificationId) return;
    await markStudentNotificationRead(notificationId);
    setStudentNotifications((prev) => prev.filter((item) => item.id !== notificationId));
  };

  const handleMarkCollected = async (registrationId) => {
    if (!student?.uid) return;

    const resolvedId = registrationId || null;
    if (!resolvedId) {
      alert("This student registration is missing a valid registration id.");
      return;
    }

    try {
      await confirmPayment({
        registrationId: resolvedId,
        crUid: student.uid,
        paymentMethod: "Cash",
        transactionReference: `CR-${Date.now()}`,
        remarks: `Amount collected by CR ${student.name || "CR"}`,
      });

      const refreshedBoard = await getClassCRBoard(student.class, getStudentBranch(student || {}));
      setCrBoard(refreshedBoard);
      if (selectedCrEventId) {
        const refreshedSelected = refreshedBoard.find((item) => item.eventId === selectedCrEventId);
        if (!refreshedSelected && showCrDetails) {
          setShowCrDetails(false);
          setSelectedCrEventId("");
        }
      }
    } catch (error) {
      console.error("Failed to mark amount collected:", error);
      alert(error.message || "Failed to mark amount collected");
    }
  };

  const handleWithdrawRegistration = async (registrationId) => {
    if (!student?.uid) return;

    const resolvedId = registrationId || null;
    if (!resolvedId) {
      alert("This student registration is missing a valid registration id.");
      return;
    }

    try {
      await deleteRegistration(resolvedId);
      const refreshedBoard = await getClassCRBoard(student.class, getStudentBranch(student || {}));
      setCrBoard(refreshedBoard);
      if (selectedCrEventId) {
        const refreshedSelected = refreshedBoard.find((item) => item.eventId === selectedCrEventId);
        if (!refreshedSelected && showCrDetails) {
          setShowCrDetails(false);
          setSelectedCrEventId("");
        }
      }
    } catch (error) {
      console.error("Failed to withdraw registration:", error);
      alert(error.message || "Failed to withdraw registration");
    }
  };

  const handleMarkLeaveAttendance = async (leaveRequest) => {
    if (!student?.class || !leaveRequest?.id) return;

    try {
      const ref = doc(db, "classLeaveRequests", leaveRequest.id);
      const attendanceRef = doc(db, "attendance", `${leaveRequest.id}_${new Date().toISOString().split("T")[0]}`);

      await setDoc(ref, {
        attendanceMarked: true,
        attendanceMarkedBy: student.uid,
        attendanceMarkedAt: new Date(),
        attendanceStatus: "present",
      }, { merge: true });

      await setDoc(attendanceRef, {
        uid: leaveRequest.studentUid || leaveRequest.uid,
        name: leaveRequest.name,
        rollNo: leaveRequest.rollNo,
        class: leaveRequest.class,
        date: new Date().toISOString().split("T")[0],
        status: "present",
        type: "class_leave",
        sourceRequestId: leaveRequest.id,
        reason: leaveRequest.reason,
        createdAt: new Date(),
      }, { merge: true });

      setLeaveRequests((prev) => prev.filter((item) => item.id !== leaveRequest.id));
      alert("✅ Attendance marked for class leave request.");
    } catch (error) {
      console.error("Failed to mark leave attendance:", error);
      alert("❌ Failed to mark attendance.");
    }
  };

  return (
    <div className="homepage">
      <nav className="navbar">
        <h2 className="logo">SMS</h2>

        <div className="nav-right">
          {student ? (
            <>
              <span className="user-name">Hi, {student.name}</span>
              {isCr && <span className="cr-chip">CR</span>}
              <button
                className="btn-outline small-btn"
                onClick={handleEnableStudentNotifications}
                style={{ marginLeft: 8 }}
              >
                {typeof Notification !== "undefined" && Notification.permission === "granted" ? "Alerts On" : "Enable Alerts"}
              </button>
              <button
                className="btn-outline small-btn"
                onClick={() => {
                  logoutAllSessions();
                  clearSession("student");
                  history("/");
                }}
                style={{ marginLeft: 8 }}
              >
                Logout
              </button>
              <span className="profile-icon">👤</span>
            </>
          ) : (
            <div className="nav-links">
              <button className="btn-outline" onClick={() => history("/")}>Login</button>
              <button className="btn-primary" onClick={() => history("/")}>Sign In</button>
            </div>
          )}
        </div>
      </nav>

      <section className="hero">
        <div className="hero-badge">Smart campus portal</div>

        {studentNotifications.length > 0 && (
          <div className="hero-panel" style={{ marginBottom: 18 }}>
            <div className="section-heading" style={{ marginBottom: 10 }}>
              <h2 style={{ fontSize: "1.1rem" }}>Student alerts</h2>
            </div>
            <div style={{ display: "grid", gap: 8 }}>
              {studentNotifications.slice(0, 4).map((item) => (
                <div key={item.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, background: "#f8fafc", borderRadius: 12, padding: 10 }}>
                  <div>
                    <strong style={{ display: "block", fontSize: 13 }}>{item.message || "Campus update"}</strong>
                    <small style={{ color: "#64748b" }}>{item.createdAt && typeof item.createdAt?.toDate === "function" ? item.createdAt.toDate().toLocaleString() : new Date(item.createdAt || Date.now()).toLocaleString()}</small>
                  </div>
                  <button className="btn-outline small-btn" onClick={() => handleNotificationRead(item.id)}>Clear</button>
                </div>
              ))}
            </div>
          </div>
        )}
        <h1>Student Management, Reimagined.</h1>
        <p>
          Manage outpasses, lunch access, events, and approval flows in one smooth campus dashboard.
        </p>

        <div className="hero-actions">
          <button className="btn-primary large-btn" onClick={() => history("/outpass-information")}>
            Explore Features
          </button>
          <button className="btn-outline large-btn" onClick={() => history("/")}>Student Login</button>
        </div>

        <div className="hero-panel">
          <div className="hero-grid">
            <div className="metric-card">
              <span>Active modules</span>
              <strong>6+</strong>
            </div>
            <div className="metric-card">
              <span>Requests today</span>
              <strong>120</strong>
            </div>
            <div className="metric-card">
              <span>Approval speed</span>
              <strong>2 min</strong>
            </div>
          </div>
        </div>
      </section>

      <section className="features">
        <div className="section-heading">
          <h2>Core features</h2>
          <p>Everything students and teachers need in one place.</p>
        </div>

        <div className="feature-grid">
          <div className="card" onClick={() => history("/outpass-information")}>
            <div className="card-icon">📄</div>
            <h3>Outpass System</h3>
            <p>Apply, review, and approve student gate passes with a clean digital flow.</p>
          </div>

          <div className="request-pass-card" onClick={() => history("/class-leave-form")}>
            <div className="card-icon">🚶</div>
            <h3>Request Pass</h3>
            <p>Apply for leave from class to attend college events, fests, and activities.</p>
          </div>

          <div className="card" onClick={() => history("/namazpass-page")}>
            <div className="card-icon">🕌</div>
            <h3>Namaz Pass</h3>
            <p>Friday-only prayer pass request sent directly to the class teacher for approval.</p>
          </div>

          <div className="card" onClick={() => history("/lunchpass-information")}>
            <div className="card-icon">🍱</div>
            <h3>Lunch Pass</h3>
            <p>Manage meal access and generate secure lunch requests for each student.</p>
          </div>

          <div
            className="card"
            onClick={() => window.open("https://app-points-site.vercel.app/", "_blank")}
          >
            <div className="card-icon">📊</div>
            <h3>App Points</h3>
            <p>Monitor student app activity and performance dashboards with quick insights.</p>
          </div>
        </div>
      </section>

      {isCr && (
        <section className="events-section">
          <div className="section-heading">
            <h2>CR Control</h2>
          </div>

          {leaveRequests.length > 0 && (
            <div className="cr-leave-panel">
              <h3 style={{ marginTop: 0 }}>Approved leave requests</h3>
              <div className="cr-leave-list">
                {leaveRequests.map((leaveRequest) => (
                  <div key={leaveRequest.id} className="cr-leave-item">
                    <div>
                      <strong>{leaveRequest.name}</strong>
                      <p className="cr-leave-meta"><b>Roll No:</b> {leaveRequest.rollNo || "N/A"}</p>
                      <p className="cr-leave-reason"><b>Reason:</b> {leaveRequest.eventName || "College Event"} — {leaveRequest.reason}</p>
                    </div>
                    <button className="btn-primary small-btn" onClick={() => handleMarkLeaveAttendance(leaveRequest)}>
                      Provide attendance
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {crBoardLoading ? (
            <div className="empty-box">Loading CR board...</div>
          ) : crBoard.length === 0 ? (
            <div className="empty-box">No approved class event is active right now.</div>
          ) : (
            <>
              <div className="event-grid">
                {crBoard.map((boardItem) => (
                  <div
                    className="event-box"
                    key={boardItem.eventId}
                    style={{ minHeight: 180, border: "1px solid #e2e8f0" }}
                  >
                    <div className="event-tag">Class Event</div>
                    <h3>{boardItem.eventName}</h3>
                    <p className="event-meta">📅 {boardItem.eventDate || "TBD"}</p>
                    <p className="event-meta">👥 Registered: {boardItem.registeredStudents.length}</p>
                    <p className="event-meta">💰 Total: ₹{boardItem.totalAmount || 0}</p>
                    <p className="event-meta">✅ Collected: ₹{boardItem.collectedAmount || 0}</p>
                    <p className="event-meta">⏳ Pending: ₹{boardItem.pendingAmount || 0}</p>

                    <button
                      className="btn-primary small-btn"
                      style={{ marginTop: 12 }}
                      onClick={() => {
                        setSelectedCrEventId(boardItem.eventId);
                        setShowCrDetails(true);
                      }}
                    >
                      View registered students
                    </button>
                  </div>
                ))}
              </div>

              {showCrDetails && selectedCrEventId && (() => {
                const selectedBoard = crBoard.find((item) => item.eventId === selectedCrEventId);
                if (!selectedBoard) return null;

                return (
                  <div style={{ background: "#fff", borderRadius: 16, padding: 20, marginTop: 18, boxShadow: "0 12px 30px rgba(15, 23, 42, 0.08)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", marginBottom: 12, flexWrap: "wrap" }}>
                      <h3 style={{ margin: 0 }}>{selectedBoard.eventName}</h3>
                      <button className="btn-outline small-btn" onClick={() => setShowCrDetails(false)}>
                        Close
                      </button>
                    </div>
                    <p style={{ margin: "0 0 16px" }}>
                      <b>Total collected:</b> ₹{selectedBoard.collectedAmount || 0} / <b>Class total:</b> ₹{selectedBoard.totalAmount || 0}
                    </p>

                    <div style={{ overflowX: "auto" }}>
                      <table style={{ width: "100%", borderCollapse: "collapse" }}>
                        <thead>
                          <tr style={{ background: "#f8fafc" }}>
                            <th style={{ textAlign: "left", padding: 10 }}>Student</th>
                            <th style={{ textAlign: "left", padding: 10 }}>Sub Event</th>
                            <th style={{ textAlign: "left", padding: 10 }}>Amount</th>
                            <th style={{ textAlign: "left", padding: 10 }}>Status</th>
                            <th style={{ textAlign: "left", padding: 10 }}>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedBoard.registeredStudents.map((studentReg) => (
                            <tr key={studentReg.id || `${studentReg.studentUid}-${studentReg.subEventId || "main-event"}`} style={{ borderBottom: "1px solid #e2e8f0" }}>
                              <td style={{ padding: 10 }}>{studentReg.studentName}</td>
                              <td style={{ padding: 10 }}>{studentReg.subEventTitle || "Main Event"}</td>
                              <td style={{ padding: 10 }}>₹{studentReg.entryFee || 0}</td>
                              <td style={{ padding: 10 }}>
                                <span style={{ color: studentReg.paymentStatus === "Paid" ? "#15803d" : "#b45309", fontWeight: 700 }}>
                                  {studentReg.paymentStatus || "Pending"}
                                </span>
                              </td>
                              <td style={{ padding: 10 }}>
                                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                                  {studentReg.paymentStatus !== "Paid" ? (
                                    <button key={`collect-${studentReg.id || studentReg.registrationId || studentReg.studentUid}`} className="btn-primary small-btn" onClick={() => handleMarkCollected(studentReg.registrationId || studentReg.id)}>
                                      Mark collected
                                    </button>
                                  ) : (
                                    <span key={`collected-${studentReg.id || studentReg.registrationId || studentReg.studentUid}`} style={{ color: "#15803d", fontWeight: 700 }}>Collected</span>
                                  )}
                                  <button key={`delete-${studentReg.id || studentReg.registrationId || studentReg.studentUid}`} className="btn-outline small-btn" onClick={() => handleWithdrawRegistration(studentReg.registrationId || studentReg.id)}>
                                    Delete
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()}
            </>
          )}
        </section>
      )}

      <section className="events-section">
        <div className="section-heading">
          <h2>Upcoming events</h2>
          <button className="btn-outline dark-btn" onClick={() => history("/events")}>View all</button>
        </div>

        {events.length === 0 ? (
          <div className="empty-box">No events published yet.</div>
        ) : (
          <div className="event-grid">
            {events.map((event) => (
              <div className="event-box" key={event.id}>
                <div className="event-tag">{event.category || "Campus"}</div>
                <h3>{event.name}</h3>
                <p className="event-meta">📍 {event.venue || "Campus venue"}</p>
                <p className="event-meta">📅 {event.eventDate || "TBD"}</p>
                <p className="event-meta">💰 ₹{event.entryFee || 0}</p>
                <button className="btn-primary small-btn" onClick={() => history(`/events/${event.id}`)}>
                  View details
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="how">
        <div className="section-heading">
          <h2>How it works</h2>
          <p>A simple flow from login to approval.</p>
        </div>

        <div className="steps">
          <div className="step-item">
            <div className="step-number">1</div>
            <strong>Login</strong>
            <span>Students and teachers sign in securely to their account.</span>
          </div>
          <div className="step-item">
            <div className="step-number">2</div>
            <strong>Apply</strong>
            <span>Submit outpass or lunch requests from a mobile-friendly form.</span>
          </div>
          <div className="step-item">
            <div className="step-number">3</div>
            <strong>Review</strong>
            <span>Teachers receive and approve requests from one dashboard.</span>
          </div>
          <div className="step-item">
            <div className="step-number">4</div>
            <strong>Track</strong>
            <span>Monitor attendance, requests, and absentees in real time.</span>
          </div>
        </div>
      </section>

      <footer className="footer">
        <p>© 2026 SmartCampus | Built for a smoother college experience</p>
      </footer>
    </div>
  );
}