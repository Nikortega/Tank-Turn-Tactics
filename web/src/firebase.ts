import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

export const firebaseConfig = {
  apiKey: "AIzaSyCA6J1p7uRNRmJKva8P8WugJd_uakI0tKo",
  authDomain: "tank-turn-tactics-56ecb.firebaseapp.com",
  projectId: "tank-turn-tactics-56ecb",
  storageBucket: "tank-turn-tactics-56ecb.firebasestorage.app",
  messagingSenderId: "508433726013",
  appId: "1:508433726013:web:8e60c864ad963d291d8854",
  measurementId: "G-N85J0HHE6S",
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
