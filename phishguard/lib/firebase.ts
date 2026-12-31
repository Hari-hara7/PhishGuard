import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, connectAuthEmulator } from "firebase/auth";
import { getFirestore, connectFirestoreEmulator } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyD5WwqiDw5uM09aiM4grQLQ2dHA4bz0Ni4",
  authDomain: "phisquard.firebaseapp.com",
  projectId: "phisquard",
  storageBucket: "phisquard.firebasestorage.app",
  messagingSenderId: "176259760839",
  appId: "1:176259760839:web:48aa4a54f5cb494246f4e2",
  measurementId: "G-EHGDV729BZ",
};

const localTest = process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true";
const app = initializeApp(
  localTest
    ? {
        ...firebaseConfig,
        apiKey: "demo-key",
        projectId: "demo-phishguard",
        authDomain: "localhost",
      }
    : firebaseConfig,
);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getFirestore(app);
if (localTest && typeof window !== "undefined") {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}
