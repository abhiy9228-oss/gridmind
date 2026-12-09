import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "../firebase";

const eventsRef = collection(db, "events");
const registrationsRef = collection(db, "eventRegistrations");
const repsRef = collection(db, "classRepresentatives");
const paymentsRef = collection(db, "paymentTransactions");
const classBoardRef = collection(db, "eventClassBoards");

export const hasEventDatePassed = (dateValue, now = new Date()) => {
  const dateString = String(dateValue || "").trim();
  if (!dateString) return false;

  const dateOnlyMatch = /^(\d{4}-\d{2}-\d{2})$/.exec(dateString);
  const eventDate = new Date(dateOnlyMatch ? `${dateOnlyMatch[1]}T23:59:59.999` : dateString);
  return !Number.isNaN(eventDate.getTime()) && eventDate < now;
};

const buildEventClassBoardId = (eventId, className) => `${String(eventId || "").trim()}__${String(className || "").trim()}`;

const buildClassBoardTotals = (students = []) => {
  const totalAmount = students.reduce((sum, student) => sum + Number(student.entryFee || 0), 0);
  const collectedAmount = students
    .filter((student) => String(student.paymentStatus || "").toLowerCase() === "paid")
    .reduce((sum, student) => sum + Number(student.entryFee || 0), 0);

  return {
    totalAmount,
    collectedAmount,
    pendingAmount: totalAmount - collectedAmount,
  };
};

const syncEventClassBoard = async ({
  eventId,
  eventName,
  eventDate,
  className,
  student,
}) => {
  if (!eventId || !className) return;

  const boardId = buildEventClassBoardId(eventId, className);
  const boardDocRef = doc(classBoardRef, boardId);
  const boardSnap = await getDoc(boardDocRef);
  const currentStudents = Array.isArray(boardSnap.data()?.students) ? boardSnap.data().students : [];

  const existingIndex = currentStudents.findIndex((item) => {
    const sameRegistrationId = student.registrationId && item.registrationId === student.registrationId;
    const sameStudentAndSubEvent = !student.registrationId && item.studentUid === student.studentUid && item.subEventId === student.subEventId;
    return sameRegistrationId || sameStudentAndSubEvent;
  });

  const nextStudent = {
    id: student.registrationId || `${String(student.studentUid || "").trim()}-${String(student.subEventId || "main-event").trim()}`,
    registrationId: student.registrationId || "",
    studentUid: String(student.studentUid || ""),
    studentName: student.studentName || "",
    subEventId: student.subEventId || "main-event",
    subEventTitle: student.subEventTitle || "Main Event",
    entryFee: Number(student.entryFee || 0),
    paymentStatus: String(student.paymentStatus || "Pending"),
    registrationStatus: String(student.registrationStatus || "Registered"),
  };

  let students = [...currentStudents];
  if (existingIndex >= 0) {
    students[existingIndex] = { ...students[existingIndex], ...nextStudent };
  } else {
    students = [...students, nextStudent];
  }

  const totals = buildClassBoardTotals(students);

  await setDoc(boardDocRef, {
    boardId,
    eventId,
    eventName: eventName || "",
    eventDate: eventDate || "",
    className,
    students,
    ...totals,
    updatedAt: serverTimestamp(),
    createdAt: boardSnap.exists() ? boardSnap.data().createdAt || serverTimestamp() : serverTimestamp(),
  }, { merge: true });
};

const removeStudentFromClassBoard = async ({ eventId, className, registrationId, studentUid, subEventId }) => {
  if (!eventId || !className) return;

  const boardId = buildEventClassBoardId(eventId, className);
  const boardDocRef = doc(classBoardRef, boardId);
  const boardSnap = await getDoc(boardDocRef);

  if (!boardSnap.exists()) return;

  const students = (boardSnap.data()?.students || []).filter((student) => {
    if (registrationId) return student.registrationId !== registrationId;
    return !(student.studentUid === studentUid && student.subEventId === subEventId);
  });

  const totals = buildClassBoardTotals(students);

  await setDoc(boardDocRef, {
    boardId,
    eventId,
    eventName: boardSnap.data()?.eventName || "",
    eventDate: boardSnap.data()?.eventDate || "",
    className,
    students,
    ...totals,
    updatedAt: serverTimestamp(),
  }, { merge: true });
};

const getStudentProfile = () => {
  try {
    return JSON.parse(localStorage.getItem("student") || "null");
  } catch {
    return null;
  }
};

const getTeacherProfile = () => {
  try {
    return JSON.parse(localStorage.getItem("teacher") || "null");
  } catch {
    return null;
  }
};

const normalizeBranchApprovals = (eventData = {}) => {
  const targetBranches = Array.isArray(eventData.targetBranches)
    ? eventData.targetBranches
        .map((branch) => String(branch || "").trim())
        .filter(Boolean)
    : [];

  const fromApprovals = Array.isArray(eventData.branchApprovals)
    ? eventData.branchApprovals.map((item) => ({
        branch: String(item?.branch || "").trim(),
        status: String(item?.status || "pending").trim().toLowerCase() || "pending",
        approvedBy: item?.approvedBy || "",
        rejectionReason: item?.rejectionReason || item?.approvalReason || "",
        approvedAt: item?.approvedAt || null,
      }))
    : [];

  const uniqueBranches = Array.from(new Set([...targetBranches, ...fromApprovals.map((item) => item.branch).filter(Boolean)]));

  const finalApprovals = uniqueBranches.map((branch) => {
    const current = fromApprovals.find((item) => String(item.branch).toLowerCase() === String(branch).toLowerCase());
    return {
      branch,
      status: current?.status || "pending",
      approvedBy: current?.approvedBy || "",
      rejectionReason: current?.rejectionReason || "",
      approvedAt: current?.approvedAt || null,
    };
  });

  return {
    targetBranches: uniqueBranches,
    branchApprovals: finalApprovals,
    approvedBranches: finalApprovals
      .filter((item) => item.status === "approved")
      .map((item) => item.branch),
  };
};

const normalizeEventRecord = (eventData = {}) => {
  const subEvents = Array.isArray(eventData.subEvents)
    ? eventData.subEvents
        .filter((item) => item && (item.title || item.date || item.entryFee))
        .map((item) => ({
          id: item.id || (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`),
          title: item.title || "",
          date: item.date || "",
          entryFee: Number(item.entryFee || 0),
        }))
    : [];

  const primaryDate = subEvents[0]?.date || eventData.eventDate || "";
  const primaryFee = Number(subEvents[0]?.entryFee || eventData.entryFee || 0);
  const resolvedStatus = eventData.status || "Draft";
  const branchInfo = normalizeBranchApprovals(eventData);

  return {
    ...eventData,
    ...branchInfo,
    subEvents,
    eventDate: primaryDate,
    entryFee: primaryFee,
    status: resolvedStatus,
    isPublished: Boolean(eventData.isPublished || ["Published", "Registration Open"].includes(resolvedStatus)),
  };
};

export const getStudentBranch = (student = {}) => {
  const className = String(student.class || "").trim();
  const branch = String(student.branch || student.department || className.split("-")[0] || "").trim().toLowerCase();
  return branch;
};

export async function createEvent(eventData) {
  if (!eventData || !eventData.name) {
    throw new Error("Event name is required");
  }

  const normalized = normalizeEventRecord(eventData);

  const payload = {
    ...normalized,
    targetBranches: Array.from(new Set((eventData.targetBranches || normalized.targetBranches || []).map((branch) => String(branch || "").trim()).filter(Boolean))),
    branchApprovals: Array.from(new Set((eventData.targetBranches || normalized.targetBranches || []).map((branch) => String(branch || "").trim()).filter(Boolean))).map((branch) => ({
      branch,
      status: "pending",
      approvedBy: "",
      rejectionReason: "",
      approvedAt: null,
    })),
    approvedBranches: [],
    entryFee: Number(normalized.entryFee || 0),
    status: normalized.status || "Draft",
    isPublished: Boolean(normalized.isPublished),
    createdBy: eventData.createdBy || "admin",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const ref = await addDoc(eventsRef, payload);
  return ref.id;
}

export async function getAllEvents() {
  const snapshot = await getDocs(eventsRef);
  return snapshot.docs
    .map((docSnap) => normalizeEventRecord({ id: docSnap.id, ...docSnap.data() }))
    .sort((a, b) => {
      const aDate = a.eventDate || "";
      const bDate = b.eventDate || "";
      return new Date(aDate) - new Date(bDate);
    });
}

export async function getPublishedEvents() {
  const snapshot = await getDocs(eventsRef);
  return snapshot.docs
    .map((docSnap) => normalizeEventRecord({ id: docSnap.id, ...docSnap.data() }))
    .filter((event) => {
      const status = event.status || "";
      return status === "Published" || status === "Registration Open" || Boolean(event.isPublished);
    });
}

export async function getBranchApprovedEvents(branch = "") {
  const normalizedBranch = String(branch || "").trim().toLowerCase();
  const events = await getPublishedEvents();

  if (!normalizedBranch) {
    return events;
  }

  return events.filter((event) => {
    const targetBranches = Array.isArray(event.targetBranches) && event.targetBranches.length > 0
      ? event.targetBranches.map((item) => String(item || "").trim().toLowerCase())
      : [];

    if (targetBranches.length === 0) {
      return true;
    }

    return targetBranches.includes(normalizedBranch) && event.approvedBranches.includes(normalizedBranch);
  });
}

export async function getPendingBranchEvents(branches = []) {
  const validBranches = Array.from(new Set((branches || []).map((branch) => String(branch || "").trim().toLowerCase()).filter(Boolean)));
  if (!validBranches.length) return [];

  const snapshot = await getDocs(eventsRef);

  return snapshot.docs
    .map((docSnap) => normalizeEventRecord({ id: docSnap.id, ...docSnap.data() }))
    .filter((event) => {
      const status = event.status || "";
      const isVisible = status === "Published" || status === "Registration Open" || Boolean(event.isPublished);
      if (!isVisible) return false;

      const pendingBranches = (event.branchApprovals || []).filter((approval) => {
        const branchName = String(approval.branch || "").trim().toLowerCase();
        return validBranches.includes(branchName) && String(approval.status || "pending").trim().toLowerCase() === "pending";
      });

      return pendingBranches.length > 0;
    })
    .map((event) => ({
      ...event,
      pendingBranches: (event.branchApprovals || [])
        .filter((approval) => validBranches.includes(String(approval.branch || "").trim().toLowerCase()))
        .filter((approval) => String(approval.status || "pending").trim().toLowerCase() === "pending")
        .map((approval) => approval.branch),
    }));
}

export async function getEventById(eventId) {
  const snap = await getDoc(doc(db, "events", eventId));
  if (!snap.exists()) return null;
  return normalizeEventRecord({ id: snap.id, ...snap.data() });
}

export async function updateEvent(eventId, updates) {
  const normalized = normalizeEventRecord(updates);

  await updateDoc(doc(db, "events", eventId), {
    ...normalized,
    entryFee: Number(normalized.entryFee || 0),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteEvent(eventId) {
  await deleteDoc(doc(db, "events", eventId));
}

export async function registerForEvent(eventId, selectedSubEvent = null) {
  const student = getStudentProfile();
  if (!student) {
    throw new Error("Student login is required");
  }

  const event = await getEventById(eventId);
  if (!event) {
    throw new Error("Event not found");
  }

  if (event.status !== "Published" && event.status !== "Registration Open") {
    throw new Error("Event registration is not open");
  }

  if (event.registrationEndDate) {
    const endDate = new Date(event.registrationEndDate);
    if (!Number.isNaN(endDate.getTime()) && new Date() > endDate) {
      throw new Error("Registration deadline has passed");
    }
  }

  const subEvents = Array.isArray(event.subEvents) && event.subEvents.length > 0
    ? event.subEvents
    : [{
        id: "main-event",
        title: event.name || "Main Event",
        date: event.eventDate || "",
        entryFee: Number(event.entryFee || 0),
      }];

  const chosenSubEvent = selectedSubEvent
    ? subEvents.find((item) => {
        const selectedId = selectedSubEvent.id || selectedSubEvent.subEventId || selectedSubEvent.title;
        return (
          (item.id && String(item.id) === String(selectedId)) ||
          (item.title && String(item.title).trim().toLowerCase() === String(selectedSubEvent.title || selectedSubEvent.name || "").trim().toLowerCase())
        );
      }) || subEvents[0]
    : subEvents[0];

  const chosenFee = Number(chosenSubEvent?.entryFee || event.entryFee || 0);
  const chosenTitle = chosenSubEvent?.title || event.name || "Main Event";
  const chosenId = chosenSubEvent?.id || `main-event-${eventId}`;
  if (hasEventDatePassed(chosenSubEvent?.date || event.eventDate)) {
    throw new Error("This event has already ended");
  }

  const allRegistrations = await getRegistrationsByEvent(eventId);
  const alreadyRegistered = allRegistrations.some(
    (reg) => String(reg.studentUid) === String(student.uid) && String(reg.subEventId || "main-event").trim() === String(chosenId).trim()
  );

  if (alreadyRegistered) {
    throw new Error(`You are already registered for ${chosenTitle}`);
  }

  const registrationData = {
    eventId,
    eventName: event.name,
    eventDate: chosenSubEvent?.date || event.eventDate,
    entryFee: chosenFee,
    subEventId: chosenId,
    subEventTitle: chosenTitle,
    subEventDate: chosenSubEvent?.date || event.eventDate || "",
    studentUid: student.uid,
    studentName: student.name,
    email: student.email,
    className: student.class || "",
    department: student.department || "",
    year: student.year || "",
    section: student.section || "",
    registrationStatus: "Registered",
    paymentStatus: "Pending",
    paymentMethod: "",
    transactionReference: "",
    paymentRemarks: "",
    paidByCrUid: "",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const registrationRef = await addDoc(registrationsRef, registrationData);

  await syncEventClassBoard({
    eventId,
    eventName: event.name,
    eventDate: chosenSubEvent?.date || event.eventDate,
    className: student.class || "",
    student: {
      registrationId: registrationRef.id,
      studentUid: student.uid,
      studentName: student.name,
      subEventId: chosenId,
      subEventTitle: chosenTitle,
      entryFee: chosenFee,
      paymentStatus: "Pending",
      registrationStatus: "Registered",
    },
  });

  return registrationRef.id;
}

export async function getMyRegistrations() {
  const student = getStudentProfile();
  if (!student) return [];

  const q = query(registrationsRef, where("studentUid", "==", student.uid));
  const snapshot = await getDocs(q);

  return snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
}

export async function getRegistrationsByEvent(eventId) {
  const q = query(registrationsRef, where("eventId", "==", eventId));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
}

export async function getAllRegistrations() {
  const snapshot = await getDocs(registrationsRef);
  return snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
}

export async function getClassCRBoard(className, branch = "") {
  const resolvedClass = String(className || "").trim();
  if (!resolvedClass) return [];

  const approvedEvents = await getBranchApprovedEvents(branch);
  const now = new Date();

  const board = [];

  for (const event of approvedEvents) {
    const eventDateValue = event.eventDate || event.subEvents?.[0]?.date || "";
    if (eventDateValue) {
      const eventDate = new Date(eventDateValue);
      if (!Number.isNaN(eventDate.getTime()) && eventDate < now) {
        continue;
      }
    }

    const boardId = buildEventClassBoardId(event.id, resolvedClass);
    const boardSnap = await getDoc(doc(classBoardRef, boardId));

    if (boardSnap.exists()) {
      const data = boardSnap.data();
      const students = Array.isArray(data.students) ? data.students : [];
      if (!students.length) continue;

      board.push({
        eventId: event.id,
        eventName: event.name,
        eventDate: eventDateValue,
        registeredStudents: students,
        totalAmount: Number(data.totalAmount || 0),
        collectedAmount: Number(data.collectedAmount || 0),
        pendingAmount: Number(data.pendingAmount || 0),
      });
      continue;
    }

    const regs = (await getRegistrationsByEvent(event.id)).filter(
      (reg) => String(reg.className || "").trim() === resolvedClass
    );

    if (regs.length === 0) continue;

    board.push({
      eventId: event.id,
      eventName: event.name,
      eventDate: eventDateValue,
      registeredStudents: regs,
      totalAmount: regs.reduce((sum, reg) => sum + Number(reg.entryFee || 0), 0),
      collectedAmount: regs
        .filter((reg) => String(reg.paymentStatus || "").toLowerCase() === "paid")
        .reduce((sum, reg) => sum + Number(reg.entryFee || 0), 0),
      pendingAmount: regs.reduce((sum, reg) => sum + Number(reg.entryFee || 0), 0) - regs
        .filter((reg) => String(reg.paymentStatus || "").toLowerCase() === "paid")
        .reduce((sum, reg) => sum + Number(reg.entryFee || 0), 0),
    });
  }

  return board.sort((a, b) => {
    const aDate = new Date(a.eventDate || 0).getTime();
    const bDate = new Date(b.eventDate || 0).getTime();
    return aDate - bDate;
  });
}

export async function assignCRsForClass({ className, crUids, teacherUid }) {
  if (!Array.isArray(crUids) || crUids.length !== 2) {
    throw new Error("Exactly 2 Class Representatives are required for each class");
  }

  const resolvedTeacherUid = teacherUid || getTeacherProfile()?.uid || "teacher";
  const docId = `${resolvedTeacherUid}_${className}`;

  await setDoc(doc(db, "classRepresentatives", docId), {
    className,
    teacherUid: resolvedTeacherUid,
    assignedCrUids: crUids,
    updatedAt: serverTimestamp(),
    createdAt: serverTimestamp(),
  });

  return docId;
}

export async function getAssignedCRsForClass(className) {
  const q = query(repsRef, where("className", "==", className));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
}

export async function getClassRegistrations(className) {
  const q = query(registrationsRef, where("className", "==", className));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
}

export async function confirmPayment({ registrationId, crUid, paymentMethod, transactionReference, remarks }) {
  if (!registrationId) {
    throw new Error("Registration id is missing.");
  }

  if (!crUid) {
    throw new Error("CR user id is missing.");
  }

  const regRef = doc(db, "eventRegistrations", registrationId);
  const regSnap = await getDoc(regRef);

  if (!regSnap.exists()) {
    throw new Error("Registration not found");
  }

  const data = regSnap.data() || {};
  const event = await getEventById(data.eventId);
  const paymentAmount = Number(
    data.subEventFee ?? data.entryFee ?? event?.entryFee ?? 0
  );

  const paymentId = await addDoc(paymentsRef, {
    registrationId,
    eventId: data.eventId,
    studentUid: data.studentUid,
    crUid,
    amount: paymentAmount,
    paymentMethod,
    transactionReference,
    remarks,
    status: "Paid",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await updateDoc(regRef, {
    paymentStatus: "Paid",
    registrationStatus: "Confirmed",
    paymentMethod,
    transactionReference,
    paymentRemarks: remarks,
    paidByCrUid: crUid,
    paidAt: serverTimestamp(),
    entryFee: Number(data.subEventFee ?? data.entryFee ?? event?.entryFee ?? 0),
    updatedAt: serverTimestamp(),
  });

  await syncEventClassBoard({
    eventId: data.eventId,
    eventName: data.eventName || event?.name || "",
    eventDate: data.eventDate || data.subEventDate || event?.eventDate || "",
    className: data.className || "",
    student: {
      registrationId,
      studentUid: data.studentUid,
      studentName: data.studentName,
      subEventId: data.subEventId || "main-event",
      subEventTitle: data.subEventTitle || "Main Event",
      entryFee: Number(data.entryFee || 0),
      paymentStatus: "Paid",
      registrationStatus: "Confirmed",
    },
  });

  return paymentId.id;
}

export async function rejectPayment({ registrationId, crUid, remarks }) {
  const regRef = doc(db, "eventRegistrations", registrationId);
  const regSnap = await getDoc(regRef);

  if (!regSnap.exists()) {
    throw new Error("Registration not found");
  }

  await updateDoc(regRef, {
    paymentStatus: "Rejected",
    paymentRemarks: remarks || "Rejected by CR",
    paidByCrUid: crUid,
    updatedAt: serverTimestamp(),
  });
}

export async function withdrawRegistration(registrationId, reason = "Student withdrew") {
  const regRef = doc(db, "eventRegistrations", registrationId);
  const regSnap = await getDoc(regRef);

  if (!regSnap.exists()) {
    throw new Error("Registration not found");
  }

  await updateDoc(regRef, {
    registrationStatus: "Withdrawn",
    paymentStatus: "Withdrawn",
    paymentRemarks: reason,
    updatedAt: serverTimestamp(),
  });

  return regRef.id;
}

export async function deleteRegistration(registrationId) {
  if (!registrationId) {
    throw new Error("Registration id is missing.");
  }

  const regRef = doc(db, "eventRegistrations", registrationId);
  const regSnap = await getDoc(regRef);

  if (!regSnap.exists()) {
    throw new Error("Registration not found");
  }

  const data = regSnap.data() || {};
  await removeStudentFromClassBoard({
    eventId: data.eventId,
    className: data.className || "",
    registrationId,
    studentUid: data.studentUid,
    subEventId: data.subEventId || "main-event",
  });

  await deleteDoc(regRef);
  return regRef.id;
}

export async function getAdminSummary() {
  const [eventsSnap, regsSnap, paymentsSnap] = await Promise.all([
    getDocs(eventsRef),
    getDocs(registrationsRef),
    getDocs(paymentsRef),
  ]);

  const events = eventsSnap.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
  const registrations = regsSnap.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
  const payments = paymentsSnap.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));

  const totalRevenue = payments.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const pending = registrations.filter((item) => item.paymentStatus === "Pending").length;
  const paid = registrations.filter((item) => item.paymentStatus === "Paid").length;

  return {
    totalEvents: events.length,
    totalRegistrations: registrations.length,
    totalRevenue,
    pending,
    paid,
    events,
    registrations,
  };
}
