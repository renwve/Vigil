import React, { useEffect, useState } from "react";

import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";

import PageHeader from "../../components/PageHeader";

import {
  AdminAlert,
  subscribeToAdminAlerts,
} from "../../services/adminAlerts";

import { useTheme } from "../../context/ThemeContext";
import { fonts, palette } from "../../theme";

export default function AdminAlertsScreen() {
  const { colors } = useTheme();
  const s = styles(colors);

  const [alerts, setAlerts] = useState<AdminAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const unsubscribe = subscribeToAdminAlerts(
      (items) => {
        if (!active) return;

        setAlerts(items);
        setLoading(false);
        setError(null);
      },
      (subscriptionError) => {
        if (!active) return;

        console.error("Admin alerts subscription failed:", subscriptionError);
        setError(subscriptionError.message);
        setLoading(false);
      }
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const pendingCount = alerts.filter(
    (alert) => alert.status === "Pending"
  ).length;

  function getStatusColor(status: string) {
    switch (status) {
      case "Approved":
        return "#55D6A2";
      case "Declined":
        return palette.danger;
      case "Pending":
        return "#E5AE52";
      default:
        return colors.muted;
    }
  }

  function getStatusIcon(
    status: string
  ): keyof typeof Ionicons.glyphMap {
    switch (status) {
      case "Approved":
        return "checkmark-circle-outline";
      case "Declined":
        return "close-circle-outline";
      case "Pending":
        return "time-outline";
      default:
        return "notifications-outline";
    }
  }

  function getStatusTitle(status: string) {
    switch (status) {
      case "Approved":
        return "Client approved request";
      case "Declined":
        return "Client declined request";
      case "Pending":
        return "Awaiting client response";
      default:
        return "Booking request update";
    }
  }

  function getStatusMessage(status: string) {
    switch (status) {
      case "Approved":
        return "The client approved your request. You can now review the full security booking details.";
      case "Declined":
        return "The client declined your request. The public listing remains available.";
      case "Pending":
        return "Your request has been sent. You will be notified when the client responds.";
      default:
        return "There is an update regarding a booking request.";
    }
  }

  function formatDate(timestamp?: {
    toDate?: () => Date;
  } | null) {
    if (!timestamp?.toDate) {
      return "";
    }

    try {
      return timestamp.toDate().toLocaleString();
    } catch {
      return "";
    }
  }

  return (
    <View style={s.container}>
      <PageHeader />

      <ScrollView
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={s.title}>Alerts</Text>

        <Text style={s.subtitle}>
          Updates on your booking requests and client responses.
        </Text>

        <View style={s.summaryCard}>
          <View style={s.summaryIcon}>
            <Ionicons
              name="time-outline"
              size={21}
              color="#E5AE52"
            />
          </View>

          <View style={s.summaryContent}>
            <Text style={s.summaryLabel}>Awaiting response</Text>

            <Text style={s.summaryDescription}>
              Requests waiting for a client decision
            </Text>
          </View>

          <Text style={s.summaryNumber}>{pendingCount}</Text>
        </View>

        <View style={s.sectionHeader}>
          <Text style={s.sectionTitle}>Recent activity</Text>

          <Text style={s.sectionCount}>
            {alerts.length} {alerts.length === 1 ? "update" : "updates"}
          </Text>
        </View>

        {loading ? (
          <View style={s.loading}>
            <ActivityIndicator
              size="large"
              color={palette.brand}
            />
          </View>
        ) : error ? (
          <View style={s.empty}>
            <View style={s.emptyIcon}>
              <Ionicons
                name="alert-circle-outline"
                size={27}
                color={palette.danger}
              />
            </View>

            <Text style={s.emptyTitle}>Unable to load alerts</Text>

            <Text style={s.emptyText}>{error}</Text>
          </View>
        ) : alerts.length === 0 ? (
          <View style={s.empty}>
            <View style={s.emptyIcon}>
              <Ionicons
                name="notifications-off-outline"
                size={27}
                color={colors.muted}
              />
            </View>

            <Text style={s.emptyTitle}>You're all caught up</Text>

            <Text style={s.emptyText}>
              Client responses and booking request updates will appear here.
            </Text>
          </View>
        ) : (
          alerts.map((alert) => {
            const statusColor = getStatusColor(alert.status);
            const date = formatDate(alert.createdAt);

            return (
              <View key={alert.id} style={s.alertCard}>
                <View style={s.icon}>
                  <Ionicons
                    name={getStatusIcon(alert.status)}
                    size={20}
                    color={statusColor}
                  />
                </View>

                <View style={s.alertContent}>
                  <View style={s.alertTop}>
                    <Text style={s.alertTitle}>
                      {getStatusTitle(alert.status)}
                    </Text>

                    <View
                      style={[
                        s.statusBadge,
                        { backgroundColor: `${statusColor}18` },
                      ]}
                    >
                      <Text
                        style={[
                          s.statusText,
                          { color: statusColor },
                        ]}
                      >
                        {alert.status}
                      </Text>
                    </View>
                  </View>

                  <Text style={s.alertMessage}>
                    {getStatusMessage(alert.status)}
                  </Text>

                  {date ? (
                    <Text style={s.alertDate}>
                      <Ionicons
                        name="time-outline"
                        size={11}
                        color={colors.muted}
                      />{" "}
                      {date}
                    </Text>
                  ) : null}
                </View>
              </View>
            );
          })
        )}

        <Text style={s.footer}>
          Protection when you need it most.
        </Text>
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
      paddingHorizontal: 18,
      paddingTop: 19,
      paddingBottom: 28,
    },

    title: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 25,
    },

    subtitle: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 11,
      lineHeight: 17,
      marginTop: 5,
      marginBottom: 20,
    },

    summaryCard: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 16,
      padding: 14,
      marginBottom: 20,
      gap: 11,
    },

    summaryIcon: {
      width: 42,
      height: 42,
      borderRadius: 13,
      backgroundColor: c.surfaceElevated,
      alignItems: "center",
      justifyContent: "center",
    },

    summaryContent: {
      flex: 1,
    },

    summaryLabel: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 9,
      letterSpacing: 0.4,
    },

    summaryDescription: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 10,
      lineHeight: 15,
      marginTop: 4,
    },

    summaryNumber: {
      color: "#E5AE52",
      fontFamily: fonts.bold,
      fontSize: 24,
    },

    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 12,
    },

    sectionTitle: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 15,
    },

    sectionCount: {
      color: c.muted,
      fontFamily: fonts.semibold,
      fontSize: 9,
    },

    loading: {
      paddingVertical: 40,
      alignItems: "center",
    },

    alertCard: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 11,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 16,
      padding: 14,
      marginBottom: 11,
    },

    icon: {
      width: 42,
      height: 42,
      borderRadius: 13,
      backgroundColor: c.surfaceElevated,
      alignItems: "center",
      justifyContent: "center",
    },

    alertContent: {
      flex: 1,
    },

    alertTop: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
      gap: 7,
    },

    alertTitle: {
      flex: 1,
      color: c.text,
      fontFamily: fonts.semibold,
      fontSize: 12,
      lineHeight: 17,
    },

    statusBadge: {
      paddingHorizontal: 8,
      paddingVertical: 5,
      borderRadius: 7,
    },

    statusText: {
      fontFamily: fonts.bold,
      fontSize: 8,
    },

    alertMessage: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 10,
      lineHeight: 16,
      marginTop: 6,
    },

    alertDate: {
      color: c.muted,
      fontFamily: fonts.medium,
      fontSize: 9,
      marginTop: 9,
    },

    empty: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 16,
      padding: 24,
      alignItems: "center",
    },

    emptyIcon: {
      width: 52,
      height: 52,
      borderRadius: 16,
      backgroundColor: c.surfaceElevated,
      alignItems: "center",
      justifyContent: "center",
    },

    emptyTitle: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 14,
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
      fontSize: 9,
      textAlign: "center",
      marginTop: 25,
    },
  });