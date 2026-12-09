import React, { useEffect, useState } from "react";
import { getMyRegistrations } from "../services/eventService";

export default function MyRegistrationsPage() {
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await getMyRegistrations();
        setRegistrations(data);
      } catch (error) {
        console.log(error);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  return (
    <div style={{ maxWidth: 1000, margin: "0 auto", padding: 24 }}>
      <h2>My Event Registrations</h2>

      {loading && <p>Loading registrations...</p>}
      {!loading && registrations.length === 0 && <p>No registrations found.</p>}

      {registrations.map((reg) => (
        <div key={reg.id} style={{ border: "1px solid #e5e7eb", borderRadius: 12, padding: 16, marginBottom: 14 }}>
          <h3>{reg.eventName}</h3>
          <p><b>Sub Event:</b> {reg.subEventTitle || "Main Event"}</p>
          <p><b>Date:</b> {reg.eventDate}</p>
          <p><b>Fee:</b> ₹{reg.entryFee}</p>
          <p><b>Registration Status:</b> {reg.registrationStatus === "Confirmed" ? "CR Approved" : reg.registrationStatus || "Registered"}</p>
          <p><b>Payment Status:</b> {reg.paymentStatus || "Pending"}</p>
          <p><b>Payment Method:</b> {reg.paymentMethod || "Not yet set"}</p>
          <p><b>Transaction:</b> {reg.transactionReference || "Pending"}</p>
        </div>
      ))}
    </div>
  );
}
