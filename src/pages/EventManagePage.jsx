import React, { useEffect, useState } from "react";
import { createEvent, deleteEvent, getAllEvents, updateEvent } from "../services/eventService";
import { createEventReleaseNotification } from "../services/notificationService";
import { BRANCH_OPTIONS } from "../constants/classOptions";
import "../styles/eventManage.css";

const buildSubEvent = (title = "", date = "", entryFee = "") => ({
  id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
  title,
  date,
  entryFee,
});

const initialForm = {
  name: "",
  status: "Published",
  targetBranches: [],
  subEvents: [buildSubEvent()],
};

export default function EventManagePage() {
  const [events, setEvents] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState("");

  const loadEvents = async () => {
    const data = await getAllEvents();
    setEvents(data);
  };

  useEffect(() => {
    loadEvents();
  }, []);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const toggleBranch = (branch) => {
    setForm((prev) => {
      const exists = prev.targetBranches.includes(branch);
      return {
        ...prev,
        targetBranches: exists
          ? prev.targetBranches.filter((item) => item !== branch)
          : [...prev.targetBranches, branch],
      };
    });
  };

  const handleSubEventChange = (index, field, value) => {
    setForm({
      ...form,
      subEvents: form.subEvents.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item
      ),
    });
  };

  const addSubEvent = () => {
    setForm({
      ...form,
      subEvents: [...form.subEvents, buildSubEvent()],
    });
  };

  const removeSubEvent = (index) => {
    if (form.subEvents.length <= 1) {
      setForm({ ...form, subEvents: [buildSubEvent()] });
      return;
    }

    setForm({
      ...form,
      subEvents: form.subEvents.filter((_, itemIndex) => itemIndex !== index),
    });
  };

  const handleSubmit = async () => {
    try {
      const validSubEvents = form.subEvents.filter((item) => item.title || item.date || item.entryFee);

      if (!form.name) {
        setMessage("Please enter the main event name.");
        return;
      }

      if (validSubEvents.length === 0) {
        setMessage("Please add at least one actual event with a name or entry fee.");
        return;
      }

      const chosenBranches = Array.from(new Set((form.targetBranches || []).map((branch) => String(branch || "").trim()).filter(Boolean)));

      const payload = {
        ...form,
        targetBranches: chosenBranches,
        status: form.status || "Published",
        isPublished: ["Published", "Registration Open", "Draft"].includes(form.status || "Published")
          ? true
          : Boolean(form.isPublished),
        subEvents: validSubEvents.map((item) => ({
          ...item,
          title: item.title || "",
          date: item.date || "",
          entryFee: Number(item.entryFee || 0),
        })),
        branchApprovals: chosenBranches.map((branch) => ({
          branch,
          status: "pending",
          approvedBy: "",
          rejectionReason: "",
          approvedAt: null,
        })),
        eventDate: validSubEvents[0].date || "",
        entryFee: Number(validSubEvents[0].entryFee || 0),
        createdBy: "admin",
      };

      if (editingId) {
        await updateEvent(editingId, payload);
        if (payload.status && ["Published", "Registration Open"].includes(payload.status)) {
          await createEventReleaseNotification({ eventName: payload.name, eventId: editingId, branches: payload.targetBranches || [] });
        }
        setMessage("✅ Event updated");
      } else {
        const newEventId = await createEvent(payload);
        if (payload.status && ["Published", "Registration Open"].includes(payload.status)) {
          await createEventReleaseNotification({ eventName: payload.name, eventId: newEventId, branches: payload.targetBranches || [] });
        }
        setMessage("✅ Event created");
      }

      setForm(initialForm);
      setEditingId(null);
      await loadEvents();
    } catch (error) {
      setMessage(`❌ ${error.message}`);
    }
  };

  const handleEdit = (event) => {
    setEditingId(event.id);
    setForm({
      name: event.name || "",
      status: event.status || "Published",
      targetBranches: Array.isArray(event.targetBranches)
        ? event.targetBranches
        : (Array.isArray(event.branchApprovals) ? event.branchApprovals.map((item) => item.branch) : []),
      subEvents: (event.subEvents && event.subEvents.length > 0
        ? event.subEvents.map((item) => ({
            ...item,
            id: item.id || (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`),
            title: item.title || "",
            date: item.date || "",
            entryFee: item.entryFee ?? "",
          }))
        : [buildSubEvent("", event.eventDate || "", event.entryFee || "")]),
    });
  };

  const handleDelete = async (eventId) => {
    await deleteEvent(eventId);
    await loadEvents();
  };

  return (
    <div className="event-manage-page">
      <div className="event-manage-shell">
        <div className="event-manage-header">
          <div>
            <p className="eyebrow">Admin</p>
            <h2>Event Management</h2>
          </div>
        </div>

        <div className="event-form-card">
          <div className="quick-form-header">
            <div>
              <p className="eyebrow mini">Setup</p>
              <h3>{editingId ? "Update Event" : "Create Event"}</h3>
            </div>
            <span className="status-badge">{form.status}</span>
          </div>

          <div className="form-grid compact-grid">
            <div className="form-field full-width">
              <label>Main Event Name</label>
              <input name="name" value={form.name} placeholder="Main event name" onChange={handleChange} />
            </div>

            <div className="form-field">
              <label>Status</label>
              <select name="status" value={form.status} onChange={handleChange}>
                <option value="Draft">Draft</option>
                <option value="Published">Published</option>
                <option value="Registration Open">Registration Open</option>
                <option value="Registration Closed">Registration Closed</option>
                <option value="Completed">Completed</option>
                <option value="Archived">Archived</option>
              </select>
            </div>
          </div>

          <div className="form-field full-width" style={{ marginTop: 16 }}>
            <label>Target branches for HOD approval</label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
              {BRANCH_OPTIONS.map((branch) => (
                <button
                  type="button"
                  key={branch}
                  onClick={() => toggleBranch(branch)}
                  style={{
                    padding: "8px 12px",
                    borderRadius: 999,
                    border: "1px solid #cbd5e1",
                    background: form.targetBranches.includes(branch) ? "#dbeafe" : "#fff",
                    color: "#0f172a",
                    cursor: "pointer",
                  }}
                >
                  {branch.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="subevent-section">
            <div className="subevent-header">
              <h4>Actual Events</h4>
              <button type="button" className="secondary-button" onClick={addSubEvent}>+ Add event</button>
            </div>

            {form.subEvents.map((subEvent, index) => (
              <div className="subevent-item" key={subEvent.id || index}>
                <div className="subevent-title-row">
                  <span>Event {index + 1}</span>
                  {form.subEvents.length > 1 && (
                    <button type="button" className="remove-button" onClick={() => removeSubEvent(index)}>Remove</button>
                  )}
                </div>

                <div className="subevent-grid">
                  <div className="form-field">
                    <label>Event Name</label>
                    <input
                      type="text"
                      value={subEvent.title || ""}
                      placeholder="e.g. Coding Contest"
                      onChange={(e) => handleSubEventChange(index, "title", e.target.value)}
                    />
                  </div>

                  <div className="form-field">
                    <label>Date</label>
                    <input
                      type="date"
                      value={subEvent.date || ""}
                      onChange={(e) => handleSubEventChange(index, "date", e.target.value)}
                    />
                  </div>

                  <div className="form-field">
                    <label>Entry Fee</label>
                    <input
                      type="number"
                      min="0"
                      value={subEvent.entryFee}
                      placeholder="0"
                      onChange={(e) => handleSubEventChange(index, "entryFee", e.target.value)}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="form-actions">
            <button type="button" className="primary-button" onClick={handleSubmit}>{editingId ? "Update Event" : "Create Event"}</button>
          </div>

          {message && <p className="status-message">{message}</p>}
        </div>

        <div className="event-list-panel">
          <h3>Existing Events</h3>
          {events.length === 0 ? (
            <div className="empty-box">No events created yet.</div>
          ) : (
            events.map((event) => (
              <div key={event.id} className="event-row-card">
                <div className="event-row-top">
                  <h4>{event.name}</h4>
                  <span className="status-pill">{event.status}</span>
                </div>

                <div className="event-sub-list">
                  {(event.subEvents && event.subEvents.length > 0 ? event.subEvents : [{ title: "Main Event", date: event.eventDate, entryFee: event.entryFee }]).map((item, idx) => (
                    <div key={`${event.id}-${idx}`} className="event-sub-item">
                      <div className="subevent-meta">
                        <span className="subevent-name">{item.title || `Event ${idx + 1}`}</span>
                        <small>{item.date || "Date not set"}</small>
                      </div>
                      <strong>₹{Number(item.entryFee || 0)}</strong>
                    </div>
                  ))}
                </div>

                <div className="event-row-actions">
                  <button type="button" className="secondary-button" onClick={() => handleEdit(event)}>Edit</button>
                  <button type="button" className="danger-button" onClick={() => handleDelete(event.id)}>Delete</button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
