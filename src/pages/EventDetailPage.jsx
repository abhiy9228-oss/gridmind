import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { getEventById, getMyRegistrations, getStudentBranch, hasEventDatePassed, registerForEvent } from "../services/eventService";

export default function EventDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [registeredMap, setRegisteredMap] = useState({});

  useEffect(() => {
    const loadEvent = async () => {
      try {
        const data = await getEventById(id);
        const student = JSON.parse(localStorage.getItem("student") || "null");
        const branch = getStudentBranch(student || {});

        if (Array.isArray(data?.targetBranches) && data.targetBranches.length > 0 && !data.approvedBranches.includes(branch)) {
          setMessage("This event is not approved for your branch yet.");
        }

        if (student?.uid) {
          const myRegistrations = await getMyRegistrations();
          const mapped = {};

          myRegistrations
            .filter((reg) => String(reg.eventId) === String(id))
            .forEach((reg) => {
              const key = String(reg.subEventId || reg.subEventTitle || "main-event");
              mapped[key] = reg;
            });

          setRegisteredMap(mapped);
        }

        setEvent(data);
      } catch (error) {
        console.log(error);
      } finally {
        setLoading(false);
      }
    };

    loadEvent();
  }, [id]);

  const handleRegister = async (subEvent = null) => {
    try {
      const student = JSON.parse(localStorage.getItem("student") || "null");
      if (!student) {
        setMessage("Student login is required");
        return;
      }

      await registerForEvent(id, subEvent);
      setMessage("✅ Registration successful");
      setTimeout(() => navigate("/my-registrations"), 500);
    } catch (error) {
      setMessage(`❌ ${error.message}`);
    }
  };

  if (loading) return <p style={{ padding: 24 }}>Loading event details...</p>;
  if (!event) return <p style={{ padding: 24 }}>Event not found.</p>;

  return (
    <div style={{ maxWidth: 900, margin: "0 auto", padding: 24 }}>
      <div style={{ background: "#fff", borderRadius: 18, padding: 24, boxShadow: "0 12px 30px rgba(15, 23, 42, 0.08)" }}>
        <p style={{ margin: 0, textTransform: "uppercase", letterSpacing: "0.12em", color: "#3b82f6", fontSize: 12, fontWeight: 800 }}>Event Details</p>
        <h2 style={{ margin: "10px 0 12px" }}>{event.name}</h2>
        <p><b>Status:</b> {event.status}</p>

        {(event.subEvents && event.subEvents.length > 0 ? event.subEvents : [{ id: "main-event", title: event.name || "Main Event", date: event.eventDate, entryFee: event.entryFee }]).map((item, index) => {
          const subEventKey = String(item.id || item.title || `sub-${index}`);
          const registration = registeredMap[subEventKey] || null;
          const isRegistered = Boolean(registration);
          const isPastEvent = hasEventDatePassed(item.date || event.eventDate);

          return (
            <div key={`${event.id}-${subEventKey}`} style={{ border: "1px solid #e2e8f0", borderRadius: 12, padding: 14, marginTop: 14, background: "#f8fafc" }}>
              <h3 style={{ margin: "0 0 8px" }}>{item.title || `Event ${index + 1}`}</h3>
              <p><b>Date:</b> {item.date || "TBD"}</p>
              <p><b>Entry Fee:</b> ₹{Number(item.entryFee || 0)}</p>

              {isRegistered ? (
                <div style={{ marginTop: 12 }}>
                  <p style={{ margin: "0 0 6px", color: "#15803d", fontWeight: 700 }}>✅ Registered</p>
                  <p><b>CR Approval:</b> {registration.registrationStatus === "Confirmed" ? "Approved" : registration.registrationStatus || "Pending"}</p>
                  <p><b>Payment Status:</b> {registration.paymentStatus || "Pending"}</p>
                </div>
              ) : isPastEvent ? (
                <p style={{ marginTop: 12, color: "#64748b", fontWeight: 700 }}>Registration closed</p>
              ) : (
                <button
                  type="button"
                  onClick={() => handleRegister(item)}
                  style={{ marginTop: 12, padding: "10px 14px", borderRadius: 10, background: "#2563eb", color: "#fff", border: "none", cursor: "pointer" }}
                >
                  Register for {item.title || "Event"}
                </button>
              )}
            </div>
          );
        })}

        {message && <p style={{ marginTop: 12 }}>{message}</p>}
      </div>
    </div>
  );
}
