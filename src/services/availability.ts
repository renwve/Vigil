import { auth, db } from "../lib/firebase";

import {
  arrayRemove,
  arrayUnion,
  doc,
  onSnapshot,
  updateDoc,
} from "firebase/firestore";

export type WeeklyAvailability = {
  sunday: boolean;
  monday: boolean;
  tuesday: boolean;
  wednesday: boolean;
  thursday: boolean;
  friday: boolean;
  saturday: boolean;
};

export const WEEK_DAYS: {
  key: keyof WeeklyAvailability;
  label: string;
  short: string;
}[] = [
  { key: "sunday", label: "Sunday", short: "Sun" },
  { key: "monday", label: "Monday", short: "Mon" },
  { key: "tuesday", label: "Tuesday", short: "Tue" },
  { key: "wednesday", label: "Wednesday", short: "Wed" },
  { key: "thursday", label: "Thursday", short: "Thu" },
  { key: "friday", label: "Friday", short: "Fri" },
  { key: "saturday", label: "Saturday", short: "Sat" },
];

export const DEFAULT_WEEKLY_AVAILABILITY: WeeklyAvailability = {
  sunday: false,
  monday: false,
  tuesday: false,
  wednesday: false,
  thursday: false,
  friday: false,
  saturday: false,
};

export type EmployeeAvailabilityData = {
  weeklyAvailability: WeeklyAvailability;
  unavailableDates: string[];
};

function getEmployeeId(): string {
  const uid = auth.currentUser?.uid;

  if (!uid) {
    throw new Error("Please log in to manage your availability.");
  }

  return uid;
}

export function subscribeToMyAvailability(
  onUpdate: (data: EmployeeAvailabilityData) => void,
  onError?: (error: Error) => void
): () => void {
  let uid: string;

  try {
    uid = getEmployeeId();
  } catch (error) {
    onError?.(
      error instanceof Error
        ? error
        : new Error("Unable to identify your account.")
    );

    return () => {};
  }

  return onSnapshot(
    doc(db, "users", uid),
    (snapshot) => {
      if (!snapshot.exists()) {
        onError?.(new Error("Your employee profile could not be found."));
        return;
      }

      const data = snapshot.data();
      const savedWeekly = data.weeklyAvailability ?? {};

      const weeklyAvailability: WeeklyAvailability = {
        sunday: savedWeekly.sunday ?? false,
        monday: savedWeekly.monday ?? false,
        tuesday: savedWeekly.tuesday ?? false,
        wednesday: savedWeekly.wednesday ?? false,
        thursday: savedWeekly.thursday ?? false,
        friday: savedWeekly.friday ?? false,
        saturday: savedWeekly.saturday ?? false,
      };

      const unavailableDates = Array.isArray(data.unavailableDates)
        ? data.unavailableDates.filter(
            (date: unknown): date is string => typeof date === "string"
          )
        : [];

      onUpdate({
        weeklyAvailability,
        unavailableDates,
      });
    },
    (error) => onError?.(error)
  );
}

export async function updateWeeklyAvailability(
  availability: WeeklyAvailability
): Promise<void> {
  const uid = getEmployeeId();

  await updateDoc(doc(db, "users", uid), {
    weeklyAvailability: availability,
  });
}

export async function addUnavailableDate(date: string): Promise<void> {
  const uid = getEmployeeId();

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error("Please enter a date in YYYY-MM-DD format.");
  }

  await updateDoc(doc(db, "users", uid), {
    unavailableDates: arrayUnion(date),
  });
}

export async function removeUnavailableDate(date: string): Promise<void> {
  const uid = getEmployeeId();

  await updateDoc(doc(db, "users", uid), {
    unavailableDates: arrayRemove(date),
  });
}