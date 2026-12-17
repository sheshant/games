import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  GoogleAuthProvider,
  connectAuthEmulator,
  getAuth,
  signInWithPopup,
  signOut,
  type Auth,
} from "firebase/auth";
import { connectFirestoreEmulator, getFirestore, type Firestore } from "firebase/firestore";
import { firebaseConfig } from "./firebaseConfig";

const useEmulators = process.env.NEXT_PUBLIC_USE_EMULATORS === "1";

let app: FirebaseApp;
let auth: Auth;
let db: Firestore;

/** Lazily initialise Firebase in the browser only. */
export function firebase() {
  if (!app) {
    app = getApps()[0] ?? initializeApp(useEmulators ? { ...firebaseConfig, projectId: "demo-games", apiKey: "demo-key" } : firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
    if (useEmulators) {
      connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
      connectFirestoreEmulator(db, "127.0.0.1", 8080);
    }
  }
  return { app, auth, db };
}

export async function signInWithGoogle() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return signInWithPopup(firebase().auth, provider);
}

export function signOutUser() {
  return signOut(firebase().auth);
}
