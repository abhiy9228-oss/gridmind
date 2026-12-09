importScripts('https://www.gstatic.com/firebasejs/10.13.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.13.1/firebase-messaging-compat.js');

const firebaseConfig = {
  apiKey: 'AIzaSyBmhYW2U83q5PQrAyKHVu_ajB2y0X2_5lk',
  authDomain: 'project-expo-2026.firebaseapp.com',
  projectId: 'project-expo-2026',
  storageBucket: 'project-expo-2026.firebasestorage.app',
  messagingSenderId: '599195356463',
  appId: '1:599195356463:web:95862cb09a8ed3c670e5da'
};

firebase.initializeApp(firebaseConfig);
const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const title = payload?.notification?.title || 'Campus approval update';
  const body = payload?.notification?.body || 'A request needs your attention.';

  self.registration.showNotification(title, {
    body,
    icon: '/icons.svg',
    badge: '/icons.svg'
  });
});
