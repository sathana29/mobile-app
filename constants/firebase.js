// mobile-tracker/constants/firebase.js
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";


// ⚡ Use the same config as your web project
const firebaseConfig = {
  apiKey: "AIzaSyBdY776ZzLYBcsnWJHzA9kLXB5B0-MhNiw",
  authDomain: "web-admin-c1517.firebaseapp.com",
  projectId: "web-admin-c1517",
  storageBucket: "web-admin-c1517.appspot.com",
  messagingSenderId: "541672969377",
  appId: "1:541672969377:web:3683290848ecc7ae870ce0",
  measurementId: "G-B85TF3QERM",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Firestore instance
export const db = getFirestore(app);

export default app;
