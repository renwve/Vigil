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
  type FirestoreError,
} from "firebase/firestore";

// =====================================================
// TYPES
// =====================================================

export type AdminRequestResponse = "Approved" | "Declined";

export type ClientNotification = {
  id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  read: boolean;
  bookingId?: string;
  requestId?: string;
  createdAt: Timestamp | null;
};

// =====================================================
// AUTH HELPER
// =====================================================

function getCurrentUserId(): string {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("You must be signed in.");
  }

  return user.uid;
}

// =====================================================
// SUBSCRIBE TO CLIENT NOTIFICATIONS
// =====================================================

export function subscribeToClientNotifications(
  onNotifications: (items: ClientNotification[]) => void,
  onError?: (error: FirestoreError) => void
): () => void {
  const userId = getCurrentUserId();

  const notificationsQuery = query(
    collection(db, "notifications"),
    where("userId", "==", userId)
  );

  return onSnapshot(
    notificationsQuery,
    (snapshot) => {
      const notifications: ClientNotification[] = snapshot.docs.map(
        (notificationDocument) => {
          const data = notificationDocument.data();

          return {
            id: notificationDocument.id,
            userId: typeof data.userId === "string" ? data.userId : userId,
            type: typeof data.type === "string" ? data.type : "general",
            title:
              typeof data.title === "string" ? data.title : "Notification",
            message: typeof data.message === "string" ? data.message : "",
            read: data.read === true,
            bookingId:
              typeof data.bookingId === "string" ? data.bookingId : undefined,
            requestId:
              typeof data.requestId === "string" ? data.requestId : undefined,
            createdAt:
              data.createdAt instanceof Timestamp ? data.createdAt : null,
          };
        }
      );

      // Newest notifications first.
      notifications.sort((a, b) => {
        const aTime = a.createdAt?.toMillis() ?? 0;
        const bTime = b.createdAt?.toMillis() ?? 0;

        return bTime - aTime;
      });

      onNotifications(notifications);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        console.error("Notification subscription error:", error);
      }
    }
  );
}

// =====================================================
// MARK A NOTIFICATION AS READ
// =====================================================

export async function markNotificationRead(
  notificationId: string
): Promise<void> {
  const userId = getCurrentUserId();

  if (!notificationId.trim()) {
    throw new Error("A notification ID is required.");
  }

  const notificationRef = doc(db, "notifications", notificationId);

  await updateDoc(notificationRef, {
    read: true,
  });
}

// =====================================================
// RESPOND TO ADMIN REQUEST
// =====================================================

export async function respondToAdminRequest(
  bookingId: string,
  requestId: string,
  approved: boolean
): Promise<void> {
  const userId = getCurrentUserId();

  if (!bookingId?.trim() || !requestId?.trim()) {
    throw new Error("The request information is incomplete.");
  }

  const adminRequestRef = doc(db, "adminRequests", requestId);
  const bookingRef = doc(db, "bookings", bookingId);

  // -------------------------------------------------
  // READ AND VALIDATE ADMIN REQUEST
  // -------------------------------------------------

  const requestSnapshot = await getDoc(adminRequestRef);

  if (!requestSnapshot.exists()) {
    throw new Error("This admin request could not be found.");
  }

  const requestData = requestSnapshot.data();

  if (requestData.clientId !== userId) {
    throw new Error("You are not authorized to respond to this request.");
  }

  if (requestData.bookingId !== bookingId) {
    throw new Error("This request does not match the selected booking.");
  }

  if (requestData.status !== "Pending") {
    throw new Error("You have already responded to this request.");
  }

  // -------------------------------------------------
  // READ AND VALIDATE BOOKING
  // -------------------------------------------------

  const bookingSnapshot = await getDoc(bookingRef);

  if (!bookingSnapshot.exists()) {
    throw new Error("The associated booking could not be found.");
  }

  const bookingData = bookingSnapshot.data();

  if (bookingData.userId !== userId) {
    throw new Error("You are not authorized to update this booking.");
  }

  if (bookingData.status !== "AwaitingClientApproval") {
    throw new Error("This booking is no longer waiting for your response.");
  }

  // -------------------------------------------------
  // FIND THE MATCHING PUBLIC LISTING
  // -------------------------------------------------

  const listingsQuery = query(
    collection(db, "listings"),
    where("bookingId", "==", bookingId),
    where("clientId", "==", userId)
  );

  const listingsSnapshot = await getDocs(listingsQuery);

  // -------------------------------------------------
  // FIND MATCHING NOTIFICATIONS
  // -------------------------------------------------

  const notificationsQuery = query(
    collection(db, "notifications"),
    where("userId", "==", userId),
    where("requestId", "==", requestId)
  );

  const notificationsSnapshot = await getDocs(notificationsQuery);

  // -------------------------------------------------
  // CREATE BATCH
  // -------------------------------------------------

  const batch = writeBatch(db);

  if (approved) {
    // Admin request: Pending -> Approved
    batch.update(adminRequestRef, {
      status: "Approved",
      respondedAt: serverTimestamp(),
    });

    // Booking: AwaitingClientApproval -> ClientApproved
    batch.update(bookingRef, {
      status: "ClientApproved",
    });

    // The listing is already Private.
    // Admin can now release the booking to employees.
  } else {
    // Admin request: Pending -> Declined
    batch.update(adminRequestRef, {
      status: "Declined",
      respondedAt: serverTimestamp(),
    });

    // Booking: AwaitingClientApproval -> Listed
    batch.update(bookingRef, {
      status: "Listed",
    });

    // Reopen the listing.
    listingsSnapshot.docs.forEach((listingDocument) => {
      if (listingDocument.data().status === "Private") {
        batch.update(listingDocument.ref, {
          status: "Open",
        });
      }
    });
  }

  // -------------------------------------------------
  // MARK MATCHING NOTIFICATIONS AS READ
  // -------------------------------------------------

  notificationsSnapshot.docs.forEach((notificationDocument) => {
    if (notificationDocument.data().read !== true) {
      batch.update(notificationDocument.ref, {
        read: true,
      });
    }
  });

  // -------------------------------------------------
  // COMMIT ALL CHANGES
  // -------------------------------------------------

  await batch.commit();
}