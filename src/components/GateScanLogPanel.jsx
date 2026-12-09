import React, { useEffect, useState } from "react";
import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "../firebase";

export default function GateScanLogPanel({ role = "teacher", teacherClass = "", hodBranches = [] }) {
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split("T")[0]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const loadLogs = async () => {
      setLoading(true);

      try {
        const q = query(collection(db, "gateScanLogs"), where("date", "==", selectedDate));
        const snapshot = await getDocs(q);
        const allLogs = snapshot.docs
          .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
          .sort((a, b) => {
            const aTime = a.scannedAt && typeof a.scannedAt?.toDate === "function"
              ? a.scannedAt.toDate().getTime()
              : new Date(a.scannedAt || 0).getTime();
            const bTime = b.scannedAt && typeof b.scannedAt?.toDate === "function"
              ? b.scannedAt.toDate().getTime()
              : new Date(b.scannedAt || 0).getTime();
            return bTime - aTime;
          });

        const validBranches = (hodBranches || []).map((branch) => String(branch || "").trim().toLowerCase()).filter(Boolean);
        const filtered = allLogs.filter((item) => {
          if (role === "teacher") {
            return String(item.className || "").trim() === String(teacherClass || "").trim();
          }

          if (role === "hod") {
            const itemBranch = String(item.branch || "").trim().toLowerCase();
            return validBranches.includes(itemBranch);
          }

          return true;
        });

        setLogs(filtered);
      } catch (error) {
        console.error("Failed to load gate scan log:", error);
        setLogs([]);
      } finally {
        setLoading(false);
      }
    };

    loadLogs();
  }, [selectedDate, role, teacherClass, hodBranches]);

  return (
    <div className="scan-log-panel">
      <div className="scan-log-header">
        <div>
          <p className="section-tag">Gate Activity</p>
          <h3>Scan Log</h3>
        </div>

        <div className="scan-log-actions">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <p className="scan-log-empty">Loading scan records...</p>
      ) : logs.length === 0 ? (
        <div className="scan-log-empty">No students scanned for this date.</div>
      ) : (
        <div className="scan-log-list">
          {logs.map((log) => (
            <div key={log.id} className="scan-log-item">
              <div>
                <strong>{log.studentName || "Student"}</strong>
                <p>{log.className || "Class not available"}</p>
              </div>

              <div className="scan-log-meta">
                <span>{log.type || "Pass"}</span>
                <span>{log.rollNo || "N/A"}</span>
                <span>{log.scannedAt && typeof log.scannedAt?.toDate === "function"
                  ? new Date(log.scannedAt.toDate()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
                  : new Date(log.scannedAt || Date.now()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
