import { auth, db } from "../lib/firebase";

import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Query,
  type QuerySnapshot,
  type FirestoreError,
} from "firebase/firestore";

// =====================================================
// ADMIN HELPER
// =====================================================

function getAdminId(): string {
  const adminId = auth.currentUser?.uid;

  if (!adminId) {
    throw new Error("No administrator is currently signed in.");
  }

  return adminId;
}

// =====================================================
// SHARED ERROR HANDLER
// =====================================================

function handleSubscriptionError(
  error: FirestoreError,
  onError?: (error: Error) => void
): void {
  console.error("Admin Firestore subscription failed:", error);
  onError?.(error);
}

// =====================================================
// ADMIN ALERTS
// =====================================================

export type AdminAlert = {
  id: string;
  bookingId: string;
  clientId: string;
  adminId: string;
  status: string;
  createdAt: Timestamp | null;
  respondedAt: Timestamp | null;
};

type AdminRequestDocument = {
  bookingId?: string;
  clientId?: string;
  adminId?: string;
  status?: string;
  createdAt?: Timestamp | null;
  respondedAt?: Timestamp | null;
};

export function subscribeToAdminAlerts(
  onUpdate: (alerts: AdminAlert[]) => void,
  onError?: (error: Error) => void
): () => void {
  let adminId: string;

  try {
    adminId = getAdminId();
  } catch (error) {
    onError?.(
      error instanceof Error
        ? error
        : new Error("Unable to identify the administrator.")
    );

    return () => {};
  }

  const requestsQuery: Query<DocumentData> = query(
    collection(db, "adminRequests"),
    where("adminId", "==", adminId)
  );

  return onSnapshot(
    requestsQuery,
    (snapshot: QuerySnapshot<DocumentData>) => {
      const alerts: AdminAlert[] = snapshot.docs.map((requestDoc) => {
        const data = requestDoc.data() as AdminRequestDocument;

        return {
          id: requestDoc.id,
          bookingId: data.bookingId ?? "",
          clientId: data.clientId ?? "",
          adminId: data.adminId ?? adminId,
          status: data.status ?? "Pending",
          createdAt:
            data.createdAt instanceof Timestamp ? data.createdAt : null,
          respondedAt:
            data.respondedAt instanceof Timestamp ? data.respondedAt : null,
        };
      });

      alerts.sort(
        (a, b) =>
          (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0)
      );

      onUpdate(alerts);
    },
    (error: FirestoreError) => {
      handleSubscriptionError(error, onError);
    }
  );
}

// =====================================================
// ADMIN EMPLOYEES
// =====================================================

export type WeeklyAvailability = {
  sunday: boolean;
  monday: boolean;
  tuesday: boolean;
  wednesday: boolean;
  thursday: boolean;
  friday: boolean;
  saturday: boolean;
};

export type AdminEmployee = {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  availability: string;
  weeklyAvailability: WeeklyAvailability;
  unavailableDates: string[];
};

type AdminEmployeeDocument = {
  name?: string;
  email?: string;
  phone?: string;
  role?: string;
  availability?: string;

  weeklyAvailability?: Partial<WeeklyAvailability>;
  unavailableDates?: string[];
};

const DEFAULT_WEEKLY_AVAILABILITY: WeeklyAvailability = {
  sunday: false,
  monday: false,
  tuesday: false,
  wednesday: false,
  thursday: false,
  friday: false,
  saturday: false,
};

export function subscribeToAdminEmployees(
  onUpdate: (employees: AdminEmployee[]) => void,
  onError?: (error: Error) => void
): () => void {
  try {
    getAdminId();
  } catch (error) {
    onError?.(
      error instanceof Error
        ? error
        : new Error("No administrator is signed in.")
    );

    return () => {};
  }

  const employeesQuery: Query<DocumentData> = query(
    collection(db, "users"),
    where("role", "in", ["employee", "independent_security_guard"])
  );

  return onSnapshot(
    employeesQuery,
    (snapshot: QuerySnapshot<DocumentData>) => {
      const employees: AdminEmployee[] = snapshot.docs.map((employeeDoc) => {
        const data = employeeDoc.data() as AdminEmployeeDocument;

        const savedAvailability = data.weeklyAvailability ?? {};

        const weeklyAvailability: WeeklyAvailability = {
          sunday:
            savedAvailability.sunday ?? DEFAULT_WEEKLY_AVAILABILITY.sunday,
          monday:
            savedAvailability.monday ?? DEFAULT_WEEKLY_AVAILABILITY.monday,
          tuesday:
            savedAvailability.tuesday ?? DEFAULT_WEEKLY_AVAILABILITY.tuesday,
          wednesday:
            savedAvailability.wednesday ??
            DEFAULT_WEEKLY_AVAILABILITY.wednesday,
          thursday:
            savedAvailability.thursday ?? DEFAULT_WEEKLY_AVAILABILITY.thursday,
          friday:
            savedAvailability.friday ?? DEFAULT_WEEKLY_AVAILABILITY.friday,
          saturday:
            savedAvailability.saturday ?? DEFAULT_WEEKLY_AVAILABILITY.saturday,
        };

        return {
          id: employeeDoc.id,
          name: data.name ?? "Unnamed Employee",
          email: data.email ?? "",
          phone: data.phone ?? "",
          role: data.role ?? "employee",
          availability: data.availability ?? "unavailable",
          weeklyAvailability,
          unavailableDates: Array.isArray(data.unavailableDates)
            ? data.unavailableDates
            : [],
        };
      });

      employees.sort((a, b) => a.name.localeCompare(b.name));

      onUpdate(employees);
    },
    (error: FirestoreError) => {
      handleSubscriptionError(error, onError);
    }
  );
}

// =====================================================
// ADMIN BOOKING TYPES
// =====================================================

export type AdminBooking = {
  id: string;
  userId: string;

  eventType: string;
  serviceType: string;

  date: string;
  eventDate: string;

  startTime: string;
  eventTime: string;
  endTime: string;

  address: string;

  guardsNeeded: number | string;
  guards: number | string;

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

  status: string;

  employeeId: string;
  employeeName: string;
  employeeResponse: string;
  employeeClockStatus: string;

  createdAt: Timestamp | null;
};

type AdminBookingDocument = {
  userId?: string;

  eventType?: string;
  serviceType?: string;

  date?: string;
  eventDate?: string;

  startTime?: string;
  eventTime?: string;
  endTime?: string;

  address?: string;

  guardsNeeded?: number | string;
  guards?: number | string;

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

  status?: string;

  employeeId?: string;
  employeeName?: string;
  employeeResponse?: string;
  employeeClockStatus?: string;

  createdAt?: Timestamp | null;
};

// =====================================================
// ADMIN BOOKINGS
// =====================================================

const ADMIN_VISIBLE_BOOKING_STATUSES = [
  "Pending",
  "ClientApproved",
  "Staffing",
  "Confirmed",
  "Completed",
  "Cancelled",
];

export function subscribeToAdminBookings(
  onUpdate: (bookings: AdminBooking[]) => void,
  onError?: (error: Error) => void
): () => void {
  try {
    getAdminId();
  } catch (error) {
    onError?.(
      error instanceof Error
        ? error
        : new Error("Unable to identify the administrator.")
    );

    return () => {};
  }

  const bookingsQuery: Query<DocumentData> = query(
    collection(db, "bookings"),
    where("status", "in", ADMIN_VISIBLE_BOOKING_STATUSES)
  );

  return onSnapshot(
    bookingsQuery,
    (snapshot: QuerySnapshot<DocumentData>) => {
      const bookings: AdminBooking[] = snapshot.docs.map((bookingDoc) => {
        const data = bookingDoc.data() as AdminBookingDocument;

        return {
          id: bookingDoc.id,
          userId: data.userId ?? "",

          eventType: data.eventType ?? "",
          serviceType: data.serviceType ?? "",

          date: data.date ?? "",
          eventDate: data.eventDate ?? "",

          startTime: data.startTime ?? "",
          eventTime: data.eventTime ?? "",
          endTime: data.endTime ?? "",

          address: data.address ?? "",

          guardsNeeded: data.guardsNeeded ?? data.guards ?? "Not specified",

          guards: data.guards ?? data.guardsNeeded ?? "Not specified",

          details: data.details ?? "",
          instructions: data.instructions ?? "",

          uniformRequired: data.uniformRequired ?? false,

          privateInvestigation: data.privateInvestigation ?? false,

          investigationDetails: data.investigationDetails ?? "",

          vipRequired: data.vipRequired ?? false,
          vipNames: data.vipNames ?? "",
          vipDetails: data.vipDetails ?? "",

          movingFrom: data.movingFrom ?? "",
          movingTo: data.movingTo ?? "",
          movingDate: data.movingDate ?? "",
          movingAccess: data.movingAccess ?? "",
          itemsToProtect: data.itemsToProtect ?? "",

          alcoholServed: data.alcoholServed ?? false,
          alcoholRequirements: data.alcoholRequirements ?? "",
          alcoholCredential: data.alcoholCredential ?? "",

          expectedGuests: data.expectedGuests ?? "",
          ageRestrictions: data.ageRestrictions ?? "",
          accessRequirements: data.accessRequirements ?? "",

          status: data.status ?? "Pending",

          employeeId: data.employeeId ?? "",
          employeeName: data.employeeName ?? "",
          employeeResponse: data.employeeResponse ?? "",
          employeeClockStatus: data.employeeClockStatus ?? "",

          createdAt:
            data.createdAt instanceof Timestamp ? data.createdAt : null,
        };
      });

      bookings.sort(
        (a, b) =>
          (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0)
      );

      onUpdate(bookings);
    },
    (error: FirestoreError) => {
      handleSubscriptionError(error, onError);
    }
  );
}

// =====================================================
// PUBLIC LISTING TYPES
// =====================================================

export type AdminListing = {
  id: string;
  bookingId: string;
  clientId: string;
  clientName: string;

  eventType: string;
  serviceType: string;
  description: string;

  date: string;
  startTime: string;
  endTime: string;

  city: string;
  guardsNeeded: number;

  status: string;
  createdAt: Timestamp | null;
};

type AdminListingDocument = {
  bookingId?: string;
  clientId?: string;

  eventType?: string;
  serviceType?: string;

  description?: string;

  date?: string;
  startTime?: string;
  endTime?: string;

  city?: string;
  guardsNeeded?: number | string;

  status?: string;
  createdAt?: Timestamp | null;
};

// =====================================================
// OPEN PUBLIC LISTINGS
// =====================================================

export function subscribeToOpenListings(
  onUpdate: (listings: AdminListing[]) => void,
  onError?: (error: Error) => void
): () => void {
  try {
    getAdminId();
  } catch (error) {
    onError?.(
      error instanceof Error
        ? error
        : new Error("Unable to identify the administrator.")
    );

    return () => {};
  }

  const listingsQuery: Query<DocumentData> = query(
    collection(db, "listings"),
    where("status", "==", "Open")
  );

  let active = true;

  const unsubscribe = onSnapshot(
    listingsQuery,
    async (snapshot: QuerySnapshot<DocumentData>) => {
      try {
        const listings = await Promise.all(
          snapshot.docs.map(async (listingDoc) => {
            const data = listingDoc.data() as AdminListingDocument;

            const clientId = data.clientId ?? "";

            let clientName = "Vigil Community Member";

            if (clientId) {
              try {
                const clientSnapshot = await getDoc(
                  doc(db, "users", clientId)
                );

                if (clientSnapshot.exists()) {
                  const clientData = clientSnapshot.data();

                  if (typeof clientData.name === "string") {
                    clientName = clientData.name.trim() || clientName;
                  } else if (typeof clientData.displayName === "string") {
                    clientName =
                      clientData.displayName.trim() || clientName;
                  }
                }
              } catch (error) {
                console.warn("Unable to load client profile:", error);
              }
            }

            return {
              id: listingDoc.id,
              bookingId: data.bookingId ?? listingDoc.id,
              clientId,
              clientName,

              eventType: data.eventType ?? "",
              serviceType: data.serviceType ?? "",

              description: data.description ?? "",

              date: data.date ?? "",
              startTime: data.startTime ?? "",
              endTime: data.endTime ?? "",

              city: data.city ?? "",
              guardsNeeded: Number(data.guardsNeeded) || 1,

              status: data.status ?? "Open",

              createdAt:
                data.createdAt instanceof Timestamp ? data.createdAt : null,
            } satisfies AdminListing;
          })
        );

        if (!active) return;

        listings.sort(
          (a, b) =>
            (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0)
        );

        onUpdate(listings);
      } catch (error) {
        if (!active) return;

        onError?.(
          error instanceof Error
            ? error
            : new Error("Unable to load public listings.")
        );
      }
    },
    (error: FirestoreError) => {
      handleSubscriptionError(error, onError);
    }
  );

  return () => {
    active = false;
    unsubscribe();
  };
}

// =====================================================
// REQUEST MORE INFORMATION
// =====================================================

export async function requestMoreInfo(bookingId: string): Promise<void> {
  const adminId = getAdminId();

  if (!bookingId.trim()) {
    throw new Error("Booking ID is missing.");
  }

  const listingsQuery = query(
    collection(db, "listings"),
    where("bookingId", "==", bookingId),
    where("status", "==", "Open")
  );

  const listingsSnapshot = await getDocs(listingsQuery);

  if (listingsSnapshot.empty) {
    throw new Error("This public listing is no longer available.");
  }

  const listingDoc = listingsSnapshot.docs[0];
  const listingData = listingDoc.data();

  const clientId = listingData.clientId;

  if (typeof clientId !== "string" || !clientId) {
    throw new Error(
      "The client associated with this listing could not be found."
    );
  }

  const bookingRef = doc(db, "bookings", bookingId);
  const bookingSnapshot = await getDoc(bookingRef);

  if (!bookingSnapshot.exists()) {
    throw new Error("The associated booking could not be found.");
  }

  const bookingData = bookingSnapshot.data();

  if (bookingData.userId !== clientId) {
    throw new Error(
      "The listing and booking do not belong to the same client."
    );
  }

  if (bookingData.status !== "Listed") {
    throw new Error(
      "This booking is no longer available for an information request."
    );
  }

  const existingRequestQuery = query(
    collection(db, "adminRequests"),
    where("bookingId", "==", bookingId),
    where("status", "==", "Pending")
  );

  const existingRequests = await getDocs(existingRequestQuery);

  if (!existingRequests.empty) {
    throw new Error(
      "An information request has already been sent for this booking."
    );
  }

  const batch = writeBatch(db);

  const requestRef = doc(collection(db, "adminRequests"));

  const notificationRef = doc(collection(db, "notifications"));

  batch.set(requestRef, {
    bookingId,
    clientId,
    adminId,
    status: "Pending",
    createdAt: serverTimestamp(),
  });

  batch.set(notificationRef, {
    userId: clientId,
    type: "admin_request",
    title: "Additional Information Requested",
    message:
      "A Vigil administrator would like more information about your security booking. Please review the request and approve or decline it.",
    bookingId,
    requestId: requestRef.id,
    read: false,
    createdAt: serverTimestamp(),
  });

  batch.update(bookingRef, {
    status: "AwaitingClientApproval",
  });

  batch.update(listingDoc.ref, {
    status: "Private",
  });

  await batch.commit();
}

// =====================================================
// ADMIN PROFILE
// =====================================================

export type AdminProfile = {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
};

type AdminProfileDocument = {
  name?: string;
  email?: string;
  phone?: string;
  role?: string;
};

export async function getAdminProfile(): Promise<AdminProfile> {
  const adminId = getAdminId();

  const profileRef = doc(db, "users", adminId);
  const profileSnapshot = await getDoc(profileRef);

  if (!profileSnapshot.exists()) {
    throw new Error("Administrator profile could not be found.");
  }

  const data = profileSnapshot.data() as AdminProfileDocument;

  if (data.role !== "company_admin") {
    throw new Error(
      "This account is not registered as a company administrator."
    );
  }

  return {
    id: adminId,
    name: data.name ?? auth.currentUser?.displayName ?? "Administrator",
    email: data.email ?? auth.currentUser?.email ?? "",
    phone: data.phone ?? "",
    role: data.role,
  };
}

// =====================================================
// RELEASE BOOKING TO EMPLOYEES
// =====================================================

export async function releaseBookingToEmployees(
  bookingId: string
): Promise<void> {
  getAdminId();

  if (!bookingId.trim()) {
    throw new Error("A booking ID is required.");
  }

  const bookingRef = doc(db, "bookings", bookingId);
  const bookingSnapshot = await getDoc(bookingRef);

  if (!bookingSnapshot.exists()) {
    throw new Error("This booking could not be found.");
  }

  const booking = bookingSnapshot.data();

  if (booking.status !== "ClientApproved") {
    throw new Error(
      "Only client-approved bookings can be released to employees."
    );
  }

  if (booking.employeeId && typeof booking.employeeId === "string") {
    throw new Error(
      "This booking has already been assigned to an employee."
    );
  }

  await updateDoc(bookingRef, {
    status: "Staffing",
    staffingReleasedAt: serverTimestamp(),
  });
}

// =====================================================
// UPDATE ADMIN PROFILE
// =====================================================

export async function updateAdminProfile(updates: {
  name?: string;
  phone?: string;
}): Promise<void> {
  const adminId = getAdminId();

  const profileRef = doc(db, "users", adminId);
  const profileSnapshot = await getDoc(profileRef);

  if (!profileSnapshot.exists()) {
    throw new Error("Administrator profile could not be found.");
  }

  if (profileSnapshot.data().role !== "company_admin") {
    throw new Error("This account is not an administrator.");
  }

  const safeUpdates: {
    name?: string;
    phone?: string;
  } = {};

  if (updates.name !== undefined) {
    const cleanName = updates.name.trim();

    if (!cleanName) {
      throw new Error("Name cannot be empty.");
    }

    safeUpdates.name = cleanName;
  }

  if (updates.phone !== undefined) {
    safeUpdates.phone = updates.phone.trim();
  }

  if (Object.keys(safeUpdates).length === 0) {
    return;
  }

  await updateDoc(profileRef, safeUpdates);
}