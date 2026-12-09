import React, { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { db } from "../firebase";
import { collection, doc, getDoc, getDocs, updateDoc, addDoc } from "firebase/firestore";
import { createGateScanNotification } from "../services/notificationService";

const stopCameraStream = (streamRef, scanLoopRef) => {
  if (scanLoopRef.current) {
    window.clearTimeout(scanLoopRef.current);
    scanLoopRef.current = null;
  }

  if (streamRef.current) {
    streamRef.current.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }
};

export default function QRScannerFallback() {
  const [status, setStatus] = useState("");
  const [result, setResult] = useState("");
  const [cameraError, setCameraError] = useState("");
  const [scannedText, setScannedText] = useState("");
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const scanLoopRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    const startCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError("Camera is not supported in this browser.");
        setStatus("error");
        setResult("❌ Camera not supported");
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const canvas = canvasRef.current;
        const context = canvas.getContext("2d");

        const tick = () => {
          if (!videoRef.current || videoRef.current.readyState < 2) {
            scanLoopRef.current = window.setTimeout(tick, 100);
            return;
          }

          const { videoWidth, videoHeight } = videoRef.current;
          if (videoWidth && videoHeight) {
            canvas.width = videoWidth;
            canvas.height = videoHeight;
            context.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);

            const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imageData.data, imageData.width, imageData.height);
            if (code) {
              window.clearTimeout(scanLoopRef.current);
              handleScan(code.data);
              return;
            }
          }

          scanLoopRef.current = window.setTimeout(tick, 150);
        };

        tick();
        setCameraError("");
      } catch (err) {
        console.error(err);
        if (!cancelled) {
          setCameraError(err?.message || "Unable to access the camera.");
          setStatus("error");
          setResult("❌ Camera permission denied");
        }
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      stopCameraStream(streamRef, scanLoopRef);
    };
  }, []);

  const handleScan = async (data) => {
    const raw = String(data || "").trim();
    setScannedText(raw);

    if (!raw) {
      setStatus("error");
      setResult("❌ Invalid QR");
      return;
    }

    let id = raw;
    let type = "";

    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        id = parsed.id || parsed.requestId || parsed.docId || raw;
        type = parsed.type || "";
      }
    } catch {
      const match = raw.match(/"id"\s*:\s*"([^"]+)"/i) || raw.match(/"requestId"\s*:\s*"([^"]+)"/i) || raw.match(/"docId"\s*:\s*"([^"]+)"/i);
      if (match) {
        id = match[1];
      }
    }

    const candidates = new Set([
      raw,
      id,
      raw.replace(/^['"]|['"]$/g, ""),
      String(id).replace(/^['"]|['"]$/g, ""),
    ]);

    const collectionNames = type === "namaz"
      ? ["namazPassRequests", "outpassRequests", "lunchPassRequests"]
      : type === "lunch"
        ? ["lunchPassRequests", "outpassRequests", "namazPassRequests"]
        : ["outpassRequests", "lunchPassRequests", "namazPassRequests"];

    for (const collectionName of collectionNames) {
      for (const candidate of candidates) {
        const cleaned = String(candidate || "").trim().replace(/^['"]|['"]$/g, "");
        if (!cleaned) continue;

        try {
          const ref = doc(db, collectionName, cleaned);
          const snap = await getDoc(ref);

          if (snap.exists()) {
            const dataDoc = snap.data();
            const status = dataDoc.status || "unknown";

            if (status !== "approved") {
              setStatus("error");
              setResult(`❌ Not Approved (current state: ${status})`);
              return;
            }

            const today = new Date().toISOString().split("T")[0];
            const lastScannedDate = dataDoc.lastScannedDate || "";

            if (collectionName === "lunchPassRequests" && lastScannedDate === today) {
              setStatus("error");
              setResult("⚠️ Lunch pass already scanned for today");
              return;
            }

            const scanPayload = {
              studentName: dataDoc.name || "Student",
              rollNo: dataDoc.rollNo || "N/A",
              className: dataDoc.class || "",
              branch: dataDoc.branch || dataDoc.class?.split("-")?.[0] || "",
              type: collectionName === "namazPassRequests" ? "Namaz Pass" : collectionName === "lunchPassRequests" ? "Lunch Pass" : "Outpass",
              requestCollection: collectionName,
              requestId: snap.id,
              date: today,
              scannedAt: new Date(),
              status: "used",
            };

            await addDoc(collection(db, "gateScanLogs"), scanPayload);
            await createGateScanNotification({
              studentName: scanPayload.studentName,
              rollNo: scanPayload.rollNo,
              className: scanPayload.className,
              type: scanPayload.type,
              branch: scanPayload.branch,
            });

            await updateDoc(ref, {
              lastScannedDate: today,
              lastScannedAt: new Date(),
              status: "used",
            });

            stopCameraStream(streamRef, scanLoopRef);
            setStatus("success");
            setResult(
              collectionName === "namazPassRequests"
                ? `🕌 Namaz Pass Allowed - ${dataDoc.name}`
                : collectionName === "lunchPassRequests"
                  ? `🍱 Lunch Allowed - ${dataDoc.name}`
                  : `🎫 Outpass Allowed - ${dataDoc.name}`
            );
            return;
          }
        } catch (err) {
          console.error(err);
          setStatus("error");
          setResult(`❌ Firestore error: ${err?.message || "Unknown"}`);
          return;
        }
      }

      try {
        const snapshots = await getDocs(collection(db, collectionName));
        const match = snapshots.docs.find((docSnap) => {
          const data = docSnap.data() || {};
          const docId = docSnap.id;
          return Array.from(candidates).some((candidate) => {
            const cleaned = String(candidate || "").trim().replace(/^['"]|['"]$/g, "");
            if (!cleaned) return false;
            return (
              docId === cleaned ||
              data.id === cleaned ||
              data.requestId === cleaned ||
              data.docId === cleaned ||
              data.uid === cleaned ||
              data.email === cleaned
            );
          });
        });

        if (match) {
          const dataDoc = match.data();
          const status = dataDoc.status || "unknown";

          if (status === "used") {
  setStatus("error");
  setResult("🚫 This outpass has already been used.");
  return;
}

          if (status !== "approved") {
            setStatus("error");
            setResult(`❌ Not Approved (current state: ${status})`);
            return;
          }

          const today = new Date().toISOString().split("T")[0];
          const lastScannedDate = dataDoc.lastScannedDate || "";

          if (collectionName === "lunchPassRequests" && lastScannedDate === today) {
            setStatus("error");
            setResult("⚠️ Lunch pass already scanned for today");
            return;
          }

          const scanPayload = {
            studentName: dataDoc.name || "Student",
            rollNo: dataDoc.rollNo || "N/A",
            className: dataDoc.class || "",
            branch: dataDoc.branch || dataDoc.class?.split("-")?.[0] || "",
            type: collectionName === "namazPassRequests" ? "Namaz Pass" : collectionName === "lunchPassRequests" ? "Lunch Pass" : "Outpass",
            requestCollection: collectionName,
            requestId: match.id,
            date: today,
            scannedAt: new Date(),
            status: "used",
          };

          await addDoc(collection(db, "gateScanLogs"), scanPayload);
          await createGateScanNotification({
            studentName: scanPayload.studentName,
            rollNo: scanPayload.rollNo,
            className: scanPayload.className,
            type: scanPayload.type,
            branch: scanPayload.branch,
          });

          await updateDoc(match.ref, {
            lastScannedDate: today,
            lastScannedAt: new Date(),
            status: "used",
          });

          stopCameraStream(streamRef, scanLoopRef);
          setStatus("success");
          setResult(
            collectionName === "namazPassRequests"
              ? `🕌 Namaz Pass Allowed - ${dataDoc.name}`
              : collectionName === "lunchPassRequests"
                ? `🍱 Lunch Allowed - ${dataDoc.name}`
                : `🎫 Outpass Allowed - ${dataDoc.name}`
          );
          return;
        }
      } catch (err) {
        console.error(err);
        setStatus("error");
        setResult(`❌ Firestore error: ${err?.message || "Unknown"}`);
        return;
      }
    }

    setStatus("error");
    setResult("❌ Invalid QR: no matching request found in Firestore");
  };

  return (
    <div className="scanner-container">
      <div className="scanner-card">
        <h2>🎫 Gate QR Scanner</h2>
        {cameraError && <p className="scan-result error">{cameraError}</p>}
        <video ref={videoRef} autoPlay playsInline muted style={{ width: "100%", borderRadius: 10, background: "#000" }} />
        <canvas ref={canvasRef} style={{ display: "none" }} />
        {result && <div className={`scan-result ${status}`}>{result}</div>}
      </div>
    </div>
  );
}
