import React, { useEffect, useState } from "react";
import { Alert } from "react-native";
import { doc, getDoc } from "firebase/firestore";

import HomeFeed, { HomeFeedItem } from "../../components/SharedHomeScreen";
import { auth, db } from "../../lib/firebase";
import {
  AdminListing,
  requestMoreInfo,
  subscribeToOpenListings,
} from "../../services/admin";

export default function AdminHomeScreen() {
  const [name, setName] = useState("Admin");
  const [items, setItems] = useState<HomeFeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [requestingId, setRequestingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadAdminName() {
      const user = auth.currentUser;
      if (!user) return;

      try {
        const snapshot = await getDoc(doc(db, "users", user.uid));
        if (!active) return;

        const data = snapshot.exists() ? snapshot.data() : {};
        setName(
          typeof data.name === "string" && data.name.trim()
            ? data.name.trim()
            : user.displayName || "Admin"
        );
      } catch {
        if (active && user.displayName) {
          setName(user.displayName);
        }
      }
    }

    loadAdminName();

    const unsubscribe = subscribeToOpenListings(
      async (listings: AdminListing[]) => {
        const feedItems = await Promise.all(
          listings.map(async (listing) => {
            let clientName = "Vigil Client";

            try {
              const clientSnapshot = await getDoc(
                doc(db, "users", listing.clientId)
              );

              if (clientSnapshot.exists()) {
                const clientData = clientSnapshot.data();

                if (
                  typeof clientData.name === "string" &&
                  clientData.name.trim()
                ) {
                  clientName = clientData.name.trim();
                }
              }
            } catch (clientError) {
              console.warn("Could not load client name:", clientError);
            }

            return {
              id: listing.id,
              personName: clientName,
              personSubtitle: "Client · Security request",
              eventType: listing.eventType || "Security request",
              serviceType: listing.serviceType || "Security service",
              description: listing.description || "",
              date: listing.date,
              startTime: listing.startTime,
              endTime: listing.endTime,
              location: listing.city || "Location not specified",
              guardsNeeded: listing.guardsNeeded || 1,
              status: listing.status,
              actionLabel: "REQUEST MORE DETAILS",
              onAction: () => handleRequestMoreInfo(listing.bookingId),
            } satisfies HomeFeedItem;
          })
        );

        if (!active) return;

        setItems(feedItems);
        setLoading(false);
        setError(null);
      },
      (subscriptionError) => {
        if (!active) return;
        console.error("Admin feed subscription failed:", subscriptionError);
        setError(subscriptionError.message);
        setLoading(false);
      }
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  async function handleRequestMoreInfo(bookingId: string) {
    try {
      setRequestingId(bookingId);
      await requestMoreInfo(bookingId);

      Alert.alert(
        "Request sent",
        "The client has been notified that more information is needed."
      );
    } catch (e) {
      Alert.alert(
        "Unable to send request",
        e instanceof Error ? e.message : "Please try again."
      );
    } finally {
      setRequestingId(null);
    }
  }

  const displayItems = items.map((item) => ({
    ...item,
    actionLoading: requestingId === item.id,
  }));

  return (
    <HomeFeed
      name={name}
      subtitle="Explore security requests and help clients find the right coverage."
      items={displayItems}
      loading={loading}
      error={error}
      emptyTitle="No open requests right now"
      emptyMessage="New client security requests will appear here when they're posted."
    />
  );
}