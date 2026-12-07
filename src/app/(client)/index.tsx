
import React, { useEffect, useRef, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { router } from "expo-router";

import HomeFeed, {
  type HomeFeedItem,
} from "../../components/SharedHomeScreen";

import { auth, db } from "../../lib/firebase";

import {
  subscribeToBookings,
  subscribeToPublicListings,
  type SecurityBooking,
  type PublicListing,
} from "../../services/bookings";

export default function ClientHomeScreen() {
  const [name, setName] = useState("Client");
  const [items, setItems] = useState<HomeFeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const ownItemsRef = useRef<HomeFeedItem[]>([]);
  const publicItemsRef = useRef<HomeFeedItem[]>([]);
  const nameRef = useRef("Client");

  useEffect(() => {
    let active = true;
    let ownLoaded = false;
    let publicLoaded = false;

    // Get the authenticated user once and retain non-null values.
    const currentUser = auth.currentUser;

    if (!currentUser) {
      setError("You must be signed in to view listings.");
      setLoading(false);
      return;
    }

    const userId = currentUser.uid;
    const fallbackName = currentUser.displayName || "Client";

    async function getProfileName(
      collectionName: string,
      profileId: string
    ): Promise<string | null> {
      try {
        const snapshot = await getDoc(
          doc(db, collectionName, profileId)
        );

        if (!snapshot.exists()) return null;

        const data = snapshot.data();

        const possibleName =
          data.name || data.displayName || data.fullName;

        if (
          typeof possibleName === "string" &&
          possibleName.trim().length > 0
        ) {
          return possibleName.trim();
        }

        return null;
      } catch (profileError) {
        console.warn(
          `Could not load profile from ${collectionName}:`,
          profileError
        );

        return null;
      }
    }

    function updateFeed() {
      if (!active) return;

      // Update own booking names in case the profile loaded after bookings.
      const updatedOwnItems = ownItemsRef.current.map((item) => ({
        ...item,
        personName: nameRef.current,
      }));

      ownItemsRef.current = updatedOwnItems;

      setItems([
        ...updatedOwnItems,
        ...publicItemsRef.current,
      ]);

      if (ownLoaded && publicLoaded) {
        setLoading(false);
        setError(null);
      }
    }

    async function loadClientName() {
      let resolvedName = fallbackName;

      const profileName = await getProfileName("users", userId);

      if (profileName) {
        resolvedName = profileName;
      }

      if (!active) return;

      nameRef.current = resolvedName;
      setName(resolvedName);

      updateFeed();
    }

    loadClientName();

    // Subscribe to the current client's private bookings.
    const unsubscribeBookings = subscribeToBookings(
      (bookings: SecurityBooking[]) => {
        if (!active) return;

        ownItemsRef.current = bookings.map((booking) => {
          const data = booking as unknown as Record<string, any>;

          return {
            id: booking.id,
            personName: nameRef.current,
            personSubtitle: "Your security request",
            eventType: booking.eventType || "Security request",
            serviceType: booking.serviceType || "Security service",
            description: data.description || data.details || "",
            date: booking.date,
            startTime: booking.startTime,
            endTime: booking.endTime,
            location: booking.address || "Location not specified",
            guardsNeeded:
              data.guardsNeeded || data.guards || 1,
            status: booking.status,
            actionLabel: "Manage request",
            onAction: () => router.push("/book" as any),
          };
        });

        ownLoaded = true;
        updateFeed();
      },
      (subscriptionError) => {
        if (!active) return;

        console.error(
          "Client bookings subscription failed:",
          subscriptionError
        );

        setError(subscriptionError.message);
        setLoading(false);
      }
    );

    // Subscribe to all open public listings.
    const unsubscribeListings = subscribeToPublicListings(
      async (listings: PublicListing[]) => {
        try {
          // Do not show the current client's own listings twice.
          const otherClientsListings = listings.filter(
            (listing) => listing.clientId !== userId
          );

          const feedItems = await Promise.all(
            otherClientsListings.map(async (listing) => {
              let clientName = "Client";

              if (listing.clientId) {
                // Public profiles are the preferred source for names.
                const publicName = await getProfileName(
                  "publicProfiles",
                  listing.clientId
                );

                if (publicName) {
                  clientName = publicName;
                } else {
                  // Fallback in case the name is stored in users instead.
                  const userName = await getProfileName(
                    "users",
                    listing.clientId
                  );

                  if (userName) {
                    clientName = userName;
                  }
                }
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
              } satisfies HomeFeedItem;
            })
          );

          if (!active) return;

          publicItemsRef.current = feedItems;
          publicLoaded = true;

          updateFeed();
        } catch (feedError) {
          if (!active) return;

          console.error(
            "Could not build public client feed:",
            feedError
          );

          setError(
            feedError instanceof Error
              ? feedError.message
              : "Unable to load public listings."
          );

          setLoading(false);
        }
      },
      (subscriptionError) => {
        if (!active) return;

        console.error(
          "Public listings subscription failed:",
          subscriptionError
        );

        setError(subscriptionError.message);
        setLoading(false);
      }
    );

    return () => {
      active = false;
      unsubscribeBookings();
      unsubscribeListings();
    };
  }, []);

  return (
    <HomeFeed
      name={name}
      subtitle="Explore security requests and opportunities."
      items={items}
      loading={loading}
      error={error}
      emptyTitle="No requests available right now"
      emptyMessage="Your requests and new public security listings will appear here."
    />
  );
}
