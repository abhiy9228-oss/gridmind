import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import * as XLSX from "xlsx";
import "../styles/uploadStudents.css";

import { auth, db } from "../firebase";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";

const normalizeTeacherRow = (row = {}) => {
  const getValue = (...keys) => {
    for (const key of keys) {
      if (row[key] !== undefined && row[key] !== null && String(row[key]).trim() !== "") {
        return row[key];
      }
    }
    return "";
  };

  const branch = String(getValue("branch", "department", "Branch", "Department", "branchName") || "")
    .trim()
    .toLowerCase();

  const rawClassTeacher = getValue("classTeacher", "class", "Class Teacher", "Class Teacher Section", "Class", "classTeacherSection");
  const isClassTeacher = (() => {
    const value = getValue("isClassTeacher", "is_class_teacher", "IsClassTeacher", "Class Teacher", "classTeacher");
    if (typeof value === "boolean") return value;
    if (typeof value === "number") return value === 1;
    const text = String(value).trim().toLowerCase();
    return ["yes", "true", "1", "y", "class teacher"].includes(text);
  })();

  return {
    name: String(getValue("name", "teacherName", "fullName", "Teacher Name", "Full Name") || "").trim(),
    designation: String(getValue("designation", "role", "Designation", "Position") || "Teacher").trim(),
    branch,
    email: String(getValue("email", "teacherEmail", "Email") || "").trim().toLowerCase(),
    password: String(getValue("password", "pass", "Password") || "").trim(),
    classTeacher: String(rawClassTeacher || "").trim(),
    isClassTeacher,
  };
};

export default function UploadTeachers() {
  const navigate = useNavigate();
  const [fileName, setFileName] = useState("Choose Excel File");
  const [teachers, setTeachers] = useState([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setFileName(file.name);

    try {
      const reader = new FileReader();

      reader.onload = (evt) => {
        try {
          const binaryStr = evt.target.result;
          const workbook = XLSX.read(binaryStr, { type: "binary" });
          const sheet = workbook.Sheets[workbook.SheetNames[0]];
          const data = XLSX.utils.sheet_to_json(sheet);
          const normalized = data
            .map((row) => normalizeTeacherRow(row))
            .filter((teacher) => teacher.name || teacher.email || teacher.branch);

          setTeachers(normalized);
          setMessage(`Loaded ${normalized.length} teacher records`);
        } catch (err) {
          console.error("Excel parse error:", err);
          setMessage(`Excel parse failed: ${err?.message || "Unknown file format error"}`);
        }
      };

      reader.onerror = (err) => {
        console.error("File read error:", err);
        setMessage("File read failed. Please upload a valid XLSX or XLS file.");
      };

      reader.readAsBinaryString(file);
    } catch (err) {
      console.error("handleFile failed:", err);
      setMessage(`Failed to read file: ${err?.message || "Unknown error"}`);
    }
  };

  const uploadToFirebase = async () => {
    if (teachers.length === 0) {
      alert("Upload Excel first");
      return;
    }

    setLoading(true);
    setMessage("Uploading teachers...");

    let success = 0;
    let error = 0;
    const errorDetails = [];

    for (const [index, teacher] of teachers.entries()) {
      if (!teacher.name || !teacher.branch || !teacher.email || !teacher.password) {
        error++;
        errorDetails.push(`Row ${index + 1}: missing name/branch/email/password`);
        continue;
      }

      try {
        const userCred = await createUserWithEmailAndPassword(auth, teacher.email, teacher.password);
        const classTeacherName = teacher.isClassTeacher ? (teacher.classTeacher || "") : "";

        await setDoc(doc(db, "teachers", userCred.user.uid), {
          uid: userCred.user.uid,
          name: teacher.name,
          designation: teacher.designation || "Teacher",
          branch: teacher.branch,
          department: teacher.branch,
          branchHod: teacher.branch,
          classTeacher: classTeacherName,
          class: classTeacherName,
          isClassTeacher: teacher.isClassTeacher,
          email: teacher.email,
          role: "teacher",
          createdAt: new Date().toISOString(),
        });

        success++;
        await new Promise((res) => setTimeout(res, 200));
      } catch (err) {
        console.error("Teacher upload failed:", { teacher, error: err, code: err?.code, message: err?.message });
        error++;
        errorDetails.push(`Row ${index + 1}: ${err?.code || "UNKNOWN_ERROR"} - ${err?.message || "Unknown error"}`);
      }
    }

    setLoading(false);
    setMessage(
      errorDetails.length > 0
        ? `✅ ${success} added, ❌ ${error} errors. Details: ${errorDetails.slice(0, 5).join(" | ")}${errorDetails.length > 5 ? " ..." : ""}`
        : `✅ ${success} added, ❌ ${error} errors`
    );
  };

  return (
    <div className="upload-container">
      <div className="upload-card">
        <h2>Upload Teachers</h2>
        <p className="helper-text">
          Excel format: Name, Designation, Branch, Email, Password, IsClassTeacher, ClassTeacherSection(optional)
        </p>

        <label className="file-input">
          <span className="file-text">{fileName}</span>
          <input type="file" accept=".xlsx, .xls" onChange={handleFile} />
        </label>

        <button className="upload-btn" onClick={uploadToFirebase} disabled={loading}>
          {loading ? "Uploading..." : "Upload Teachers"}
        </button>

        <button className="secondary-btn" type="button" onClick={() => navigate("/add-teacher-manual")}>
          Add Teacher Manually
        </button>

        {message && <p className="success-msg">{message}</p>}
      </div>
    </div>
  );
}