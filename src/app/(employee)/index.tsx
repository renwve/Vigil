
import React, { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";

import HomeFeed, {
  type HomeFeedItem,
} from "../../components/SharedHomeScreen";

import { auth, db } from "../../lib/firebase";

import {
  subscribeToOpenListings,
  type EmployeeListing,
} from "../../services/employee";

export default function EmployeeHomeScreen() {
  const [name, setName] = useState("Employee");
  const [items, setItems] = useState<HomeFeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let unsubscribeListings: (() => void) | undefined;

    // Resolve a user's name from their profile document.
    async function getProfileName(
      collectionName: string,
      userId: string
    ): Promise<string | null> {
      try {
        const snapshot = await getDoc(
          doc(db, collectionName, userId)
        );

        if (!snapshot.exists()) return null;

        const data = snapshot.data();

        const possibleName =
          data.name || data.displayName || data.fullName;

        if (
          typeof possibleName === "string" &&
          possibleName.trim()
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

    // Load the employee's own name.
    async function loadEmployeeName(userId: string) {
      const currentUser = auth.currentUser;

      let employeeName =
        currentUser?.displayName || "Employee";

      const profileName = await getProfileName("users", userId);

      if (profileName) {
        employeeName = profileName;
      }

      if (!active) return;

      setName(employeeName);
    }

    // Build the employee feed from public client listings.
    async function loadListings(listings: EmployeeListing[]) {
      try {
        const feedItems = await Promise.all(
          listings.map(async (listing) => {
            let clientName = "Client";

            if (listing.clientId) {
              // First, check the public profile.
              const publicName = await getProfileName(
                "publicProfiles",
                listing.clientId
              );

              if (publicName) {
                clientName = publicName;
              } else {
                // Fall back to the client's user profile.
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

        setItems(feedItems);
        setError(null);
        setLoading(false);
      } catch (feedError) {
        if (!active) return;

        console.error(
          "Could not build employee feed:",
          feedError
        );

        setError(
          feedError instanceof Error
            ? feedError.message
            : "Unable to load client listings."
        );

        setLoading(false);
      }
    }

    // Wait until Firebase confirms the authentication state.
    const unsubscribeAuth = onAuthStateChanged(
      auth,
      async (user) => {
        if (!active) return;

        // User is not signed in.
        if (!user) {
          setError("You must be signed in to view listings.");
          setLoading(false);
          return;
        }

        setError(null);
        setLoading(true);

        // Load employee name.
        await loadEmployeeName(user.uid);

        if (!active) return;

        // Prevent duplicate subscriptions.
        if (unsubscribeListings) {
          unsubscribeListings();
          unsubscribeListings = undefined;
        }

        try {
          // Subscribe to all open public client listings.
          unsubscribeListings = subscribeToOpenListings(
            (listings: EmployeeListing[]) => {
              if (!active) return;

              console.log(
                "Open client listings received:",
                listings.length
              );

              loadListings(listings);
            },
            (subscriptionError) => {
              if (!active) return;

              console.error(
                "Employee listing subscription failed:",
                subscriptionError
              );

              setError(subscriptionError.message);
              setLoading(false);
            }
          );
        } catch (subscriptionError) {
          if (!active) return;

          console.error(
            "Could not subscribe to employee listings:",
            subscriptionError
          );

          setError(
            subscriptionError instanceof Error
              ? subscriptionError.message
              : "Unable to connect to client listings."
          );

          setLoading(false);
        }
      }
    );

    return () => {
      active = false;
      unsubscribeAuth();

      if (unsubscribeListings) {
        unsubscribeListings();
      }
    };
  }, []);

  return (
    <HomeFeed
      name={name}
      subtitle="Explore security requests and opportunities."
      items={items}
      loading={loading}
      error={error}
      emptyTitle="No client listings right now"
      emptyMessage="New security requests from clients will appear here when they become available."
      showAction={false}
    />
  );
}