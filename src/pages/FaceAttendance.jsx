import React, { useEffect, useRef, useState } from "react";
import * as faceapi from "face-api.js";

import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, db } from "../firebase";

export default function FaceAttendance() {
  const videoRef = useRef();
  const [message, setMessage] = useState("");

  useEffect(() => {
    loadModels();
  }, []);

  const loadModels = async () => {
    const MODEL_URL = "/models";

    await faceapi.nets.tinyFaceDetector.loadFromUri(`${MODEL_URL}/tiny_face_detector`);
    await faceapi.nets.faceLandmark68Net.loadFromUri(`${MODEL_URL}/face_landmark_68`);
    await faceapi.nets.faceRecognitionNet.loadFromUri(`${MODEL_URL}/face_recognition`);

    startVideo();
  };

  const startVideo = () => {
    navigator.mediaDevices.getUserMedia({ video: true })
      .then((stream) => {
        videoRef.current.srcObject = stream;
      });
  };

  const getToday = () => new Date().toISOString().split("T")[0];

  const verifyFace = async () => {
    const uid = auth.currentUser.uid;

    const studentRef = doc(db, "students", uid);
    const snap = await getDoc(studentRef);

    if (!snap.exists()) return;

    const data = snap.data();

    const live = await faceapi
      .detectSingleFace(videoRef.current, new faceapi.TinyFaceDetectorOptions())
      .withFaceLandmarks()
      .withFaceDescriptor();

    if (!live) return;

    const distance = faceapi.euclideanDistance(
      live.descriptor,
      new Float32Array(data.faceDescriptor)
    );


     const studentName = localStorage.getItem("studentName");
  const studentEmail = localStorage.getItem("studentEmail");
const className = localStorage.getItem("className");
    if (distance > 0.4) return;

    const today = getToday();
    const id = `${uid}_${today}`;

    const ref = doc(db, "attendance", id);
    const exist = await getDoc(ref);

    if (exist.exists()) return;

    await setDoc(ref, {
      uid,
      name: studentName || "Unknown",
      class: studentEmail || "Unknown", // 🔥 MUST
      date: today,
      status: "present",
      createdAt: new Date()
    });

    setMessage("✅ Attendance Marked");
  };

  return (
    <div style={{ textAlign: "center", marginTop: "20px" }}>
      <h2>Facial Attendance</h2>

      <video ref={videoRef} autoPlay muted width="400" height="300" />

      <br />

      <button onClick={verifyFace}>Mark Attendance</button>

      <p>{message}</p>
    </div>
  );
}