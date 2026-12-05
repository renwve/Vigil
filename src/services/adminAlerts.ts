import {
  collection,
  onSnapshot,
  query,
  where,
  type DocumentData,
  type Query,
  type QuerySnapshot,
  type FirestoreError,
  Timestamp,
} from "firebase/firestore";

import { auth, db } from "../lib/firebase";

// =====================================================
// ADMIN ALERT TYPE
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

// =====================================================
// FIRESTORE DOCUMENT TYPE
// =====================================================

type AdminRequestDocument = DocumentData & {
  bookingId?: string;
  clientId?: string;
  adminId?: string;
  status?: string;
  createdAt?: Timestamp | null;
  respondedAt?: Timestamp | null;
};

// =====================================================
// SUBSCRIBE TO ADMIN ALERTS
// =====================================================

export function subscribeToAdminAlerts(
  onUpdate: (alerts: AdminAlert[]) => void,
  onError?: (error: FirestoreError) => void
): () => void {
  const adminId = auth.currentUser?.uid;

  if (!adminId) {
    onError?.({
      name: "FirebaseError",
      message: "No administrator is currently signed in.",
      code: "unauthenticated",
      customData: {},
    } as FirestoreError);

    return () => {};
  }

  const requestsQuery: Query<DocumentData> = query(
    collection(db, "adminRequests"),
    where("adminId", "==", adminId)
  );

  const unsubscribe = onSnapshot(
    requestsQuery,
    (snapshot: QuerySnapshot<DocumentData>) => {
      const alerts: AdminAlert[] = snapshot.docs.map((requestDoc) => {
        const data: AdminRequestDocument = requestDoc.data();

        return {
          id: requestDoc.id,
          bookingId: typeof data.bookingId === "string" ? data.bookingId : "",
          clientId: typeof data.clientId === "string" ? data.clientId : "",
          adminId: typeof data.adminId === "string" ? data.adminId : adminId,
          status: typeof data.status === "string" ? data.status : "Pending",
          createdAt:
            data.createdAt instanceof Timestamp ? data.createdAt : null,
          respondedAt:
            data.respondedAt instanceof Timestamp ? data.respondedAt : null,
        };
      });

      alerts.sort((a, b) => {
        const dateA = a.createdAt?.toMillis() ?? 0;
        const dateB = b.createdAt?.toMillis() ?? 0;

        return dateB - dateA;
      });

      onUpdate(alerts);
    },
    (error: FirestoreError) => {
      console.error("Admin alerts subscription failed:", error);
      onError?.(error);
    }
  );

  return unsubscribe;
}