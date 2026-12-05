import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from "firebase/firestore";

import { auth, db } from "../lib/firebase";

export type BookingStatus =
  | "Listed"
  | "Pending"
  | "AwaitingClientApproval"
  | "ClientApproved"
  | "Staffing"
  | "Confirmed"
  | "Completed"
  | "Cancelled";

export type ListingStatus = "Open" | "Private" | "Filled" | "Cancelled";

export type SecurityBooking = {
  id: string;
  userId: string;

  date: string;
  eventDate: string;

  startTime: string;
  eventTime: string;
  endTime: string;

  guards: number;
  guardsNeeded: number;

  address: string;

  eventType: string;
  serviceType: string;

  details: string;
  instructions: string;

  uniformRequired: boolean;

  privateInvestigation: boolean;
  investigationDetails: string;

  vipRequired: boolean;
  vipNames: string;
  vipDetails: string;

  movingFrom: string;
  movingTo: string;
  movingDate: string;
  movingAccess: string;
  itemsToProtect: string;

  alcoholServed: boolean;
  alcoholRequirements: string;
  alcoholCredential: string;

  expectedGuests: string;
  ageRestrictions: string;
  accessRequirements: string;

  status: BookingStatus;

  employeeId?: string | null;
  employeeName?: string;
  employeeResponse?: "Accepted";
  employeeRespondedAt?: any;

  employeeClockStatus?: "Not Clocked In" | "Clocked In" | "Clocked Out";

  clockInAt?: any;
  clockOutAt?: any;

  createdAt?: any;
  cancelledAt?: any;
};

export type PublicListing = {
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

  status: ListingStatus;
  createdAt?: any;
};

export type NewBooking = Omit<
  SecurityBooking,
  | "id"
  | "userId"
  | "status"
  | "createdAt"
  | "cancelledAt"
  | "employeeId"
  | "employeeName"
  | "employeeResponse"
  | "employeeRespondedAt"
  | "employeeClockStatus"
  | "clockInAt"
  | "clockOutAt"
>;

function clean(value?: string): string {
  return (value ?? "").trim();
}

function extractCity(address: string): string {
  const parts = address
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length >= 2) {
    return parts[parts.length - 2];
  }

  return parts[0] || "Location provided privately";
}

/* =========================================================
   CREATE BOOKING
========================================================= */

/**
 * Creates two documents:
 *
 * 1. bookings/{bookingId}
 *    Private client booking information.
 *
 * 2. listings/{listingId}
 *    Limited public-feed information.
 *
 * The booking starts as Listed. An administrator must
 * review it and move it through the approval workflow.
 */
export async function createBooking(booking: NewBooking): Promise<string> {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please log in before creating a booking.");
  }

  if (
    !booking.date ||
    !booking.eventDate ||
    !booking.startTime ||
    !booking.endTime
  ) {
    throw new Error("Please complete the service date and times.");
  }

  if (!clean(booking.address)) {
    throw new Error("Please enter the service address.");
  }

  if (
    !Number.isInteger(booking.guardsNeeded) ||
    booking.guardsNeeded < 1 ||
    booking.guardsNeeded > 100
  ) {
    throw new Error("Enter between 1 and 100 guards.");
  }

  if (!clean(booking.eventType) || !clean(booking.serviceType)) {
    throw new Error("Please select an event and security service.");
  }

  const validTime = (time: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(time);

  if (
    !validTime(booking.startTime) ||
    !validTime(booking.endTime) ||
    booking.endTime <= booking.startTime
  ) {
    throw new Error(
      "Please enter valid 24-hour times, with the end time later than the start time."
    );
  }

  if (clean(booking.instructions).length > 2000) {
    throw new Error("Special instructions cannot exceed 2,000 characters.");
  }

  if (booking.privateInvestigation && !clean(booking.investigationDetails)) {
    throw new Error("Please provide details for the private investigation.");
  }

  if (booking.vipRequired && !clean(booking.vipNames)) {
    throw new Error(
      "Please provide the VIP names or identifying information."
    );
  }

  if (booking.alcoholServed && !clean(booking.alcoholCredential)) {
    throw new Error(
      "Please specify the preferred alcohol-related qualification."
    );
  }

  const bookingRef = doc(collection(db, "bookings"));
  const listingRef = doc(collection(db, "listings"));

  const privateBooking = {
    ...booking,

    date: clean(booking.date),
    eventDate: clean(booking.eventDate),

    startTime: clean(booking.startTime),
    eventTime: clean(booking.eventTime || booking.startTime),
    endTime: clean(booking.endTime),

    guards: booking.guards,
    guardsNeeded: booking.guardsNeeded,

    address: clean(booking.address),

    eventType: clean(booking.eventType),
    serviceType: clean(booking.serviceType),

    details: clean(booking.details),
    instructions: clean(booking.instructions),

    investigationDetails: clean(booking.investigationDetails),

    vipNames: clean(booking.vipNames),
    vipDetails: clean(booking.vipDetails),

    movingFrom: clean(booking.movingFrom),
    movingTo: clean(booking.movingTo),
    movingDate: clean(booking.movingDate),
    movingAccess: clean(booking.movingAccess),
    itemsToProtect: clean(booking.itemsToProtect),

    alcoholRequirements: clean(booking.alcoholRequirements),
    alcoholCredential: clean(booking.alcoholCredential),

    expectedGuests: clean(booking.expectedGuests),
    ageRestrictions: clean(booking.ageRestrictions),
    accessRequirements: clean(booking.accessRequirements),

    userId: user.uid,
    status: "Listed" as BookingStatus,
    createdAt: serverTimestamp(),
  };

  const publicListing = {
    bookingId: bookingRef.id,
    clientId: user.uid,

    eventType: clean(booking.eventType),
    serviceType: clean(booking.serviceType),

    date: clean(booking.date),
    startTime: clean(booking.startTime),
    endTime: clean(booking.endTime),

    city: extractCity(booking.address),

    guardsNeeded: booking.guardsNeeded,

    description: clean(booking.details).slice(0, 220),

    status: "Open" as ListingStatus,
    createdAt: serverTimestamp(),
  };

  const batch = writeBatch(db);

  batch.set(bookingRef, privateBooking);
  batch.set(listingRef, publicListing);

  await batch.commit();

  return bookingRef.id;
}

/* =========================================================
   CANCEL BOOKING
========================================================= */

export async function cancelBooking(bookingId: string): Promise<void> {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please log in before cancelling a booking.");
  }

  const bookingRef = doc(db, "bookings", bookingId);
  const bookingSnapshot = await getDoc(bookingRef);

  if (!bookingSnapshot.exists()) {
    throw new Error("This booking could not be found.");
  }

  const data = bookingSnapshot.data();

  if (data.userId !== user.uid) {
    throw new Error("You are not authorized to cancel this booking.");
  }

  const cancellableStatuses: BookingStatus[] = [
    "Listed",
    "AwaitingClientApproval",
    "ClientApproved",
    "Staffing",
  ];

  if (!cancellableStatuses.includes(data.status)) {
    throw new Error(
      "This booking can no longer be cancelled from your account."
    );
  }

  // Query only this client's listings. This is important because
  // Firestore security rules must be able to prove that the
  // returned listing documents belong to the signed-in client.
  const listingsQuery = query(
    collection(db, "listings"),
    where("bookingId", "==", bookingId),
    where("clientId", "==", user.uid)
  );

  const listingSnapshot = await getDocs(listingsQuery);

  const batch = writeBatch(db);

  batch.update(bookingRef, {
    status: "Cancelled",
    cancelledAt: serverTimestamp(),
  });

  listingSnapshot.docs.forEach((listing) => {
    if (listing.data().status === "Open") {
      batch.update(listing.ref, {
        status: "Cancelled",
      });
    }
  });

  await batch.commit();
}

/* =========================================================
   CLIENT BOOKINGS REAL-TIME SUBSCRIPTION
========================================================= */

export function subscribeToBookings(
  onBookings: (bookings: SecurityBooking[]) => void,
  onError?: (error: Error) => void
): () => void {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please log in to view your bookings.");
  }

  const bookingsQuery = query(
    collection(db, "bookings"),
    where("userId", "==", user.uid)
  );

  return onSnapshot(
    bookingsQuery,
    (snapshot) => {
      const bookings = snapshot.docs.map(
        (document) =>
          ({
            ...(document.data() as Omit<SecurityBooking, "id">),
            id: document.id,
          }) as SecurityBooking
      );

      bookings.sort(
        (a, b) =>
          (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)
      );

      onBookings(bookings);
    },
    (error) => {
      onError?.(error);
    }
  );
}

/* =========================================================
   PUBLIC LISTINGS REAL-TIME SUBSCRIPTION
========================================================= */

export function subscribeToPublicListings(
  onListings: (listings: PublicListing[]) => void,
  onError?: (error: Error) => void
): () => void {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please log in to view listings.");
  }

  const listingsQuery = query(
    collection(db, "listings"),
    where("status", "==", "Open")
  );

  return onSnapshot(
    listingsQuery,
    (snapshot) => {
      const listings = snapshot.docs.map(
        (document) =>
          ({
            ...(document.data() as Omit<PublicListing, "id">),
            id: document.id,
          }) as PublicListing
      );

      listings.sort(
        (a, b) =>
          (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)
      );

      onListings(listings);
    },
    (error) => {
      onError?.(error);
    }
  );
}