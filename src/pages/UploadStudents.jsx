import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import * as XLSX from "xlsx";
import "../styles/uploadStudents.css";

// 🔥 Firebase imports
import { auth, db } from "../firebase";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";

const normalizeStudentRow = (student = {}) => {
  const classValue = [
    student.class,
    student.className,
    student.Class,
    student["Class Name"],
    student["class"],
    student["className"],
  ].find((value) => value !== undefined && value !== null && String(value).trim() !== "");

  const branchValue = [
    student.branch,
    student.department,
    student.Department,
    student["Branch"],
    student["branch"],
    student["Department"],
  ].find((value) => value !== undefined && value !== null && String(value).trim() !== "");

  const cleanText = (value) => {
    if (value === undefined || value === null) return "";
    return String(value).trim();
  };

  return {
    uid: cleanText(student.uid),
    name: cleanText(student.name),
    rollNo: cleanText(student.rollNo),
    class: cleanText(classValue || student.class || ""),
    year: cleanText(student.year),
    email: cleanText(student.email),
    password: cleanText(student.password),
    studentphone: cleanText(student.studentphone),
    parentphone: cleanText(student.parentphone),
  };
};

export default function UploadStudents() {
  const navigate = useNavigate();
  const [fileName, setFileName] = useState("Choose Excel File");
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  // 📂 Handle Excel File
  const handleFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setFileName(file.name);

    const reader = new FileReader();

    reader.onload = (evt) => {
      const binaryStr = evt.target.result;
      const workbook = XLSX.read(binaryStr, { type: "binary" });

      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];

      const jsonData = XLSX.utils.sheet_to_json(sheet);

      setStudents(jsonData);
      setMessage(`Loaded ${jsonData.length} students`);
      console.log(jsonData);
    };

    reader.readAsBinaryString(file);
  };

  // 🚀 Upload to Firebase
  const uploadToFirebase = async () => {
    if (students.length === 0) {
      alert("Please upload an Excel file first");
      return;
    }

    setLoading(true);
    setMessage("Uploading...");

    let successCount = 0;
    let errorCount = 0;

    for (let student of students) {
      try {
        const normalizedStudent = normalizeStudentRow(student);

        if (!normalizedStudent.email || !normalizedStudent.password) {
          throw new Error("Student email and password are required");
        }

        // 🔐 Create Auth User
        const userCred = await createUserWithEmailAndPassword(
          auth,
          normalizedStudent.email,
          normalizedStudent.password
        );

        const firestoreStudent = {
          uid: userCred.user.uid,
          name: normalizedStudent.name,
          rollNo: normalizedStudent.rollNo,
          class: normalizedStudent.class || "",
          year: normalizedStudent.year || "",
          email: normalizedStudent.email,
          studentphone: normalizedStudent.studentphone || "",
          parentphone: normalizedStudent.parentphone || "",
        };

        // 📦 Store in Firestore
        await setDoc(doc(db, "students", userCred.user.uid), firestoreStudent);

        successCount++;

        // ⏳ Delay to avoid Firebase limit
        await new Promise((resolve) => setTimeout(resolve, 200));

      } catch (error) {
        console.log("Error:", error.message);
        errorCount++;
      }
    }

    setLoading(false);
    setMessage(`✅ Uploaded: ${successCount}, ❌ Errors: ${errorCount}`);
  };

  return (
    <div className="upload-container">
      <div className="upload-card">
        <h2>Upload Students</h2>

        {/* File Input */}
        <label className="file-input">
          <span className="file-text">{fileName}</span>
          <input type="file" accept=".xlsx, .xls" onChange={handleFile} />
        </label>

        {/* Upload Button */}
        <button
          className="upload-btn"
          onClick={uploadToFirebase}
          disabled={loading}
        >
          {loading ? "Uploading..." : "Upload to Firebase"}
        </button>

        <button
          className="secondary-btn"
          type="button"
          onClick={() => navigate("/add-student-manual")}
        >
          Add Student Manually
        </button>

        {/* Message */}
        {message && <p className="success-msg">{message}</p>}
      </div>
    </div>
  );
}