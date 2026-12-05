import React, { useEffect, useState } from "react";

import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";

import { useTheme } from "../../context/ThemeContext";
import { fonts, palette } from "../../theme";
import PageHeader from "../../components/PageHeader";

import {
  markNotificationRead,
  respondToAdminRequest,
  subscribeToClientNotifications,
  type ClientNotification,
} from "../../services/notifications";

export default function AlertsScreen() {
  const { colors } = useTheme();
  const s = styles(colors);

  const [notifications, setNotifications] = useState<ClientNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [subscriptionError, setSubscriptionError] = useState<string | null>(
    null
  );

  useEffect(() => {
    let mounted = true;

    let unsubscribe: (() => void) | undefined;

    try {
      unsubscribe = subscribeToClientNotifications(
        (items) => {
          if (!mounted) return;

          setNotifications(items);
          setSubscriptionError(null);
          setLoading(false);
        },
        (error) => {
          if (!mounted) return;

          console.error("Client notification error:", error);

          setSubscriptionError(error.message);
          setLoading(false);
        }
      );
    } catch (error) {
      if (mounted) {
        setSubscriptionError(
          error instanceof Error
            ? error.message
            : "Unable to load notifications."
        );
        setLoading(false);
      }
    }

    return () => {
      mounted = false;
      unsubscribe?.();
    };
  }, []);

  const handleRead = async (notification: ClientNotification) => {
    // Keep unanswered administrator requests actionable.
    if (notification.type === "admin_request" && !notification.read) {
      return;
    }

    if (notification.read) return;

    try {
      await markNotificationRead(notification.id);
    } catch (error) {
      Alert.alert(
        "Unable to update notification",
        error instanceof Error ? error.message : "Please try again."
      );
    }
  };

  const handleResponse = async (
    notification: ClientNotification,
    approved: boolean
  ) => {
    if (!notification.bookingId || !notification.requestId) {
      Alert.alert("Unavailable", "This request is missing information.");
      return;
    }

    if (processingId) return;

    try {
      setProcessingId(notification.id);

      await respondToAdminRequest(
        notification.bookingId,
        notification.requestId,
        approved
      );

      Alert.alert(
        approved ? "Request approved" : "Request declined",
        approved
          ? "The Vigil administrator can now review the full details of your security booking."
          : "The administrator request has been declined. Your listing remains public."
      );
    } catch (error) {
      Alert.alert(
        "Unable to respond",
        error instanceof Error ? error.message : "Please try again."
      );
    } finally {
      setProcessingId(null);
    }
  };

  const unreadCount = notifications.filter(
    (notification) => !notification.read
  ).length;

  return (
    <View style={s.container}>
      <PageHeader />

      <ScrollView
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={s.eyebrow}>YOUR ACCOUNT</Text>
        <Text style={s.heading}>Alerts</Text>

        <Text style={s.subtitle}>Requests and updates from Vigil.</Text>

        {!loading && !subscriptionError && notifications.length > 0 ? (
          <View style={s.summary}>
            <View style={s.summaryIcon}>
              <Ionicons
                name="notifications-outline"
                size={19}
                color={palette.brand}
              />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={s.summaryTitle}>
                {unreadCount === 0
                  ? "You're up to date"
                  : `${unreadCount} unread ${
                      unreadCount === 1 ? "alert" : "alerts"
                    }`}
              </Text>

              <Text style={s.summarySubtitle}>
                Your latest account notifications
              </Text>
            </View>
          </View>
        ) : null}

        {loading ? (
          <View style={s.loading}>
            <ActivityIndicator size="large" color={palette.brand} />
            <Text style={s.loadingText}>Loading your alerts...</Text>
          </View>
        ) : subscriptionError ? (
          <View style={s.empty}>
            <View style={s.emptyIcon}>
              <Ionicons
                name="alert-circle-outline"
                size={26}
                color={palette.danger}
              />
            </View>

            <Text style={s.emptyTitle}>Unable to load alerts</Text>
            <Text style={s.emptyText}>{subscriptionError}</Text>
          </View>
        ) : notifications.length === 0 ? (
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
              Administrator requests and booking updates will appear here.
            </Text>
          </View>
        ) : (
          <>
            <Text style={s.sectionTitle}>Recent notifications</Text>

            {notifications.map((notification) => (
              <NotificationCard
                key={notification.id}
                notification={notification}
                processing={processingId === notification.id}
                onApprove={() => handleResponse(notification, true)}
                onDecline={() => handleResponse(notification, false)}
                onRead={() => handleRead(notification)}
                colors={colors}
              />
            ))}
          </>
        )}

        <Text style={s.footer}>VIGIL · YOUR SAFETY, OUR PRIORITY</Text>
      </ScrollView>
    </View>
  );
}

function NotificationCard({
  notification,
  processing,
  onApprove,
  onDecline,
  onRead,
  colors,
}: {
  notification: ClientNotification;
  processing: boolean;
  onApprove: () => void;
  onDecline: () => void;
  onRead: () => void;
  colors: any;
}) {
  const s = styles(colors);
  const isRequest = notification.type === "admin_request";
  const requestResolved = isRequest && notification.read;

  return (
    <View style={[s.card, !notification.read && s.unreadCard]}>
      <TouchableOpacity activeOpacity={0.85} onPress={onRead} style={s.cardTop}>
        <View style={s.iconBox}>
          <Ionicons
            name={
              isRequest
                ? "chatbubble-ellipses-outline"
                : "notifications-outline"
            }
            size={20}
            color={palette.brand}
          />
        </View>

        <View style={s.cardContent}>
          <Text style={s.cardTitle}>{notification.title}</Text>
          <Text style={s.cardMessage}>{notification.message}</Text>
        </View>

        {!notification.read ? <View style={s.unreadDot} /> : null}
      </TouchableOpacity>

      {isRequest ? (
        <View style={s.actionArea}>
          <Text style={s.actionLabel}>ADMINISTRATOR REQUEST</Text>

          {requestResolved ? (
            <Text style={s.actionMessage}>
              You have already responded to this administrator request.
            </Text>
          ) : (
            <>
              <Text style={s.actionMessage}>
                Approve this request if you want Vigil staff to receive the full
                information about your security booking.
              </Text>

              <View style={s.buttons}>
                <TouchableOpacity
                  disabled={processing}
                  onPress={onDecline}
                  style={[s.declineButton, processing && s.disabled]}
                >
                  <Text style={s.declineText}>DECLINE</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  disabled={processing}
                  onPress={onApprove}
                  style={[s.approveButton, processing && s.disabled]}
                >
                  {processing ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={s.approveText}>APPROVE</Text>
                  )}
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>
      ) : null}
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
      marginBottom: 20,
    },
    summary: {
      flexDirection: "row",
      alignItems: "center",
      gap: 11,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 15,
      padding: 13,
      marginBottom: 21,
    },
    summaryIcon: {
      width: 42,
      height: 42,
      borderRadius: 13,
      backgroundColor: c.surfaceElevated,
      alignItems: "center",
      justifyContent: "center",
    },
    summaryTitle: {
      color: c.text,
      fontFamily: fonts.semibold,
      fontSize: 11,
    },
    summarySubtitle: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 9,
      marginTop: 3,
    },
    sectionTitle: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 13,
      marginBottom: 12,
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
    card: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 16,
      padding: 14,
      marginBottom: 11,
    },
    unreadCard: {
      borderColor: palette.brand,
    },
    cardTop: {
      flexDirection: "row",
      alignItems: "flex-start",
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
    cardTitle: {
      color: c.text,
      fontFamily: fonts.semibold,
      fontSize: 12,
    },
    cardMessage: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 10,
      lineHeight: 16,
      marginTop: 5,
    },
    unreadDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: palette.brand,
      marginTop: 4,
    },
    actionArea: {
      borderTopWidth: 1,
      borderTopColor: c.border,
      marginTop: 14,
      paddingTop: 13,
    },
    actionLabel: {
      color: palette.brand,
      fontFamily: fonts.bold,
      fontSize: 8,
      letterSpacing: 1,
    },
    actionMessage: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 9,
      lineHeight: 15,
      marginTop: 6,
    },
    buttons: {
      flexDirection: "row",
      gap: 9,
      marginTop: 13,
    },
    declineButton: {
      flex: 1,
      minHeight: 43,
      borderWidth: 1,
      borderColor: palette.danger,
      borderRadius: 11,
      alignItems: "center",
      justifyContent: "center",
    },
    declineText: {
      color: palette.danger,
      fontFamily: fonts.bold,
      fontSize: 9,
    },
    approveButton: {
      flex: 1,
      minHeight: 43,
      borderRadius: 11,
      backgroundColor: palette.brand,
      alignItems: "center",
      justifyContent: "center",
    },
    approveText: {
      color: "#FFFFFF",
      fontFamily: fonts.bold,
      fontSize: 9,
    },
    disabled: {
      opacity: 0.55,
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