import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { clearSession, logoutAllSessions } from "../utils/sessionManager";
import { BRANCH_OPTIONS, getClassOptionsForBranch } from "../constants/classOptions";
import { assignCRsForClass, getAssignedCRsForClass } from "../services/eventService";

import { auth, db } from "../firebase";
import {
  collection,
  query,
  where,
  getDocs,
  updateDoc,
  doc,
} from "firebase/firestore";

export default function TeacherCRMapPage() {
  const navigate = useNavigate();
  const [teacher, setTeacher] = useState(null);
  const [docId, setDocId] = useState("");
  const [selectedBranch, setSelectedBranch] = useState("");
  const [selectedClass, setSelectedClass] = useState("");
  const [students, setStudents] = useState([]);
  const [assignedCrUids, setAssignedCrUids] = useState([]);
  const [crMessage, setCrMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const teacherClass = selectedClass || teacher?.classTeacher || "";
  const classOptions = getClassOptionsForBranch(selectedBranch || teacher?.branch || teacher?.department || "");

  useEffect(() => {
    const stored = localStorage.getItem("teacher");

    if (stored) {
      const data = JSON.parse(stored);
      setTeacher(data);

      if (data.classTeacher) {
        setSelectedClass(data.classTeacher);
        const branchFromClass = data.branch || data.department || data.classTeacher.split("-")[0];
        setSelectedBranch(branchFromClass);
      }
    }
  }, []);

  useEffect(() => {
    const fetchTeacher = async () => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;

      const q = query(collection(db, "teachers"), where("uid", "==", uid));
      const snapshot = await getDocs(q);
      const docSnap = snapshot.docs[0];

      if (!docSnap) return;

      const data = docSnap.data();
      setTeacher(data);
      setDocId(docSnap.id);
      localStorage.setItem("teacher", JSON.stringify(data));

      if (data.classTeacher) {
        setSelectedClass(data.classTeacher);
        const branchFromClass = data.branch || data.department || data.classTeacher.split("-")[0];
        setSelectedBranch(branchFromClass);
      }
    };

    fetchTeacher();
  }, []);

  useEffect(() => {
    const fetchStudents = async () => {
      if (!teacherClass) {
        setStudents([]);
        setAssignedCrUids([]);
        return;
      }

      setLoading(true);
      try {
        const q = query(collection(db, "students"), where("class", "==", teacherClass));
        const snapshot = await getDocs(q);
        const list = snapshot.docs
          .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
          .sort((a, b) => (a.name || "").localeCompare(b.name || ""));

        setStudents(list);

        const assigned = await getAssignedCRsForClass(teacherClass);
        const existing = assigned[0]?.assignedCrUids || [];
        setAssignedCrUids(existing);
      } catch (error) {
        console.log("No CR map found for class", error);
        setAssignedCrUids([]);
      } finally {
        setLoading(false);
      }
    };

    fetchStudents();
  }, [teacherClass]);

  const handleUpdate = async () => {
    if (!docId) return;

    try {
      const updatedClass = selectedClass;
      const updatedBranch = selectedBranch;

      await updateDoc(doc(db, "teachers", docId), {
        classTeacher: updatedClass,
        branch: updatedBranch,
        department: updatedBranch,
        class: updatedClass,
      });

      const updatedTeacher = {
        ...teacher,
        classTeacher: updatedClass,
        branch: updatedBranch,
        department: updatedBranch,
        class: updatedClass,
      };

      localStorage.setItem("teacher", JSON.stringify(updatedTeacher));
      setTeacher(updatedTeacher);
      alert("✅ Updated successfully");
    } catch (error) {
      console.log(error);
      alert("❌ Error updating");
    }
  };

  const toggleCR = (studentUid) => {
    setCrMessage("");

    setAssignedCrUids((current) => {
      const alreadyAdded = current.includes(studentUid);

      if (alreadyAdded) {
        return current.filter((uid) => uid !== studentUid);
      }

      if (current.length >= 2) {
        setCrMessage("Only 2 class representatives can be selected.");
        return current;
      }

      return [...current, studentUid];
    });
  };

  const handleSaveCRs = async () => {
    if (!teacherClass) {
      setCrMessage("Select a class first.");
      return;
    }

    if (assignedCrUids.length !== 2) {
      setCrMessage("Please select exactly 2 students as CRs for this class.");
      return;
    }

    try {
      await assignCRsForClass({
        className: teacherClass,
        crUids: assignedCrUids,
        teacherUid: teacher?.uid || auth.currentUser?.uid || "teacher",
      });
      setCrMessage("✅ CR mapping saved successfully.");
    } catch (error) {
      setCrMessage(`❌ ${error.message || "Failed to save CR mapping."}`);
    }
  };

  return (
    <div className="teacher-container">
      <nav className="teacher-navbar">
        <h2 className="teacher-logo">SMS - Teacher</h2>

        <div className="teacher-profile">
          <span>{teacher?.name}</span>
          <button
            type="button"
            className="save-cr-btn"
            onClick={() => {
              logoutAllSessions();
              clearSession("teacher");
              navigate("/teacher-auth");
            }}
            style={{ marginLeft: 12 }}
          >
            Logout
          </button>
          <span className="profile-icon">👤</span>
        </div>
      </nav>

      <div className="teacher-shell">
        <div className="teacher-info-card">
          <h2>{teacher?.name}</h2>
          <p>{teacher?.designation}</p>

          <div className="teacher-info-row" style={{ marginTop: 18 }}>
            <label>
              <input
                type="checkbox"
                checked={Boolean(teacher?.classTeacher)}
                onChange={(e) => {
                  if (!e.target.checked) {
                    setSelectedClass("");
                    setSelectedBranch("");
                  }
                }}
              />
              Class Teacher
            </label>

            <button type="button" onClick={handleUpdate}>Save Class</button>
          </div>

          <select
            value={selectedBranch}
            onChange={(e) => {
              setSelectedBranch(e.target.value);
              setSelectedClass("");
            }}
            style={{ marginTop: 12 }}
          >
            <option value="">Select Branch</option>
            {BRANCH_OPTIONS.map((branch) => (
              <option key={branch} value={branch}>{branch}</option>
            ))}
          </select>

          {selectedBranch && (
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              style={{ marginTop: 12 }}
            >
              <option value="">Select Class</option>
              {classOptions.map((className) => (
                <option key={className} value={className}>{className}</option>
              ))}
            </select>
          )}

          <button type="button" onClick={() => navigate("/teacher-page")} style={{ marginTop: 16 }}>
            Back to Teacher Page
          </button>
        </div>

        <div className="cr-panel" style={{ width: "100%" }}>
          <div className="cr-header">
            <div>
              <p className="section-tag">CR Map</p>
              <h3>{teacherClass || "Select a class"}</h3>
            </div>
            <button type="button" className="save-cr-btn" onClick={handleSaveCRs} disabled={!teacherClass}>
              Save CRs
            </button>
          </div>

          {!teacherClass ? (
            <div className="empty-student-box">Select a class to map class representatives.</div>
          ) : loading ? (
            <p>Loading students...</p>
          ) : (
            <>
              <div className="student-list">
                {students.length === 0 ? (
                  <div className="empty-student-box">No students registered in this class yet.</div>
                ) : (
                  students.map((student) => (
                    <div className="student-cr-card" key={student.id}>
                      <div>
                        <h4>{student.name}</h4>
                        <p>{student.rollNo || "Roll not added"}</p>
                      </div>

                      <label className="cr-toggle">
                        <input
                          type="checkbox"
                          checked={assignedCrUids.includes(student.uid)}
                          onChange={() => toggleCR(student.uid)}
                        />
                        <span>CR</span>
                      </label>
                    </div>
                  ))
                )}
              </div>

              {crMessage && <p className="cr-message">{crMessage}</p>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
