import React, { useEffect, useState } from "react";

import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

import PageHeader from "../../components/PageHeader";

import {
  EmployeeBooking,
  subscribeToPendingBookings,
} from "../../services/employee";

import { useTheme } from "../../context/ThemeContext";
import { fonts, palette } from "../../theme";

export default function EmployeeAlerts() {
  const { colors } = useTheme();
  const router = useRouter();
  const s = styles(colors);

  const [bookings, setBookings] = useState<EmployeeBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const unsubscribe = subscribeToPendingBookings(
      (items) => {
        if (!active) return;

        setBookings(items);
        setLoading(false);
        setError(null);
      },
      (subscriptionError) => {
        if (!active) return;

        console.error(
          "Employee alerts subscription failed:",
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

  function openShift(bookingId: string) {
    router.push(`/(employee)/shift/${bookingId}` as never);
  }

  return (
    <View style={s.container}>
      <PageHeader />

      <ScrollView
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={s.eyebrow}>STAY INFORMED</Text>
        <Text style={s.heading}>Alerts</Text>

        <Text style={s.subtitle}>
          New security assignments and opportunities available to you.
        </Text>

        {loading ? (
          <View style={s.loading}>
            <ActivityIndicator size="large" color={palette.brand} />
            <Text style={s.loadingText}>Loading available shifts...</Text>
          </View>
        ) : error ? (
          <View style={s.empty}>
            <View style={s.emptyIcon}>
              <Ionicons
                name="alert-circle-outline"
                size={26}
                color={palette.danger}
              />
            </View>

            <Text style={s.emptyTitle}>Unable to load alerts</Text>
            <Text style={s.emptyText}>{error}</Text>
          </View>
        ) : bookings.length === 0 ? (
          <View style={s.empty}>
            <View style={s.emptyIcon}>
              <Ionicons
                name="notifications-off-outline"
                size={26}
                color={colors.muted}
              />
            </View>

            <Text style={s.emptyTitle}>You're all caught up</Text>

            <Text style={s.emptyText}>
              New booking opportunities will appear here when they become
              available.
            </Text>
          </View>
        ) : (
          <>
            <View style={s.sectionHeader}>
              <Text style={s.sectionTitle}>Available opportunities</Text>
              <View style={s.countBadge}>
                <Text style={s.countText}>{bookings.length}</Text>
              </View>
            </View>

            {bookings.map((booking) => (
              <TouchableOpacity
                key={booking.id}
                style={s.card}
                activeOpacity={0.8}
                onPress={() => openShift(booking.id)}
              >
                <View style={s.cardTop}>
                  <View style={s.iconBox}>
                    <Ionicons
                      name="briefcase-outline"
                      size={20}
                      color={palette.brand}
                    />
                  </View>

                  <View style={s.cardContent}>
                    <Text style={s.cardEyebrow}>NEW SHIFT AVAILABLE</Text>

                    <Text style={s.cardTitle}>
                      {booking.serviceType ||
                        booking.eventType ||
                        "Security service"}
                    </Text>

                    <Text style={s.cardDetail}>
                      {booking.date} · {booking.startTime} – {booking.endTime}
                    </Text>

                    <Text style={s.cardAddress} numberOfLines={1}>
                      {booking.address || "Location not provided"}
                    </Text>
                  </View>

                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color={colors.muted}
                  />
                </View>

                <View style={s.cardFooter}>
                  <Text style={s.footerAction}>VIEW SHIFT DETAILS</Text>
                  <Ionicons
                    name="arrow-forward"
                    size={13}
                    color={palette.brand}
                  />
                </View>
              </TouchableOpacity>
            ))}
          </>
        )}

        <Text style={s.footer}>VIGIL · YOUR SAFETY, OUR PRIORITY</Text>
      </ScrollView>
    </View>
  );
}

const styles = (c: any) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.background,
    },
    content: {
      paddingHorizontal: 20,
      paddingTop: 20,
      paddingBottom: 35,
    },
    eyebrow: {
      color: palette.brand,
      fontFamily: fonts.bold,
      fontSize: 9,
      letterSpacing: 1.4,
    },
    heading: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 29,
      marginTop: 3,
    },
    subtitle: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 10,
      lineHeight: 16,
      marginTop: 5,
      marginBottom: 22,
    },
    loading: {
      alignItems: "center",
      paddingVertical: 45,
    },
    loadingText: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 10,
      marginTop: 12,
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 9,
      marginBottom: 12,
    },
    sectionTitle: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 13,
    },
    countBadge: {
      minWidth: 22,
      height: 22,
      borderRadius: 8,
      backgroundColor: c.surfaceElevated,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 6,
    },
    countText: {
      color: palette.brand,
      fontFamily: fonts.bold,
      fontSize: 10,
    },
    card: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 16,
      padding: 14,
      marginBottom: 11,
    },
    cardTop: {
      flexDirection: "row",
      alignItems: "center",
      gap: 11,
    },
    iconBox: {
      width: 43,
      height: 43,
      borderRadius: 13,
      backgroundColor: c.surfaceElevated,
      alignItems: "center",
      justifyContent: "center",
    },
    cardContent: {
      flex: 1,
    },
    cardEyebrow: {
      color: palette.brand,
      fontFamily: fonts.bold,
      fontSize: 8,
      letterSpacing: 0.8,
    },
    cardTitle: {
      color: c.text,
      fontFamily: fonts.semibold,
      fontSize: 12,
      marginTop: 4,
    },
    cardDetail: {
      color: c.muted,
      fontFamily: fonts.medium,
      fontSize: 9,
      marginTop: 5,
    },
    cardAddress: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 9,
      marginTop: 3,
    },
    cardFooter: {
      borderTopWidth: 1,
      borderTopColor: c.border,
      marginTop: 13,
      paddingTop: 11,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    footerAction: {
      color: palette.brand,
      fontFamily: fonts.bold,
      fontSize: 8,
      letterSpacing: 0.8,
    },
    empty: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 17,
      padding: 28,
      alignItems: "center",
      marginTop: 5,
    },
    emptyIcon: {
      width: 55,
      height: 55,
      borderRadius: 17,
      backgroundColor: c.surfaceElevated,
      alignItems: "center",
      justifyContent: "center",
    },
    emptyTitle: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 13,
      marginTop: 12,
    },
    emptyText: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 10,
      lineHeight: 16,
      textAlign: "center",
      marginTop: 6,
    },
    footer: {
      color: c.muted,
      fontFamily: fonts.medium,
      fontSize: 8,
      textAlign: "center",
      letterSpacing: 0.8,
      marginTop: 25,
    },
  });