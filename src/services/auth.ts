import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";

import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";

import { auth, db } from "../lib/firebase";

export type UserRole =
  | "independent_security_guard"
  | "employee"
  | "company_admin"
  | "client";

const VALID_ROLES: UserRole[] = [
  "independent_security_guard",
  "employee",
  "company_admin",
  "client",
];

export async function registerUser(
  name: string,
  email: string,
  password: string,
  role: UserRole
): Promise<User> {
  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();

  if (!cleanName || !cleanEmail || !password) {
    throw new Error("Please complete all fields.");
  }

  if (!VALID_ROLES.includes(role)) {
    throw new Error("Please select a valid account type.");
  }

  if (password.length < 6) {
    throw new Error("Your password must contain at least 6 characters.");
  }

  const result = await createUserWithEmailAndPassword(
    auth,
    cleanEmail,
    password
  );

  try {
    await updateProfile(result.user, {
      displayName: cleanName,
    });

    await setDoc(doc(db, "users", result.user.uid), {
      name: cleanName,
      email: cleanEmail,
      role: role,
      availability:
        role === "employee" || role === "independent_security_guard"
          ? "available"
          : null,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    await signOut(auth);
    throw error;
  }

  return result.user;
}

export async function loginUser(
  email: string,
  password: string
): Promise<User> {
  const cleanEmail = email.trim().toLowerCase();

  if (!cleanEmail || !password) {
    throw new Error("Please enter your email and password.");
  }

  const result = await signInWithEmailAndPassword(auth, cleanEmail, password);

  return result.user;
}

export async function getUserRole(uid: string): Promise<UserRole> {
  const userRef = doc(db, "users", uid);
  const snapshot = await getDoc(userRef);

  if (!snapshot.exists()) {
    throw new Error("User profile could not be found.");
  }

  const role: unknown = snapshot.data().role;

  if (typeof role !== "string" || !VALID_ROLES.includes(role as UserRole)) {
    throw new Error("Your account has an invalid account type.");
  }

  return role as UserRole;
}

export async function logoutUser(): Promise<void> {
  await signOut(auth);
}