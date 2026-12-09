import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getBranchApprovedEvents, getStudentBranch } from "../services/eventService";

export default function EventListPage() {
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadEvents = async () => {
      try {
        const student = JSON.parse(localStorage.getItem("student") || "null");
        const branch = getStudentBranch(student || {});
        const result = await getBranchApprovedEvents(branch);
        setEvents(result);
      } catch (error) {
        console.log(error);
      } finally {
        setLoading(false);
      }
    };

    loadEvents();
  }, []);

  return (
    <div className="event-list-shell">
      <div className="event-list-header">
        <div>
          <p className="report-kicker">Student Portal</p>
          <h2 className="event-list-title">Published Events</h2>
        </div>
      </div>

      {loading && <p className="event-list-subtitle">Loading events...</p>}

      {!loading && events.length === 0 && (
        <p className="event-list-subtitle">No published events available right now.</p>
      )}

      <div className="event-list-grid">
        {events.map((event) => (
          <div key={event.id} className="event-list-card">
            <div className="event-card-top">
              <span className="event-pill">Live</span>
            </div>
            <h3 className="event-card-title">{event.name}</h3>
            {(event.subEvents && event.subEvents.length > 0 ? event.subEvents : [{ title: "Main Event", date: event.eventDate, entryFee: event.entryFee }]).map((item, index) => (
              <div key={`${event.id}-${index}`} className="event-card-detail">
                <strong>{item.title || `Event ${index + 1}`}</strong>
                <div>Date: {item.date || "TBD"}</div>
                <div>Fee: ₹{Number(item.entryFee || 0)}</div>
              </div>
            ))}
            <button className="event-card-button" onClick={() => navigate(`/events/${event.id}`)}>
              View Details
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
