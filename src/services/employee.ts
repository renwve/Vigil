import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  type FirestoreError,
} from "firebase/firestore";

import { auth, db } from "../lib/firebase";

// =====================================================
// TYPES
// =====================================================

export type EmployeeAvailability = "available" | "unavailable";

export type EmployeeBookingStatus =
  | "Listed"
  | "Pending"
  | "AwaitingClientApproval"
  | "ClientApproved"
  | "Staffing"
  | "Confirmed"
  | "Completed"
  | "Cancelled";

export type EmployeeBooking = {
  id: string;
  userId: string;
  date: string;
  eventDate?: string;
  startTime: string;
  eventTime?: string;
  endTime: string;
  guards?: number;
  guardsNeeded: number;
  address: string;
  eventType: string;
  serviceType: string;
  details?: string;
  instructions?: string;
  uniformRequired?: boolean;
  privateInvestigation?: boolean;
  investigationDetails?: string;
  vipRequired?: boolean;
  vipNames?: string;
  vipDetails?: string;
  movingFrom?: string;
  movingTo?: string;
  movingDate?: string;
  movingAccess?: string;
  itemsToProtect?: string;
  alcoholServed?: boolean;
  alcoholRequirements?: string;
  alcoholCredential?: string;
  expectedGuests?: string;
  ageRestrictions?: string;
  accessRequirements?: string;
  status: EmployeeBookingStatus;
  employeeId?: string | null;
  employeeName?: string;
  employeeResponse?: "Accepted";
  employeeRespondedAt?: any;
  employeeClockStatus?: "Not Clocked In" | "Clocked In" | "Clocked Out";
  clockInAt?: any;
  clockOutAt?: any;
  createdAt?: any;
};

export type EmployeeListing = {
  id: string;
  bookingId: string;
  clientId: string;
  eventType: string;
  serviceType: string;
  date: string;
  startTime: string;
  endTime: string;
  city: string;
  guardsNeeded: number;
  description: string;
  status: "Open";
  createdAt?: any;
};

export type EmployeeProfile = {
  name?: string;
  email?: string;
  role?: string;
  availability?: EmployeeAvailability;
};

// =====================================================
// HELPERS
// =====================================================

function requireUser() {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("You must be logged in.");
  }

  return user;
}

function sortByDateAndTime(bookings: EmployeeBooking[]) {
  return [...bookings].sort((a, b) => {
    const aValue = `${a.date ?? ""} ${a.startTime ?? ""}`;
    const bValue = `${b.date ?? ""} ${b.startTime ?? ""}`;

    return aValue.localeCompare(bValue);
  });
}

// =====================================================
// EMPLOYEE PROFILE
// =====================================================

export async function getEmployeeProfile(): Promise<EmployeeProfile> {
  const user = requireUser();

  const snapshot = await getDoc(doc(db, "users", user.uid));

  if (!snapshot.exists()) {
    return {
      name: user.displayName ?? undefined,
      email: user.email ?? undefined,
      role: "employee",
      availability: "available",
    };
  }

  const data = snapshot.data();

  return {
    name: data.name ?? user.displayName ?? undefined,
    email: data.email ?? user.email ?? undefined,
    role: data.role ?? "employee",
    availability: data.availability ?? "available",
  };
}

export async function updateEmployeeAvailability(
  availability: EmployeeAvailability
): Promise<void> {
  const user = requireUser();

  if (availability !== "available" && availability !== "unavailable") {
    throw new Error("Invalid availability selection.");
  }

  await updateDoc(doc(db, "users", user.uid), {
    availability,
  });
}

// =====================================================
// PUBLIC CLIENT LISTINGS
//
// The employee home feed uses this subscription.
// It only returns public listings with status Open.
// It does not expose private booking addresses/details.
// =====================================================

export function subscribeToOpenListings(
  onListings: (listings: EmployeeListing[]) => void,
  onError?: (error: FirestoreError) => void
): () => void {
  requireUser();

  const listingsQuery = query(
    collection(db, "listings"),
    where("status", "==", "Open")
  );

  return onSnapshot(
    listingsQuery,
    (snapshot) => {
      const listings: EmployeeListing[] = snapshot.docs.map(
        (listingDocument) => {
          const data = listingDocument.data();

          return {
            id: listingDocument.id,
            bookingId: typeof data.bookingId === "string" ? data.bookingId : "",
            clientId: typeof data.clientId === "string" ? data.clientId : "",
            eventType:
              typeof data.eventType === "string"
                ? data.eventType
                : "Security request",
            serviceType:
              typeof data.serviceType === "string"
                ? data.serviceType
                : "Security service",
            date: typeof data.date === "string" ? data.date : "",
            startTime:
              typeof data.startTime === "string" ? data.startTime : "",
            endTime: typeof data.endTime === "string" ? data.endTime : "",
            city: typeof data.city === "string" ? data.city : "",
            guardsNeeded:
              typeof data.guardsNeeded === "number" ? data.guardsNeeded : 1,
            description:
              typeof data.description === "string" ? data.description : "",
            status: "Open",
            createdAt: data.createdAt,
          };
        }
      );

      listings.sort((a, b) => {
        const aTime = a.createdAt?.toMillis?.() ?? 0;
        const bTime = b.createdAt?.toMillis?.() ?? 0;

        return bTime - aTime;
      });

      onListings(listings);
    },
    (error) => {
      onError?.(error);
    }
  );
}

// =====================================================
// LEGACY STAFFING SUBSCRIPTION
//
// Retained for any existing screen that still uses it.
// This is not used by the employee home feed.
// =====================================================

export function subscribeToPendingBookings(
  onBookings: (bookings: EmployeeBooking[]) => void,
  onError?: (error: FirestoreError) => void
): () => void {
  requireUser();

  const bookingsQuery = query(
    collection(db, "bookings"),
    where("status", "==", "Staffing")
  );

  return onSnapshot(
    bookingsQuery,
    (snapshot) => {
      const bookings = snapshot.docs
        .map(
          (document) =>
            ({
              id: document.id,
              ...document.data(),
            }) as EmployeeBooking
        )
        .filter((booking) => !booking.employeeId);

      bookings.sort((a, b) => {
        const aTime = a.createdAt?.toMillis?.() ?? 0;
        const bTime = b.createdAt?.toMillis?.() ?? 0;

        return bTime - aTime;
      });

      onBookings(bookings);
    },
    (error) => {
      onError?.(error);
    }
  );
}

export const subscribeToAvailableStaffingBookings = subscribeToPendingBookings;

// =====================================================
// EMPLOYEE'S ASSIGNED SHIFTS
// =====================================================

export function subscribeToEmployeeShifts(
  onBookings: (bookings: EmployeeBooking[]) => void,
  onError?: (error: FirestoreError) => void
): () => void {
  const user = requireUser();

  const bookingsQuery = query(
    collection(db, "bookings"),
    where("employeeId", "==", user.uid)
  );

  return onSnapshot(
    bookingsQuery,
    (snapshot) => {
      const bookings = snapshot.docs.map(
        (document) =>
          ({
            id: document.id,
            ...document.data(),
          }) as EmployeeBooking
      );

      onBookings(sortByDateAndTime(bookings));
    },
    (error) => {
      onError?.(error);
    }
  );
}

// =====================================================
// GET ONE BOOKING
// =====================================================

export async function getEmployeeBooking(
  bookingId: string
): Promise<EmployeeBooking> {
  requireUser();

  if (!bookingId.trim()) {
    throw new Error("A booking ID is required.");
  }

  const snapshot = await getDoc(doc(db, "bookings", bookingId));

  if (!snapshot.exists()) {
    throw new Error("This booking could not be found.");
  }

  return {
    id: snapshot.id,
    ...snapshot.data(),
  } as EmployeeBooking;
}

// =====================================================
// CLAIM A SHIFT
// =====================================================

export async function claimBooking(
  bookingId: string,
  employeeName?: string
): Promise<void> {
  const user = requireUser();

  if (!bookingId.trim()) {
    throw new Error("A booking ID is required.");
  }

  const bookingRef = doc(db, "bookings", bookingId);
  const userRef = doc(db, "users", user.uid);

  await runTransaction(db, async (transaction) => {
    const bookingSnapshot = await transaction.get(bookingRef);
    const userSnapshot = await transaction.get(userRef);

    if (!bookingSnapshot.exists()) {
      throw new Error("This shift could not be found.");
    }

    if (!userSnapshot.exists()) {
      throw new Error("Your employee profile could not be found.");
    }

    const booking = bookingSnapshot.data();
    const profile = userSnapshot.data();

    if (booking.status !== "Staffing") {
      throw new Error("This shift is no longer available to claim.");
    }

    if (
      booking.employeeId !== undefined &&
      booking.employeeId !== null &&
      booking.employeeId !== ""
    ) {
      throw new Error("Another employee has already taken this shift.");
    }

    const resolvedEmployeeName =
      employeeName?.trim() ||
      (typeof profile.name === "string" ? profile.name.trim() : "");

    if (!resolvedEmployeeName) {
      throw new Error(
        "Your profile needs a name before you can claim a shift."
      );
    }

    transaction.update(bookingRef, {
      status: "Confirmed",
      employeeId: user.uid,
      employeeName: resolvedEmployeeName,
      employeeResponse: "Accepted",
      employeeRespondedAt: serverTimestamp(),
      employeeClockStatus: "Not Clocked In",
    });
  });
}

// =====================================================
// CLOCK IN
// =====================================================

export async function clockIn(bookingId: string): Promise<void> {
  const user = requireUser();

  if (!bookingId.trim()) {
    throw new Error("A booking ID is required.");
  }

  const bookingRef = doc(db, "bookings", bookingId);

  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(bookingRef);

    if (!snapshot.exists()) {
      throw new Error("Shift not found.");
    }

    const booking = snapshot.data();

    if (booking.employeeId !== user.uid) {
      throw new Error("You are not assigned to this shift.");
    }

    if (booking.employeeClockStatus === "Clocked In") {
      throw new Error("You are already clocked in.");
    }

    if (booking.employeeClockStatus === "Clocked Out") {
      throw new Error("You have already clocked out of this shift.");
    }

    transaction.update(bookingRef, {
      employeeClockStatus: "Clocked In",
      clockInAt: serverTimestamp(),
    });
  });
}

// =====================================================
// CLOCK OUT
// =====================================================

export async function clockOut(bookingId: string): Promise<void> {
  const user = requireUser();

  if (!bookingId.trim()) {
    throw new Error("A booking ID is required.");
  }

  const bookingRef = doc(db, "bookings", bookingId);

  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(bookingRef);

    if (!snapshot.exists()) {
      throw new Error("Shift not found.");
    }

    const booking = snapshot.data();

    if (booking.employeeId !== user.uid) {
      throw new Error("You are not assigned to this shift.");
    }

    if (booking.employeeClockStatus !== "Clocked In") {
      throw new Error("You are not currently clocked in.");
    }

    transaction.update(bookingRef, {
      employeeClockStatus: "Clocked Out",
      clockOutAt: serverTimestamp(),
    });
  });
}