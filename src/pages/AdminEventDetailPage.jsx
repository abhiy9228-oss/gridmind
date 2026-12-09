import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import * as XLSX from "xlsx";
import { getAdminSummary } from "../services/eventService";

const formatMoney = (value = 0) => `₹${Number(value || 0).toLocaleString("en-IN")}`;
const isPaidStatus = (value = "") => ["paid", "confirmed"].includes(String(value).trim().toLowerCase());

export default function AdminEventDetailPage() {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [selectedClass, setSelectedClass] = useState("");

  useEffect(() => {
    const load = async () => {
      const data = await getAdminSummary();
      setSummary(data);
    };

    load();
  }, []);

  const selectedEvent = useMemo(() => {
    if (!summary) return null;
    return (summary.events || []).find((event) => String(event.id) === String(eventId)) || null;
  }, [summary, eventId]);

  const eventPaidRegistrations = useMemo(() => {
    if (!summary || !selectedEvent) return [];
    return (summary.registrations || []).filter(
      (item) => String(item.eventId) === String(selectedEvent.id) && isPaidStatus(item.paymentStatus)
    );
  }, [summary, selectedEvent]);

  const classWise = useMemo(() => {
    return eventPaidRegistrations.reduce((acc, item) => {
      const className = String(item.className || "Unassigned").trim() || "Unassigned";
      if (!acc[className]) {
        acc[className] = { className, students: [], amount: 0 };
      }
      acc[className].students.push(item);
      acc[className].amount += Number(item.entryFee || 0);
      return acc;
    }, {});
  }, [eventPaidRegistrations]);

  const subEventWise = useMemo(() => {
    return eventPaidRegistrations.reduce((acc, item) => {
      const subEventTitle = String(item.subEventTitle || "Main Event").trim() || "Main Event";
      if (!acc[subEventTitle]) {
        acc[subEventTitle] = { title: subEventTitle, students: [], amount: 0 };
      }
      acc[subEventTitle].students.push(item);
      acc[subEventTitle].amount += Number(item.entryFee || 0);
      return acc;
    }, {});
  }, [eventPaidRegistrations]);

  const totalCollected = eventPaidRegistrations.reduce((sum, item) => sum + Number(item.entryFee || 0), 0);

  const selectedClassStudents = selectedClass
    ? (classWise[selectedClass]?.students || [])
    : [];

  const exportExcel = () => {
    if (!selectedEvent || !eventPaidRegistrations.length) return;

    const ws = XLSX.utils.json_to_sheet(
      eventPaidRegistrations.map((item) => ({
        event: selectedEvent.name,
        student: item.studentName,
        className: item.className,
        subEvent: item.subEventTitle || "Main Event",
        paymentStatus: item.paymentStatus,
        paymentMethod: item.paymentMethod || "Not set",
        amount: Number(item.entryFee || 0),
      }))
    );
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Paid Registrations");
    XLSX.writeFile(wb, `${(selectedEvent.name || "event").replace(/[^a-z0-9]/gi, "_")}-paid-report.xlsx`);
  };

  if (!summary) {
    return <p style={{ padding: 24 }}>Loading event dashboard...</p>;
  }

  if (!selectedEvent) {
    return (
      <div style={{ maxWidth: 780, margin: "40px auto", padding: 24 }}>
        <h3>Event not found</h3>
        <button onClick={() => navigate("/admin/reports")} style={{ marginTop: 12, padding: "10px 16px", borderRadius: 10, border: "none", background: "#2563eb", color: "#fff", cursor: "pointer" }}>
          Back to reports
        </button>
      </div>
    );
  }

  return (
    <div className="detail-shell">
      <div className="detail-header">
        <div>
          <p className="report-kicker">Event Dashboard</p>
          <h2>{selectedEvent.name}</h2>
        </div>

        <div className="header-actions">
          <button type="button" className="secondary-btn" onClick={() => navigate("/admin/reports")}>
            Back to events
          </button>
          <button type="button" className="action-btn" onClick={exportExcel}>
            Export paid students
          </button>
        </div>
      </div>

      <div className="detail-grid">
        <div className="detail-stat-card">
          <p>Paid students</p>
          <h4>{eventPaidRegistrations.length}</h4>
        </div>
        <div className="detail-stat-card">
          <p>Collected</p>
          <h4>{formatMoney(totalCollected)}</h4>
        </div>
        <div className="detail-stat-card">
          <p>Sub-events</p>
          <h4>{Object.keys(subEventWise).length}</h4>
        </div>
        <div className="detail-stat-card">
          <p>Classes</p>
          <h4>{Object.keys(classWise).length}</h4>
        </div>
      </div>

      <div className="detail-layout">
        <div className="panel-card">
          <h4>Sub-event dashboard</h4>
          <div className="subevent-list">
            {Object.values(subEventWise).length === 0 ? (
              <div className="empty-box">No paid registrations yet.</div>
            ) : (
              Object.values(subEventWise)
                .sort((a, b) => b.amount - a.amount)
                .map((item) => (
                  <div key={item.title} className="subevent-item">
                    <div className="subevent-head">
                      <span className="subevent-title">{item.title}</span>
                      <span className="event-pill">{item.students.length} students</span>
                    </div>
                    <div className="subevent-meta">{formatMoney(item.amount)}</div>
                  </div>
                ))
            )}
          </div>
        </div>

        <div className="panel-card">
          <div className="subevent-head" style={{ marginBottom: 12 }}>
            <h4 style={{ margin: 0 }}>Class collection</h4>
            {selectedClass && (
              <button type="button" className="secondary-btn" onClick={() => setSelectedClass("")}>
                Clear class
              </button>
            )}
          </div>

          {Object.keys(classWise).length === 0 ? (
            <div className="empty-box">No paid students in this event yet.</div>
          ) : (
            <div className="class-list">
              {Object.values(classWise)
                .sort((a, b) => b.amount - a.amount)
                .map((entry) => (
                  <button
                    key={entry.className}
                    type="button"
                    className={`class-item ${selectedClass === entry.className ? "selected" : ""}`}
                    onClick={() => setSelectedClass(entry.className)}
                  >
                    <div className="class-head">
                      <span className="class-name">{entry.className}</span>
                      <span className="event-pill">{entry.students.length}</span>
                    </div>
                    <div className="class-meta">{formatMoney(entry.amount)}</div>
                  </button>
                ))}
            </div>
          )}
        </div>
      </div>

      {selectedClass && (
        <div className="student-table-wrap">
          <div style={{ padding: 14, borderBottom: "1px solid rgba(148,163,184,0.14)", background: "rgba(248,250,252,0.8)" }}>
            <h4 style={{ margin: 0 }}>{selectedClass} - registered students</h4>
          </div>

          {selectedClassStudents.length === 0 ? (
            <div className="empty-box" style={{ margin: 14 }}>No registered students in this class.</div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table className="student-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Sub Event</th>
                    <th>Amount</th>
                    <th>Method</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedClassStudents.map((student) => (
                    <tr key={student.id || `${student.studentUid}-${student.eventId}-${student.subEventId}`}>
                      <td>{student.studentName}</td>
                      <td>{student.subEventTitle || "Main Event"}</td>
                      <td>{formatMoney(student.entryFee || 0)}</td>
                      <td>{student.paymentMethod || "Cash"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <div className="student-table-wrap" style={{ marginTop: 24 }}>
        <div style={{ padding: 14, borderBottom: "1px solid rgba(148,163,184,0.14)", background: "rgba(248,250,252,0.8)" }}>
          <h4 style={{ margin: 0 }}>Paid students list</h4>
        </div>

        {eventPaidRegistrations.length === 0 ? (
          <div className="empty-box" style={{ margin: 14 }}>No paid students for this event.</div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="student-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Class</th>
                  <th>Sub Event</th>
                  <th>Amount</th>
                  <th>Method</th>
                </tr>
              </thead>
              <tbody>
                {eventPaidRegistrations.map((student) => (
                  <tr key={student.id || `${student.studentUid}-${student.eventId}-${student.subEventId}`}>
                    <td>{student.studentName}</td>
                    <td>{student.className || "Unassigned"}</td>
                    <td>{student.subEventTitle || "Main Event"}</td>
                    <td>{formatMoney(student.entryFee || 0)}</td>
                    <td>{student.paymentMethod || "Cash"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
