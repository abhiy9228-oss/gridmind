import React, { useEffect, useRef, useState } from "react";
import "../styles/teacher.css";

import { db } from "../firebase";

import {
  collection,
  getDocs,
  query,
  where,
  doc,
  getDoc,
  updateDoc,
} from "firebase/firestore";

import vapi, { isVapiConfigured } from "../services/vapi";
import {
  extractTranscriptText,
  summarizeTranscript,
} from "../services/puterSummary";

const ASSISTANT_ID = import.meta.env.VITE_VAPI_ASSISTANT_ID;

export default function TeacherAbsentees() {
  const processingCallRef = useRef(false);

  const [periodGroups, setPeriodGroups] = useState([]);
  const [calling, setCalling] = useState(false);
  const [currentStudent, setCurrentStudent] = useState(null);
  const [status, setStatus] = useState("");

  const queueRef = useRef([]);
  const indexRef = useRef(0);
  const transcriptRef = useRef("");
  const currentCallRef = useRef(null);

  const teacher =
    JSON.parse(localStorage.getItem("teacher")) || {};

  const teacherClass =
    teacher.classTeacher || "";

  const today =
    new Date().toISOString().split("T")[0];

  useEffect(() => {
    fetchAbsentees();
  }, [teacherClass]);

  async function fetchAbsentees() {

    if (!teacherClass) return;

    const q = query(
      collection(db, "attendanceSessions"),
      where("date", "==", today),
      where("class", "==", teacherClass)
    );

    const snap = await getDocs(q);

    const groups = snap.docs
      .map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }))
      .sort((a, b) => Number(a.period) - Number(b.period))
      .map((session) => ({
        period: session.period,
        periodLabel: session.periodLabel,

        absentees: (session.students || [])
          .filter((s) => s.status === "absent")
          .map((s) => ({
            ...s,
            period: session.period,
            periodLabel: session.periodLabel,
            reason: s.reason || "",
          })),
      }))
      .filter((g) => g.absentees.length > 0);

    setPeriodGroups(groups);
  }

  function buildQueue() {

    const queue = [];

    periodGroups.forEach((group) => {

      group.absentees.forEach((student) => {

        queue.push(student);

      });

    });

    queueRef.current = queue;
    indexRef.current = 0;

  }

  async function updateReason(student, reason) {

    const sessionId =
      `${teacherClass.replace(/\s+/g, "_")}_${today}_${student.period}`;

    const ref = doc(
      db,
      "attendanceSessions",
      sessionId
    );

    const snap = await getDoc(ref);

    if (!snap.exists()) return;

    const data = snap.data();

    const updatedStudents = data.students.map((s) => {

      if (s.uid === student.uid) {

        return {

          ...s,

          reason: reason || "No Reason",

        };

      }

      return s;

    });

    await updateDoc(ref, {

      students: updatedStudents,

    });

    await fetchAbsentees();

  }
async function finishCurrentCall() {

  if (processingCallRef.current) return;

  processingCallRef.current = true;

  try {

    const student = currentCallRef.current;

    if (!student) return;

    const transcript = transcriptRef.current.trim();

    transcriptRef.current = "";

    console.log("Transcript:", transcript);

    const summary = await summarizeTranscript({
      transcript,
      studentName: student.name,
      className: teacherClass,
      period: student.periodLabel,
    });

    console.log("Summary:", summary);

    await updateReason(student, summary.reason);

  } catch (err) {

    console.error("finishCurrentCall Error:", err);

  } finally {

    processingCallRef.current = false;

    currentCallRef.current = null;

    indexRef.current++;

    try {

      await startCurrent();

    } catch (err) {

      console.error("startCurrent Error:", err);

    }

  }

}
    async function startCurrent() {

    if (indexRef.current >= queueRef.current.length) {

      setCalling(false);

      setCurrentStudent(null);

      setStatus("✅ All Calls Completed");

      return;

    }

    const student = queueRef.current[indexRef.current];

    currentCallRef.current = student;

    setCurrentStudent(student);

    setStatus(`📞 Calling ${student.name}`);

    if (!isVapiConfigured || !ASSISTANT_ID) {

      alert("Configure Vapi first.");

      setCalling(false);

      return;

    }

    try {

      await vapi.start(ASSISTANT_ID, {

        variableValues: {

          studentName: student.name,

          class: teacherClass,

          period: student.periodLabel,

        },

      });

    } catch (err) {

      console.error(err);

      indexRef.current++;

      startCurrent();

    }

  }

  useEffect(() => {

    if (!vapi) return;

    const handleMessage = (message) => {

      console.log("Vapi Message:", message);

      const text = extractTranscriptText(message);

      if (text) {

        transcriptRef.current += "\n" + text;

      }
      console.log("Vapi Message:", JSON.stringify(message, null, 2));

    };

    const handleStart = () => {

      console.log("📞 Call Started");

    };

    const handleEnd = () => {

      console.log("☎️ Call Ended");

      finishCurrentCall();

    };

    const handleError = (error) => {

      console.log(error);

      finishCurrentCall();

    };

    vapi.on("call-start", handleStart);

    vapi.on("message", handleMessage);

    vapi.on("call-end", handleEnd);

    vapi.on("error", handleError);

    return () => {

      if (typeof vapi.off === "function") {

        vapi.off("call-start", handleStart);

        vapi.off("message", handleMessage);

        vapi.off("call-end", handleEnd);

        vapi.off("error", handleError);

      }

    };

  }, [teacherClass]);

  function startQueue() {

    buildQueue();

    if (queueRef.current.length === 0) {

      alert("No Absentees");

      return;

    }

    transcriptRef.current = "";

    indexRef.current = 0;

    setCalling(true);

    setStatus("📞 Starting Calls...");

    startCurrent();

  } 
    return (

    <div className="teacher-container">

      <h2
        style={{
          textAlign: "center",
          marginBottom: "20px",
        }}
      >
        Absentees - {teacherClass}
      </h2>

      <div
        style={{
          display: "flex",
          justifyContent: "center",
          marginBottom: "20px",
        }}
      >

        <button
          className="call-btn"
          onClick={startQueue}
          disabled={calling}
        >
          {calling
            ? "📞 Calling..."
            : "📞 Call Absentees"}
        </button>

      </div>

      <div
        style={{
          background: "#fff",
          padding: "15px",
          borderRadius: "10px",
          marginBottom: "20px",
          boxShadow: "0 2px 8px rgba(0,0,0,.15)",
        }}
      >

        <h3>Call Status</h3>

        <p>
          <b>Status : </b>
          {status}
        </p>

        {currentStudent && (

          <>

            <p>

              <b>Current Student : </b>

              {currentStudent.name}

            </p>

            <p>

              <b>Parent Number : </b>

              {currentStudent.parentPhone}

            </p>

            <p>

              <b>Period : </b>

              {currentStudent.periodLabel}

            </p>

          </>

        )}

      </div>

      {

        periodGroups.length === 0 ? (

          <h3
            style={{
              textAlign: "center",
            }}
          >
            No Absentees 🎉
          </h3>

        ) : (

          periodGroups.map((group) => (

            <div
              key={group.period}
              style={{
                marginBottom: "30px",
              }}
            >

              <h3
                style={{
                  marginBottom: "10px",
                }}
              >
                {group.periodLabel}
              </h3>

              <table className="attendance-table">

                <thead>

                  <tr>

                    <th>S.No</th>

                    <th>Name</th>

                    <th>Roll No</th>

                    <th>Parent Phone</th>

                    <th>Status</th>

                    <th>Reason</th>

                  </tr>

                </thead>

                <tbody>

                  {

                    group.absentees.map(

                      (student, index) => (

                        <tr key={student.uid}>

                          <td>{index + 1}</td>

                          <td>{student.name}</td>

                          <td>{student.rollNo}</td>

                          <td>{student.parentPhone}</td>

                          <td
                            style={{
                              color: "red",
                              fontWeight: "bold",
                            }}
                          >
                            ❌ Absent
                          </td>

                          <td>

                            {student.reason
                              ? student.reason
                              : "No Reason"}

                          </td>

                        </tr>

                      )

                    )

                  }

                </tbody>

              </table>

            </div>

          ))

        )

      }
          </div>

  );

}