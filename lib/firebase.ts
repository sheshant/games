import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  GoogleAuthProvider,
  connectAuthEmulator,
  getAuth,
  indexedDBLocalPersistence,
  initializeAuth,
  signInWithCredential,
  signInWithPopup,
  signOut,
  type Auth,
} from "firebase/auth";
import { connectFirestoreEmulator, getFirestore, type Firestore } from "firebase/firestore";
import { Capacitor } from "@capacitor/core";
import { FirebaseAuthentication } from "@capacitor-firebase/authentication";
import { firebaseConfig } from "./firebaseConfig";

const useEmulators = process.env.NEXT_PUBLIC_USE_EMULATORS === "1";

/** True inside the iOS or Android app, false on the website. */
export const isNativeApp = () => Capacitor.isNativePlatform();

let app: FirebaseApp;
let auth: Auth;
let db: Firestore;

/** Lazily initialise Firebase in the browser only. */
export function firebase() {
  if (!app) {
    app = getApps()[0] ?? initializeApp(useEmulators ? { ...firebaseConfig, projectId: "demo-games", apiKey: "demo-key" } : firebaseConfig);
    // In the native apps, getAuth's default persistence can hang inside the web view, so use IndexedDB.
    auth = isNativeApp() ? initializeAuth(app, { persistence: indexedDBLocalPersistence }) : getAuth(app);
    db = getFirestore(app);
    if (useEmulators) {
      connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
      connectFirestoreEmulator(db, "127.0.0.1", 8080);
    }
  }
  return { app, auth, db };
}

export async function signInWithGoogle() {
  if (isNativeApp()) {
    // Pop-ups don't work inside an app, so sign in with the phone's own Google account picker,
    // then hand the token to the same Firebase SDK the website uses.
    const result = await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true }).catch((e: unknown) => {
      const { message = "", code = "" } = (e ?? {}) as { message?: string; code?: string };
      // Backing out of the account picker isn't an error worth showing.
      if (/cancel/i.test(`${code} ${message}`)) throw Object.assign(new Error("Cancelled"), { code: "auth/popup-closed-by-user" });
      // Android reports this when the phone has no Google account to offer.
      if (code === "CREDENTIAL_NOT_AVAILABLE") throw Object.assign(new Error(message), { code: "app/no-google-account" });
      throw e;
    });
    const idToken = result.credential?.idToken;
    if (!idToken) throw Object.assign(new Error("No Google token"), { code: "auth/popup-closed-by-user" });
    return signInWithCredential(firebase().auth, GoogleAuthProvider.credential(idToken));
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return signInWithPopup(firebase().auth, provider);
}

export async function signOutUser() {
  // Also forget the Google account on the phone, so the next sign-in offers the account picker again.
  if (isNativeApp()) await FirebaseAuthentication.signOut().catch(() => {});
  return signOut(firebase().auth);
}
