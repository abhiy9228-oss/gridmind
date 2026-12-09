import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import "../styles/addStudentManual.css";

import { auth, db } from "../firebase";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { BRANCH_OPTIONS, getClassOptionsForBranch } from "../constants/classOptions";

const initialForm = {
  name: "",
  designation: "",
  branch: "",
  isClassTeacher: false,
  classTeacher: "",
  email: "",
  password: "",
};

export default function AddTeacherManual() {
  const [formData, setFormData] = useState(initialForm);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const navigate = useNavigate();

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    if (name === "branch") {
      setFormData((prev) => ({ ...prev, branch: value, classTeacher: "" }));
      if (message) setMessage("");
      return;
    }

    if (name === "isClassTeacher") {
      setFormData((prev) => ({
        ...prev,
        isClassTeacher: checked,
        classTeacher: checked ? prev.classTeacher : "",
      }));
      if (message) setMessage("");
      return;
    }

    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
    if (message) setMessage("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const { name, designation, branch, isClassTeacher, classTeacher, email, password } = formData;

    if (!name || !designation || !branch || !email || !password) {
      setMessage("Please fill in all required fields.");
      return;
    }

    if (isClassTeacher && !classTeacher) {
      setMessage("Please select the class section for the class teacher.");
      return;
    }

    setLoading(true);
    setMessage("Creating teacher...");

    try {
      const userCred = await createUserWithEmailAndPassword(auth, email, password);
      const normalizedBranch = String(branch).trim().toLowerCase();
      const classValue = isClassTeacher ? classTeacher : "";

      await setDoc(doc(db, "teachers", userCred.user.uid), {
        uid: userCred.user.uid,
        name,
        designation,
        branch: normalizedBranch,
        department: normalizedBranch,
        branchHod: normalizedBranch,
        classTeacher: classValue,
        class: classValue,
        isClassTeacher,
        email: email.toLowerCase(),
        role: "teacher",
      });

      setMessage("Teacher added successfully.");
      setFormData(initialForm);
    } catch (error) {
      console.error("Manual teacher create failed:", {
        email,
        branch,
        isClassTeacher,
        classTeacher,
        code: error?.code,
        message: error?.message,
        fullError: error,
      });

      if (error.code === "auth/admin-restricted-operation") {
        setMessage("Firebase Email/Password sign-in is disabled. Enable it in Firebase Console → Authentication → Sign-in method.");
      } else if (error.code === "auth/email-already-in-use") {
        setMessage(`Email already in use: ${email}. Try another email or reset the password.`);
      } else if (error.code === "auth/weak-password") {
        setMessage("Password is too weak. Use at least 6 characters.");
      } else {
        setMessage(`Teacher add failed: ${error?.code || "UNKNOWN_ERROR"} - ${error?.message || "Unknown error"}`);
      }
    } finally {
      setLoading(false);
    }
  };

  const classOptions = getClassOptionsForBranch(formData.branch);

  return (
    <div className="upload-container">
      <div className="upload-card">
        <h2>Add Teacher Manually</h2>
        <p className="helper-text">Select the teacher branch. Class teacher selection is optional and only shown if needed.</p>

        <form onSubmit={handleSubmit} className="manual-form">
          <input
            type="text"
            name="name"
            placeholder="Teacher Name"
            value={formData.name}
            onChange={handleChange}
          />

          <input
            type="text"
            name="designation"
            placeholder="Designation"
            value={formData.designation}
            onChange={handleChange}
          />

          <select name="branch" value={formData.branch} onChange={handleChange}>
            <option value="">Select Branch</option>
            {BRANCH_OPTIONS.map((branch) => (
              <option key={branch} value={branch}>{branch}</option>
            ))}
          </select>

          <label className="checkbox-row" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <input
              type="checkbox"
              name="isClassTeacher"
              checked={formData.isClassTeacher}
              onChange={handleChange}
            />
            Is this teacher a class teacher?
          </label>

          {formData.branch && formData.isClassTeacher && (
            <select name="classTeacher" value={formData.classTeacher} onChange={handleChange}>
              <option value="">Select Class Section</option>
              {classOptions.map((className) => (
                <option key={className} value={className}>{className}</option>
              ))}
            </select>
          )}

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

          <button className="upload-btn" type="submit" disabled={loading}>
            {loading ? "Creating..." : "Add Teacher"}
          </button>
        </form>

        <button className="secondary-btn" type="button" onClick={() => navigate("/upload-teacher-data")}>
          Back to Excel Upload
        </button>

        {message && <p className={`success-msg ${message.includes("Please") || message.includes("Failed") ? "error-msg" : ""}`}>{message}</p>}
      </div>
    </div>
  );
}
