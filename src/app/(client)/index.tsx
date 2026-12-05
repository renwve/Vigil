import React, { useEffect, useState } from "react";
import { Alert } from "react-native";
import { router } from "expo-router";
import { doc, getDoc } from "firebase/firestore";

import HomeFeed, { HomeFeedItem } from "../../components/SharedHomeScreen";
import { auth, db } from "../../lib/firebase";
import { SecurityBooking, subscribeToBookings } from "../../services/bookings";

export default function ClientHomeScreen() {
  const [name, setName] = useState("Client");
  const [items, setItems] = useState<HomeFeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadClientName() {
      const user = auth.currentUser;
      if (!user) return;

      try {
        const snapshot = await getDoc(doc(db, "users", user.uid));
        if (!active) return;

        const data = snapshot.exists() ? snapshot.data() : {};
        setName(
          typeof data.name === "string" && data.name.trim()
            ? data.name.trim()
            : user.displayName || "Client"
        );
      } catch {
        if (active && user.displayName) {
          setName(user.displayName);
        }
      }
    }

    loadClientName();

    const unsubscribe = subscribeToBookings(
      (bookings: SecurityBooking[]) => {
        if (!active) return;

        const feedItems: HomeFeedItem[] = bookings.map((booking) => {
          const data = booking as any;

          return {
            id: booking.id,
            personName: name,
            personSubtitle: "Your security request",
            eventType: booking.eventType || "Security request",
            serviceType: booking.serviceType || "Security service",
            description: data.description || data.details || "",
            date: booking.date,
            startTime: booking.startTime,
            endTime: booking.endTime,
            location: booking.address || "Location not specified",
            guardsNeeded: data.guardsNeeded || data.guards || 1,
            status: booking.status,
            actionLabel: "MANAGE REQUEST",
            onAction: () => router.push("/book" as any),
          };
        });

        setItems(feedItems);
        setLoading(false);
        setError(null);
      },
      (subscriptionError) => {
        if (!active) return;
        console.error("Client feed subscription failed:", subscriptionError);
        setError(subscriptionError.message);
        setLoading(false);
      }
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [name]);

  return (
    <HomeFeed
      name={name}
      subtitle="Keep up with your security requests and the latest booking updates."
      items={items}
      loading={loading}
      error={error}
      emptyTitle="Your feed is looking a little quiet"
      emptyMessage="Once you create a security request, it will appear here with updates as it moves through the booking process."
    />
  );
}