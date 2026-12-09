import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { db } from "../firebase";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,updateDoc
} from "firebase/firestore";
import "../styles/teacher.css";

export default function TakeAttendance() {
  const navigate = useNavigate();
  const [teacherClass, setTeacherClass] = useState("");
  const [selectedPeriod, setSelectedPeriod] = useState("1");
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");

  const today = useMemo(() => new Date().toISOString().split("T")[0], []);

  useEffect(() => {
    const stored = localStorage.getItem("teacher");
    if (stored) {
      const parsed = JSON.parse(stored);
      setTeacherClass(parsed.classTeacher || "");
    }
  }, []);

  useEffect(() => {
    if (!teacherClass) {
      setLoading(false);
      return;
    }

    const loadAttendance = async () => {
      setLoading(true);
      try {
        const studentSnap = await getDocs(
          query(collection(db, "students"), where("class", "==", teacherClass))
        );

       const studentList = studentSnap.docs.map((docSnap) => {
  const data = docSnap.data();

  return {
    uid: data.uid || docSnap.id,
    name: data.name || "Unknown",
    rollNo: data.rollNo || "",
    class: data.class || "",
    studentPhone: data.studentphone || "",
    parentPhone: data.parentphone || "",
    email: data.email || "",
    status: "present",
    reason: ""  
  };
});

        const sessionId = `${teacherClass.replace(/\s+/g, "_")}_${today}_${selectedPeriod}`;
        const sessionRef = doc(db, "attendanceSessions", sessionId);
        const sessionSnap = await getDoc(sessionRef);

        if (sessionSnap.exists()) {
          const savedStudents = sessionSnap.data().students || [];
          const merged = studentList.map((student) => {
            const match = savedStudents.find((item) => item.uid === student.uid);
            return match ? { ...student, status: match.status || "present" } : student;
          });
          setStudents(merged);
        } else {
          setStudents(studentList);
        }
        setMessage("");
      } catch (error) {
        console.error(error);
        setMessage("❌ Could not load attendance data");
      } finally {
        setLoading(false);
      }
    };

    loadAttendance();
  }, [teacherClass, selectedPeriod, today]);

  const toggleStudent = (uid) => {
    if (!teacherClass) return;

    setStudents((prev) =>
      prev.map((student) =>
        student.uid === uid
          ? {
              ...student,
              status: student.status === "present" ? "absent" : "present",
            }
          : student
      )
    );
  };

  const submitAttendance = async () => {
    if (!teacherClass) return;

    setSubmitting(true);
    try {
      const sessionId = `${teacherClass.replace(/\s+/g, "_")}_${today}_${selectedPeriod}`;
      const sessionRef = doc(db, "attendanceSessions", sessionId);

      await setDoc(
        sessionRef,
        {
          class: teacherClass,
          date: today,
          period: selectedPeriod,
          periodLabel: `${selectedPeriod}${selectedPeriod === "1" ? "st" : selectedPeriod === "2" ? "nd" : selectedPeriod === "3" ? "rd" : "th"} Period`,
          students,
          submittedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      setMessage("✅ Attendance submitted successfully");
    } catch (error) {
      console.error(error);
      setMessage("❌ Could not submit attendance");
    } finally {
      setSubmitting(false);
    }
  };

  async function updateReason(student, reason) {

  const sessionId =
    `${teacherClass.replace(/\s+/g,"_")}_${today}_${student.period[0]}`;

  const ref = doc(db,"attendanceSessions",sessionId);

  const snap = await getDoc(ref);

  if(!snap.exists()) return;

  const students = snap.data().students;

  const updatedStudents = students.map((s)=>{

      if(s.uid===student.uid){

          return{

              ...s,

              reason:reason

          };

      }

      return s;

  });

  await updateDoc(ref,{

      students:updatedStudents

  });

}
  const presentCount = students.filter((student) => student.status === "present").length;
  const absentCount = students.length - presentCount;

  return (
    <div className="teacher-container">
      <nav className="teacher-navbar">
        <h2 className="teacher-logo">SMS - Attendance</h2>
        <button className="back-btn" onClick={() => navigate("/teacher-page")}>
          ← Back
        </button>
      </nav>

      <div className="attendance-page">
        <div className="attendance-card">
          <h2>Take Attendance</h2>
          <p className="attendance-subtitle">
            Class: <b>{teacherClass || "No class selected"}</b>
          </p>
          <p className="attendance-subtitle">
            Date: <b>{today}</b>
          </p>

          <div className="attendance-controls">
            <label htmlFor="period-select">Select Period</label>
            <select id="period-select" value={selectedPeriod} onChange={(e) => setSelectedPeriod(e.target.value)}>
              <option value="1">1st Period</option>
              <option value="2">2nd Period</option>
              <option value="3">3rd Period</option>
              <option value="4">4th Period</option>
              <option value="5">5th Period</option>
              <option value="6">6th Period</option>
              <option value="7">7th Period</option>
            </select>
          </div>

          <div className="attendance-summary">
            <div>Present: <b>{presentCount}</b></div>
            <div>Absent: <b>{absentCount}</b></div>
            <div>Period: <b>{selectedPeriod}</b></div>
          </div>

          <p className="attendance-hint">All students start as Present. Tap a student to mark them Absent, then submit once.</p>

          {message && <p className="attendance-message">{message}</p>}

          {loading ? (
            <p>Loading students...</p>
          ) : !teacherClass ? (
            <p>Please select your class teacher from the teacher dashboard first.</p>
          ) : students.length === 0 ? (
            <p>No students found for this class.</p>
          ) : (
            <>
              <div className="attendance-list">
                {students.map((student) => (
                  <div className="attendance-item" key={student.uid}>
                    <div>
                      <h4>{student.name}</h4>
                      <p>{student.status === "present" ? "Present" : "Absent"}</p>
                    </div>
                    <button
                      className={student.status === "present" ? "status-btn present" : "status-btn absent"}
                      onClick={() => toggleStudent(student.uid)}
                      disabled={submitting}
                    >
                      {student.status === "present" ? "Mark Absent" : "Mark Present"}
                    </button>
                  </div>
                ))}
              </div>

              <button className="submit-attendance-btn" onClick={submitAttendance} disabled={submitting}>
                {submitting ? "Submitting..." : "Submit Attendance"}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
