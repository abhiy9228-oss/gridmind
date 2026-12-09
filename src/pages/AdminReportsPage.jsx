import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getAdminSummary } from "../services/eventService";

const formatMoney = (value = 0) => `₹${Number(value || 0).toLocaleString("en-IN")}`;
const isPaidStatus = (value = "") => ["paid", "confirmed"].includes(String(value).trim().toLowerCase());

export default function AdminReportsPage() {
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    const load = async () => {
      const data = await getAdminSummary();
      setSummary(data);
    };

    load();
  }, []);

  if (!summary) {
    return <p style={{ padding: 24 }}>Loading report...</p>;
  }

  const eventList = Array.isArray(summary.events) ? summary.events : [];
  const allPaidRegistrations = summary.registrations.filter((item) => isPaidStatus(item.paymentStatus));

  return (
    <div className="report-shell">
      <div className="report-hero">
        <p className="report-kicker">Admin Overview</p>
        <h2 className="report-title">Main Events</h2>

        <div className="report-stats">
          {[
            { label: "Total Events", value: eventList.length },
            { label: "Paid Students", value: allPaidRegistrations.length },
            { label: "Collected", value: formatMoney(allPaidRegistrations.reduce((sum, item) => sum + Number(item.entryFee || 0), 0)) },
          ].map((item) => (
            <div key={item.label} className="report-stat-card">
              <p className="report-stat-label">{item.label}</p>
              <span className="report-stat-value">{item.value}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="event-grid">
        {eventList.map((event) => {
          const paidCount = allPaidRegistrations.filter((item) => String(item.eventId) === String(event.id)).length;
          const paidAmount = allPaidRegistrations
            .filter((item) => String(item.eventId) === String(event.id))
            .reduce((sum, item) => sum + Number(item.entryFee || 0), 0);

          return (
            <button
              key={event.id}
              type="button"
              className="event-card"
              onClick={() => navigate(`/admin/reports/${event.id}`)}
            >
              <div className="event-card-top">
                <span className="event-pill">Main Event</span>
              </div>
              <h4>{event.name}</h4>
              <div className="event-metric-row">
                <span>Paid students</span>
                <strong>{paidCount}</strong>
              </div>
              <div className="event-metric-row">
                <span>Collected</span>
                <strong>{formatMoney(paidAmount)}</strong>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

