import {
  collection,
  getDocs,
  setDoc,
  doc,
  query,
  where
} from "firebase/firestore";
import { db } from "../firebase";

export const markAbsentees = async (teacherClass) => {
  const today = new Date().toISOString().split("T")[0];

  if (!teacherClass) {
    alert("❌ No class selected");
    return;
  }

  // 🔥 Get all students of class
  const studentSnap = await getDocs(
    query(collection(db, "students"), where("class", "==", teacherClass))
  );

  const students = studentSnap.docs.map(doc => ({
    id: doc.id,
    ...doc.data()
  }));

  // ✅ ONLY PRESENT STUDENTS
  const attendanceSnap = await getDocs(
    query(
      collection(db, "attendance"),
      where("date", "==", today),
      where("class", "==", teacherClass),
      where("status", "==", "present") // 🔥 FIX
    )
  );

  const presentUIDs = attendanceSnap.docs.map(doc => doc.data().uid);

  // 🔥 Mark absentees
  for (let student of students) {
    const uid = student.uid || student.id;

    if (!presentUIDs.includes(uid)) {

      const attendanceId = `${uid}_${today}`;
      const ref = doc(db, "attendance", attendanceId);

      // 🔥 CHECK if already exists (IMPORTANT)
      const existing = await getDocs(
        query(
          collection(db, "attendance"),
          where("uid", "==", uid),
          where("date", "==", today)
        )
      );

      if (!existing.empty) continue; // ✅ DO NOT overwrite present

      await setDoc(ref, {
        uid,
        name: student.name,
        class: student.class,
        date: today,
        status: "absent",
        createdAt: new Date()
      });
    }
  }

  alert("✅ Absentees Generated Correctly");
};