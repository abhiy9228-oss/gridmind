import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import "../styles/addStudentManual.css";

import { auth, db } from "../firebase";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";

const initialForm = {
  name: "",
  rollNo: "",
  className: "",
  year: "",
  email: "",
  password: "",
  studentphone:"",
  parentphone:""
};

export default function AddStudentManual() {
  const [formData, setFormData] = useState(initialForm);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const navigate = useNavigate();

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (message) setMessage("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const { name, rollNo, className, year, email, password } = formData;

    if (!name || !rollNo || !className || !year || !email || !password) {
      setMessage("Please fill in all fields.");
      return;
    }

    const cleanedClass = String(className || "").trim();
    const cleanedName = String(name || "").trim();
    const cleanedRollNo = String(rollNo || "").trim();
    const cleanedYear = String(year || "").trim();
    const cleanedEmail = String(email || "").trim();
    const cleanedPassword = String(password || "").trim();

    setLoading(true);
    setMessage("Creating student...");

    try {
      const userCred = await createUserWithEmailAndPassword(auth, cleanedEmail, cleanedPassword);

      await setDoc(doc(db, "students", userCred.user.uid), {
        uid: userCred.user.uid,
        name: cleanedName,
        rollNo: cleanedRollNo,
        class: cleanedClass || "",
        year: cleanedYear,
        email: cleanedEmail,
        branch: "",
        studentphone: String(formData.studentphone ?? "").trim(),
        parentphone: String(formData.parentphone ?? "").trim(),
      });

      setMessage("Student added successfully.");
      setFormData(initialForm);
    } catch (error) {
      if (error.code === "auth/admin-restricted-operation") {
        setMessage("Firebase Email/Password sign-in is disabled. Enable it in Firebase Console → Authentication → Sign-in method.");
      } else {
        setMessage(error.message || "Failed to add student.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="upload-container">
      <div className="upload-card">
        <h2>Add Student Manually</h2>
        <p className="helper-text">Create one student record without uploading an Excel sheet.</p>

        <form onSubmit={handleSubmit} className="manual-form">
          <input
            type="text"
            name="name"
            placeholder="Student Name"
            value={formData.name}
            onChange={handleChange}
          />

          <input
            type="text"
            name="rollNo"
            placeholder="Roll Number"
            value={formData.rollNo}
            onChange={handleChange}
          />

          <input
            type="text"
            name="className"
            placeholder="Class like cse-a, ece-b, aids-a"
            value={formData.className}
            onChange={handleChange}
          />

          <input
            type="text"
            name="year"
            placeholder="Year"
            value={formData.year}
            onChange={handleChange}
          />

          <input
            type="email"
            name="email"
            placeholder="Email"
            value={formData.email}
            onChange={handleChange}
          />

          <input
            type="password"
            name="password"
            placeholder="Password"
            value={formData.password}
            onChange={handleChange}
          />


           <input
            type="number"
            name="studentphone"
            placeholder="student_phone_num"
            value={formData.studentphone}
            onChange={handleChange}
          />

          <input
            type="number"
            name="parentphone"
            placeholder="parent_phone_num"
            value={formData.parentphone}
            onChange={handleChange}
          />


          <button className="upload-btn" type="submit" disabled={loading}>
            {loading ? "Creating..." : "Add Student"}
          </button>
        </form>

        <button className="secondary-btn" type="button" onClick={() => navigate("/upload-student-data")}>
          Back to Excel Upload
        </button>

        {message && <p className={`success-msg ${message.includes("Please") || message.includes("Failed") ? "error-msg" : ""}`}>{message}</p>}
      </div>
    </div>
  );
}
