import React, { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";

import HomeFeed, { type HomeFeedItem } from "../../components/SharedHomeScreen";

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

    async function loadEmployeeName() {
      const user = auth.currentUser;

      if (!user) {
        if (active) {
          setError("You must be signed in to view listings.");
          setLoading(false);
        }
        return;
      }

      try {
        const snapshot = await getDoc(doc(db, "users", user.uid));

        if (!active) return;

        const data = snapshot.exists() ? snapshot.data() : {};

        setName(
          typeof data.name === "string" && data.name.trim()
            ? data.name.trim()
            : user.displayName || "Employee"
        );
      } catch (loadError) {
        console.error("Could not load employee profile:", loadError);

        if (active && user.displayName) {
          setName(user.displayName);
        }
      }
    }

    loadEmployeeName();

    const unsubscribe = subscribeToOpenListings(
      async (listings: EmployeeListing[]) => {
        try {
          const feedItems = await Promise.all(
            listings.map(async (listing) => {
              let clientName = "Vigil Client";

              if (listing.clientId) {
                try {
                  const publicProfileSnapshot = await getDoc(
                    doc(db, "publicProfiles", listing.clientId)
                  );

                  if (publicProfileSnapshot.exists()) {
                    const profileData = publicProfileSnapshot.data();

                    if (
                      typeof profileData.name === "string" &&
                      profileData.name.trim()
                    ) {
                      clientName = profileData.name.trim();
                    }
                  }
                } catch (profileError) {
                  console.warn(
                    "Could not load public client profile:",
                    profileError
                  );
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

          console.error("Could not build employee feed:", feedError);

          setError(
            feedError instanceof Error
              ? feedError.message
              : "Unable to load client listings."
          );

          setLoading(false);
        }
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

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return (
    <HomeFeed
      name={name}
      subtitle="Explore security requests and discover opportunities from clients."
      items={items}
      loading={loading}
      error={error}
      emptyTitle="No client listings right now"
      emptyMessage="New security requests from clients will appear here when they become available."
      showAction={false}
    />
  );
}