import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, GoogleAuthProvider } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

// Firebase web configuration is public client configuration. Firestore access is
// protected by firestore.rules; never put service-account keys in this file.
const firebaseConfig = {
  apiKey: "AIzaSyB0Ntg9bZbjOqngmm769UcLsBNJRZiOWuA",
  authDomain: "final-project-3cdf7.firebaseapp.com",
  projectId: "final-project-3cdf7",
  storageBucket: "final-project-3cdf7.firebasestorage.app",
  messagingSenderId: "646504325628",
  appId: "1:646504325628:web:522b2ac7600ac0b4b55279",
  measurementId: "G-67871LR35E"
};

const firebaseApp = initializeApp(firebaseConfig);
export const firebaseAuth = getAuth(firebaseApp);
export const googleProvider = new GoogleAuthProvider();
export const firestore = getFirestore(firebaseApp);
