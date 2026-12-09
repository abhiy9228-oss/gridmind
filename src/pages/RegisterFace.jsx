import React, { useEffect, useRef, useState } from "react";
import * as faceapi from "face-api.js";
import { doc, setDoc } from "firebase/firestore";
import { auth, db } from "../firebase";

export default function RegisterFace() {
  const videoRef = useRef();
  const [message, setMessage] = useState("");

  const student = JSON.parse(localStorage.getItem("student")) || {};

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

  const captureFace = async () => {
    const detection = await faceapi
      .detectSingleFace(videoRef.current, new faceapi.TinyFaceDetectorOptions())
      .withFaceLandmarks()
      .withFaceDescriptor();

    if (!detection) {
      setMessage("❌ No face detected");
      return;
    }

    const descriptor = Array.from(detection.descriptor);

    try {
      const uid = auth.currentUser.uid;

      await setDoc(doc(db, "students", uid), {
        uid: uid,
        name: student.name,
        class: student.class,
        email: student.email,
        faceDescriptor: descriptor
      }, { merge: true });

      setMessage("✅ Face Registered Successfully");

    } catch (err) {
      console.log(err);
      setMessage("❌ Error saving face");
    }
  };

  return (
    <div style={{ textAlign: "center", marginTop: "20px" }}>
      <h2>Register Face</h2>

      <video ref={videoRef} autoPlay muted width="400" height="300" />

      <br />

      <button onClick={captureFace}>Capture Face</button>

      <p>{message}</p>
    </div>
  );
}