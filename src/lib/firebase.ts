
import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  initializeApp,
  getApp,
  getApps,
} from "firebase/app";

import {
  initializeAuth,
  getAuth,
  type Auth,
} from "firebase/auth";

// @ts-expect-error Firebase's React Native export may be missing from TypeScript declarations
import { getReactNativePersistence } from "firebase/auth";

import { getFirestore } from "firebase/firestore";

// =====================================================
// FIREBASE CONFIGURATION
// =====================================================

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId:
    process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

// =====================================================
// INITIALIZE FIREBASE APP
// =====================================================

const app =
  getApps().length > 0
    ? getApp()
    : initializeApp(firebaseConfig);

// =====================================================
// INITIALIZE FIREBASE AUTH WITH ASYNCSTORAGE
// =====================================================

let auth: Auth;

try {
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
} catch (error: any) {
  if (error?.code === "auth/already-initialized") {
    auth = getAuth(app);
  } else {
    throw error;
  }
}

// =====================================================
// FIRESTORE
// =====================================================

const db = getFirestore(app);

// =====================================================
// EXPORTS
// =====================================================

export { app, auth, db };
