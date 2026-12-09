import { useEffect, useState } from 'react'
import HomePage from './pages/HomePage';
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { listenForIncomingFcmMessages } from './services/fcmService';
import UploadStudents from './pages/UploadStudents';
import AddStudentManual from './pages/AddStudentManual';
import StudentAuth from './pages/StudentAuth';
import TeacherHome from './pages/TeacherHome';
import TeacherCRMapPage from './pages/TeacherCRMapPage';
import TeacherClassLeaveRequests from './pages/TeacherClassLeaveRequests';
import UploadTeachers from './pages/UploadTeachers';
import AddTeacherManual from './pages/AddTeacherManual';
import OutpassForm from './pages/OutpassForm';
import TeacherRequests from './pages/TeacherRequests';
import TeacherLogin from './pages/TeacherLogin';
import HodLogin from './pages/HodLogin';
import HodDashboard from './pages/HodDashboard';
import StudentOutpassStatus from './pages/StudentOutpassStatus';
import Outpassinformation from './pages/Outpassinformation';
import LunchPassForm from './pages/LunchPassForm';
import TeacherLunchRequests from './pages/TeacherLunchRequests';
import StudentLunchPassStatus from './pages/StudentLunchPassStatus'
import Lunchpassinformation from './pages/lunchpassinformation';
import NamazPassForm from './pages/NamazPassForm';
import NamazPassStatus from './pages/NamazPassStatus';
import NamazTeacherRequests from './pages/NamazTeacherRequests';
import ClassLeaveRequestForm from './pages/ClassLeaveRequestForm';
import ClassLeaveRequestStatus from './pages/ClassLeaveRequestStatus';
import RegisterFace from './pages/RegisterFace';
import TeacherAbsentees from './pages/TeacherAbsentees';
import Facepassinformation from './pages/faceinformation';
import QRScanner from './pages/QRScanner';
import Namazpassinformation from './pages/Namazpage';
import EventListPage from './pages/EventListPage';
import EventDetailPage from './pages/EventDetailPage';
import MyRegistrationsPage from './pages/MyRegistrationsPage';
import EventManagePage from './pages/EventManagePage';
import AdminReportsPage from './pages/AdminReportsPage';
import AdminEventDetailPage from './pages/AdminEventDetailPage';
import './App.css'

function App() {
  const [count, setCount] = useState(0)

  useEffect(() => {
    const unsubscribe = listenForIncomingFcmMessages((payload) => {
      const title = payload?.notification?.title || 'Campus update';
      const body = payload?.notification?.body || 'A request is waiting for approval.';

      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        new Notification(title, { body, icon: '/icons.svg' });
      }
    });

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  return (
    <Router>
      <Routes>
        <Route path="/home-page" element={
          <>
          <HomePage/>
          </>
        }/>

        <Route path="/" element={
          <>
          <StudentAuth/>
          </>
        }/>

        <Route path="/teacher-auth" element={
          <>
          <TeacherLogin/>
          </>
        }/>

        <Route path="/hod-auth" element={
          <>
          <HodLogin/>
          </>
        }/>

        <Route path="/hod-page" element={
          <>
          <HodDashboard/>
          </>
        }/>

        <Route path="/teacher-page" element={
          <>
          <TeacherHome/>
          </>
        }/>

        <Route path="/teacher-cr-map" element={
          <>
          <TeacherCRMapPage/>
          </>
        }/>

        <Route path="/teacher-class-leave-request" element={
          <>
          <TeacherClassLeaveRequests/>
          </>
        }/>


         <Route path="/upload-student-data" element={
          <>
          <UploadStudents/>
          </>
        }/>

         <Route path="/add-student-manual" element={
          <>
          <AddStudentManual/>
          </>
        }/>

         <Route path="/upload-teacher-data" element={
          <>
          <UploadTeachers/>
          </>
        }/>

         <Route path="/add-teacher-manual" element={
          <>
          <AddTeacherManual/>
          </>
        }/>

        <Route path="/outpass-form" element={
          <>
          <OutpassForm/>
          </>
        }/>

        <Route path="/outpass-teacher-request" element={
          <>
          <TeacherRequests/>
          </>
        }/>


        <Route path="/outpass-information" element={
          <>
          <Outpassinformation/>
          </>
        }/>




        <Route path="/outpass-status" element={
          <>
          <StudentOutpassStatus/>
          </>
        }/>

        <Route path="/class-leave-form" element={
          <>
          <ClassLeaveRequestForm/>
          </>
        }/>

        <Route path="/class-leave-status" element={
          <>
          <ClassLeaveRequestStatus/>
          </>
        }/>

         <Route path="/namazpass-page" element={
          <>
          <Namazpassinformation/>
          </>
        }/>


        <Route path="/lunchpass-form" element={
          <>
          <LunchPassForm/>
          </>
        }/>

        <Route path="/namazpass-form" element={
          <>
          <NamazPassForm/>
          </>
        }/>

        <Route path="/namazpass-status" element={
          <>
          <NamazPassStatus/>
          </>
        }/>

        <Route path="/namazpass-teacher-request" element={
          <>
          <NamazTeacherRequests/>
          </>
        }/>

<Route path="/lunchpass-teacher-request" element={
          <>
          <TeacherLunchRequests/>
          </>
        }/>

        <Route path="/lunchpass-pass-status" element={
          <>
          <StudentLunchPassStatus/>
          </>
        }/>


         <Route path="/lunchpass-information" element={
          <>
          <Lunchpassinformation/>
          </>
        }/>


        <Route path="/face-registration" element={
          <>
          <RegisterFace/>
          </>
        }/>

        <Route path="/absent-student-details" element={
          <>
          <TeacherAbsentees/>
          </>
        }/>


        <Route path="/face-attendece-details" element={
          <>
          <Facepassinformation/>
          </>
        }/>

  <Route path="/qr-scanner" element={
          <>
          <QRScanner/>
          </>
        }/>

        <Route path="/events" element={
          <>
          <EventListPage/>
          </>
        }/>

        <Route path="/events/:id" element={
          <>
          <EventDetailPage/>
          </>
        }/>

        <Route path="/my-registrations" element={
          <>
          <MyRegistrationsPage/>
          </>
        }/>

        <Route path="/admin/events" element={
          <>
          <EventManagePage/>
          </>
        }/>

        <Route path="/admin/reports" element={
          <>
          <AdminReportsPage/>
          </>
        }/>

        <Route path="/admin/reports/:eventId" element={
          <>
          <AdminEventDetailPage/>
          </>
        }/>









      </Routes>
    </Router>
  )
}

export default App
