import { addDoc, collection, doc, getDocs, query, updateDoc, where } from "firebase/firestore";
import { db } from "../firebase";

const emitRealtimeNotification = ({ role, title, body, requestType, requestId }) => {
  if (typeof window === "undefined") return;

  const payload = {
    role,
    title,
    body,
    requestType,
    requestId,
    timestamp: Date.now(),
  };

  window.dispatchEvent(new CustomEvent("campus-notification", { detail: payload }));

  if ("Notification" in window && Notification.permission === "granted") {
    new Notification(title, {
      body,
      icon: "/icons.svg",
    });
  }
};

const toDisplayType = (requestType = "request") => {
  const normalized = String(requestType || "request").trim().toLowerCase();

  if (normalized.includes("lunch")) return "lunch pass";
  if (normalized.includes("namaz")) return "namaz pass";
  if (normalized.includes("outpass")) return "outpass";
  return "request";
};

const toTimestamp = (value) => {
  if (!value) return 0;
  if (typeof value?.toDate === "function") return value.toDate().getTime();
  if (value instanceof Date) return value.getTime();
  return new Date(value).getTime();
};

export async function createTeacherNotification({
  requestType,
  requestId,
  studentName,
  className,
  requestCollection,
}) {
  const classValue = String(className || "").trim();
  if (!classValue) return [];

  const teacherQuery = query(collection(db, "teachers"), where("classTeacher", "==", classValue));
  const teacherSnapshot = await getDocs(teacherQuery);
  if (teacherSnapshot.empty) return [];

  const label = toDisplayType(requestType);
  const operations = teacherSnapshot.docs.map(async (teacherDoc) => {
    const teacherData = teacherDoc.data() || {};
    const docRef = await addDoc(collection(db, "notifications"), {
      type: requestType,
      requestId: requestId || teacherDoc.id,
      requestCollection: requestCollection || "",
      studentName: studentName || "Student",
      className: classValue,
      recipientRole: "teacher",
      recipientClass: classValue,
      recipientTeacherUid: teacherData.uid || "",
      recipientTeacherId: teacherDoc.id,
      message: `${studentName || "A student"} submitted a ${label} request for ${classValue}.`,
      status: "unread",
      createdAt: new Date(),
      meta: {
        branch: String(teacherData.branch || teacherData.department || "").trim(),
      },
    });

    emitRealtimeNotification({
      role: "teacher",
      title: `${label} request received`,
      body: `${studentName || "A student"} submitted a ${label} request for ${classValue}.`,
      requestType,
      requestId: docRef.id,
    });

    return docRef;
  });

  return Promise.all(operations);
}

export async function createHodNotification({
  requestType,
  requestId,
  studentName,
  className,
  branchName,
  requestCollection,
}) {
  const branchValue = String(branchName || "").trim();
  if (!branchValue) return null;

  const label = toDisplayType(requestType);
  const docRef = await addDoc(collection(db, "notifications"), {
    type: `${requestType}-pending-hod`,
    requestId: requestId || "",
    requestCollection: requestCollection || "",
    studentName: studentName || "Student",
    className: className || "",
    recipientRole: "hod",
    recipientBranch: branchValue.toLowerCase(),
    message: `${studentName || "A student"}'s ${label} request was approved by the class teacher and is waiting for HOD approval.`,
    status: "unread",
    createdAt: new Date(),
  });

  emitRealtimeNotification({
    role: "hod",
    title: `${label} approval needed`,
    body: `${studentName || "A student"}'s ${label} request is waiting for HOD approval.`,
    requestType,
    requestId: docRef.id,
  });

  return docRef;
}

export async function createStudentNotification({
  requestType,
  requestId,
  studentUid,
  studentName,
  className,
  requestCollection,
  message,
  status = "updated",
}) {
  const studentId = String(studentUid || "").trim();
  if (!studentId) return null;

  const docRef = await addDoc(collection(db, "notifications"), {
    type: `${requestType || "request"}-${status}`,
    requestId: requestId || "",
    requestCollection: requestCollection || "",
    studentName: studentName || "Student",
    className: className || "",
    recipientRole: "student",
    recipientStudentUid: studentId,
    message: message || `${studentName || "Your request"} has a status update.`,
    status: "unread",
    createdAt: new Date(),
  });

  emitRealtimeNotification({
    role: "student",
    title: "Campus update",
    body: message || `${studentName || "Your request"} has a status update.`,
    requestType,
    requestId: docRef.id,
  });

  if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
    new Notification("Campus update", {
      body: message || `${studentName || "Your request"} has a status update.`,
      icon: "/icons.svg",
    });
  }

  return docRef;
}

export async function fetchStudentNotifications(studentUid = "") {
  const studentId = String(studentUid || "").trim();
  if (!studentId) return [];

  const q = query(
    collection(db, "notifications"),
    where("recipientRole", "==", "student"),
    where("recipientStudentUid", "==", studentId)
  );

  const snapshot = await getDocs(q);
  return snapshot.docs
    .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
    .sort((a, b) => toTimestamp(b.createdAt) - toTimestamp(a.createdAt));
}

export async function markStudentNotificationRead(notificationId) {
  if (!notificationId) return null;

  const ref = doc(db, "notifications", notificationId);
  await updateDoc(ref, {
    status: "read",
    readAt: new Date(),
  });

  return true;
}

export async function createEventReleaseNotification({ eventName, eventId, branches = [] }) {
  const validBranches = Array.from(
    new Set((branches || []).map((branch) => String(branch || "").trim()).filter(Boolean))
  );

  if (!validBranches.length) return [];

  const operations = validBranches.map(async (branch) => {
    const docRef = await addDoc(collection(db, "notifications"), {
      type: "event-release",
      requestId: eventId || "",
      requestCollection: "events",
      studentName: "Admin",
      className: "",
      recipientRole: "hod",
      recipientBranch: String(branch || "").trim().toLowerCase(),
      message: `New event released: ${eventName || "Event"} for ${branch}.`,
      status: "unread",
      createdAt: new Date(),
    });

    emitRealtimeNotification({
      role: "hod",
      title: "New event released",
      body: `${eventName || "Event"} is now open for ${branch}.`,
      requestType: "event-release",
      requestId: docRef.id,
    });

    return docRef;
  });

  return Promise.all(operations);
}

export async function createGateScanNotification({ studentName, rollNo, className, type, branch }) {
  const branchValue = String(branch || "").trim();
  if (!branchValue) return null;

  const label = String(type || "pass").trim();
  const docRef = await addDoc(collection(db, "notifications"), {
    type: "gate-scan",
    requestId: "",
    requestCollection: "gateScanLogs",
    studentName: studentName || "Student",
    className: className || "",
    recipientRole: "hod",
    recipientBranch: branchValue.toLowerCase(),
    message: `${studentName || "A student"} (${rollNo || "N/A"}) scanned a ${label.toLowerCase()} at the gate for ${className || "the campus"}.`,
    status: "unread",
    createdAt: new Date(),
  });

  emitRealtimeNotification({
    role: "hod",
    title: "Gate scan recorded",
    body: `${studentName || "A student"} scanned a ${label.toLowerCase()} at the gate.`,
    requestType: "gate-scan",
    requestId: docRef.id,
  });

  return docRef;
}

export async function fetchTeacherNotifications(teacherClass = "") {
  const classValue = String(teacherClass || "").trim();
  if (!classValue) return [];

  const q = query(
    collection(db, "notifications"),
    where("recipientRole", "==", "teacher"),
    where("recipientClass", "==", classValue)
  );

  const snapshot = await getDocs(q);
  return snapshot.docs
    .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
    .sort((a, b) => toTimestamp(b.createdAt) - toTimestamp(a.createdAt));
}

export async function fetchHodNotifications(branches = []) {
  const validBranches = Array.from(
    new Set((branches || []).map((branch) => String(branch || "").trim().toLowerCase()).filter(Boolean))
  );

  if (!validBranches.length) return [];

  const q = query(
    collection(db, "notifications"),
    where("recipientRole", "==", "hod"),
    where("recipientBranch", "in", validBranches)
  );

  const snapshot = await getDocs(q);
  return snapshot.docs
    .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
    .sort((a, b) => toTimestamp(b.createdAt) - toTimestamp(a.createdAt));
}

export async function markNotificationRead(notificationId) {
  if (!notificationId) return null;

  const ref = doc(db, "notifications", notificationId);
  await updateDoc(ref, {
    status: "read",
    readAt: new Date(),
  });

  return true;
}
