
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  Vibration,
  View,
} from "react-native";
import { doc, getDoc } from "firebase/firestore";
import { Ionicons } from "@expo/vector-icons";

import HomeFeed, {
  type HomeFeedItem,
} from "../../components/SharedHomeScreen";

import { auth, db } from "../../lib/firebase";

import {
  AdminListing,
  requestMoreInfo,
  subscribeToOpenListings,
} from "../../services/admin";

import { useTheme } from "../../context/ThemeContext";
import { fonts, palette } from "../../theme";

type Feedback = {
  title: string;
  message: string;
  success: boolean;
};

export default function AdminHomeScreen() {
  const { colors } = useTheme();
  const s = useMemo(() => styles(colors), [colors]);

  const [name, setName] = useState("Admin");
  const [items, setItems] = useState<HomeFeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [requestingId, setRequestingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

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
        try {
          const feedItems = await Promise.all(
            listings.map(async (listing) => {
              let clientName = "Client";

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
                actionLabel: "Request more details",
                onAction: () =>
                  handleRequestMoreInfo(
                    listing.bookingId,
                    clientName,
                    listing.id
                  ),
              } satisfies HomeFeedItem;
            })
          );

          if (!active) return;

          setItems(feedItems);
          setLoading(false);
          setError(null);
        } catch (feedError) {
          if (!active) return;

          console.error("Could not build admin feed:", feedError);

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
          "Admin listing subscription failed:",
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

  async function handleRequestMoreInfo(
    bookingId: string,
    clientName: string,
    listingId: string
  ) {
    try {
      if (!bookingId) {
        throw new Error("This listing does not have a valid booking ID.");
      }

      setRequestingId(listingId);

      await requestMoreInfo(bookingId);

      Vibration.vibrate(100);

      setFeedback({
        title: "Request sent",
        message: `Your request has been sent to ${clientName}.`,
        success: true,
      });
    } catch (e) {
      setFeedback({
        title: "Unable to send request",
        message:
          e instanceof Error ? e.message : "Please try again.",
        success: false,
      });
    } finally {
      setRequestingId(null);
    }
  }

  function closeFeedback() {
    setFeedback(null);
  }

  const displayItems = items.map((item) => ({
    ...item,
    actionLoading: requestingId === item.id,
  }));

  return (
    <View style={s.container}>
      <HomeFeed
        name={name}
        subtitle="Explore security requests and opportunities."
        items={displayItems}
        loading={loading}
        error={error}
        emptyTitle="No open requests right now"
        emptyMessage="New client security requests will appear here when they're posted."
      />

      <Modal
        visible={feedback !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={closeFeedback}
      >
        <Pressable
          style={s.modalOverlay}
          onPress={closeFeedback}
        >
          <Pressable
            style={s.popupCard}
            onPress={closeFeedback}
          >
            <View
              style={[
                s.popupIcon,
                {
                  backgroundColor: feedback?.success
                    ? "rgba(21,154,114,0.13)"
                    : "rgba(217,74,85,0.12)",
                },
              ]}
            >
              <Ionicons
                name={
                  feedback?.success
                    ? "checkmark-circle"
                    : "alert-circle"
                }
                size={27}
                color={
                  feedback?.success
                    ? palette.success
                    : palette.danger
                }
              />
            </View>

            <Text style={s.popupTitle}>
              {feedback?.title}
            </Text>

            <Text style={s.popupMessage}>
              {feedback?.message}
            </Text>

            <Text style={s.popupHint}>
              Tap anywhere to close
            </Text>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = (c: any) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.background,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.48)",
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 30,
    },
    popupCard: {
      width: "100%",
      maxWidth: 330,
      backgroundColor: c.surface,
      borderRadius: 19,
      borderWidth: 1,
      borderColor: c.border,
      paddingHorizontal: 23,
      paddingTop: 23,
      paddingBottom: 18,
      alignItems: "center",
    },
    popupIcon: {
      width: 53,
      height: 53,
      borderRadius: 17,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 13,
    },
    popupTitle: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 16,
      textAlign: "center",
    },
    popupMessage: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 11,
      lineHeight: 17,
      textAlign: "center",
      marginTop: 7,
    },
    popupHint: {
      color: c.muted,
      fontFamily: fonts.medium,
      fontSize: 9,
      marginTop: 17,
      opacity: 0.8,
    },
  });
