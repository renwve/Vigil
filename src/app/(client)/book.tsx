
import React, { useEffect, useMemo, useState } from "react";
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
import { LinearGradient } from "expo-linear-gradient";

import PageHeader from "../../components/PageHeader";
import NewBookingForm from "../../components/newbooking";
import {
  SecurityBooking,
  subscribeToBookings,
  cancelBooking,
} from "../../services/bookings";
import { useTheme } from "../../context/ThemeContext";
import { fonts, palette } from "../../theme";

export default function BookScreen() {
  const { colors } = useTheme();
  const s = useMemo(() => styles(colors), [colors]);

  const [bookings, setBookings] = useState<SecurityBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [cancelingId, setCancelingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    try {
      unsubscribe = subscribeToBookings(
        (items) => {
          if (!active) return;
          setBookings(items);
          setLoading(false);
        },
        (error) => {
          console.error("Client bookings error:", error);
          if (active) setLoading(false);
        }
      );
    } catch (error) {
      console.error("Unable to load client bookings:", error);
      setLoading(false);
    }

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  const activeBookings = useMemo(
    () =>
      bookings.filter(
        (booking) => !["Completed", "Cancelled"].includes(booking.status)
      ),
    [bookings]
  );

  const pastBookings = useMemo(
    () =>
      bookings.filter((booking) =>
        ["Completed", "Cancelled"].includes(booking.status)
      ),
    [bookings]
  );

  const formatDate = (value: string) => {
    if (!value) return "Date not provided";
    const date = new Date(`${value}T12:00:00`);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const formatTime = (value: string) => {
    if (!value) return "—";
    const [hours, minutes] = value.split(":").map(Number);
    if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return value;
    const date = new Date();
    date.setHours(hours, minutes, 0, 0);
    return date.toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });
  };

  const statusColor = (status: string) => {
    if (["Confirmed", "Completed"].includes(status)) return palette.success;
    if (["ClientApproved", "Staffing"].includes(status)) return palette.brand;
    if (status === "Cancelled") return palette.danger;
    return palette.warning;
  };

  const statusLabel = (status: string) => {
    const labels: Record<string, string> = {
      Listed: "Awaiting admin review",
      Pending: "Pending review",
      AwaitingClientApproval: "Action needed",
      ClientApproved: "Approved",
      Staffing: "Finding guards",
      Confirmed: "Guard assigned",
      Completed: "Completed",
      Cancelled: "Cancelled",
    };
    return labels[status] ?? status.replace(/_/g, " ");
  };

  const handleCancel = (booking: SecurityBooking) => {
    Alert.alert(
      "Cancel booking?",
      "Are you sure you want to cancel this security request?",
      [
        { text: "Keep booking", style: "cancel" },
        {
          text: "Cancel booking",
          style: "destructive",
          onPress: async () => {
            try {
              setCancelingId(booking.id);
              await cancelBooking(booking.id);
              Alert.alert(
                "Booking cancelled",
                "Your request has been cancelled."
              );
            } catch (error) {
              Alert.alert(
                "Unable to cancel",
                error instanceof Error ? error.message : "Please try again."
              );
            } finally {
              setCancelingId(null);
            }
          },
        },
      ]
    );
  };

  if (showNew) {
    return (
      <NewBookingForm
        onCancel={() => setShowNew(false)}
        onSuccess={() => setShowNew(false)}
      />
    );
  }

  const renderBooking = (booking: SecurityBooking, isPast = false) => {
    const expanded = expandedId === booking.id;
    const canCancel = [
      "Listed",
      "AwaitingClientApproval",
      "ClientApproved",
      "Staffing",
    ].includes(booking.status);

    const guards = booking.guardsNeeded || booking.guards || 1;

    return (
      <View key={booking.id} style={s.card}>
        <TouchableOpacity
          activeOpacity={0.8}
          style={s.cardTop}
          onPress={() => setExpandedId(expanded ? null : booking.id)}
        >
          <View style={s.cardMain}>
            <Text style={s.eventTitle}>
              {booking.eventType || "Security request"}
            </Text>
            <Text style={s.service}>
              {booking.serviceType || "Security service"}
            </Text>
            <View style={s.metaRow}>
              <Ionicons
                name="calendar-outline"
                size={13}
                color={colors.muted}
              />
              <Text style={s.metaText}>{formatDate(booking.date)}</Text>
              <Text style={s.metaText}>·</Text>
              <Ionicons name="time-outline" size={13} color={colors.muted} />
              <Text style={s.metaText}>{formatTime(booking.startTime)}</Text>
            </View>
          </View>

          <View style={s.cardRight}>
            <View
              style={[
                s.statusPill,
                { backgroundColor: `${statusColor(booking.status)}20` },
              ]}
            >
              <Text
                style={[s.statusText, { color: statusColor(booking.status) }]}
              >
                {statusLabel(booking.status)}
              </Text>
            </View>
            <Ionicons
              name={expanded ? "chevron-up" : "chevron-down"}
              size={17}
              color={colors.muted}
              style={{ marginTop: 9 }}
            />
          </View>
        </TouchableOpacity>

        {expanded && (
          <View style={s.expanded}>
            <View style={s.separator} />

            <Info
              label="Date"
              value={formatDate(booking.date)}
              colors={colors}
            />
            <Info
              label="Time"
              value={`${formatTime(booking.startTime)} – ${formatTime(
                booking.endTime
              )}`}
              colors={colors}
            />
            <Info label="Location" value={booking.address} colors={colors} />
            <Info
              label="Guards needed"
              value={String(guards)}
              colors={colors}
            />
            <Info
              label="Booking status"
              value={statusLabel(booking.status)}
              colors={colors}
            />

            {booking.details ? (
              <Info
                label="Booking details"
                value={booking.details}
                colors={colors}
              />
            ) : null}
            {booking.instructions ? (
              <Info
                label="Special instructions"
                value={booking.instructions}
                colors={colors}
              />
            ) : null}
            {booking.employeeName ? (
              <Info
                label="Assigned guard"
                value={booking.employeeName}
                colors={colors}
              />
            ) : null}

            <View style={s.privacyNote}>
              <Ionicons
                name="lock-closed-outline"
                size={14}
                color={colors.muted}
              />
              <Text style={s.privacyText}>
                Your booking information is only shared with authorized Vigil
                staff after you approve the information request.
              </Text>
            </View>

            {canCancel && !isPast ? (
              <TouchableOpacity
                style={s.cancelButton}
                disabled={cancelingId === booking.id}
                onPress={() => handleCancel(booking)}
              >
                {cancelingId === booking.id ? (
                  <ActivityIndicator color={palette.danger} />
                ) : (
                  <Text style={s.cancelText}>Cancel request</Text>
                )}
              </TouchableOpacity>
            ) : null}
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={s.container}>
      <PageHeader />
      <ScrollView
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.headingContainer}>
          <Text style={s.heading}>My Bookings</Text>
          <Text style={s.subtitle}>
            Create a security request and keep track of its progress.
          </Text>
        </View>

        <TouchableOpacity activeOpacity={0.88} onPress={() => setShowNew(true)}>
          <LinearGradient
            colors={[palette.brand, palette.brandDark]}
            style={s.createButton}
          >
            <View style={s.createIcon}>
              <Ionicons name="add" size={25} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.createTitle}>Book security</Text>
              <Text style={s.createSubtitle}>
                Create a new security request
              </Text>
            </View>
            <Ionicons name="arrow-forward" size={20} color="#FFFFFF" />
          </LinearGradient>
        </TouchableOpacity>

        <SectionTitle
          title="Active bookings"
          count={activeBookings.length}
          colors={colors}
        />

        {loading ? (
          <ActivityIndicator
            color={palette.brand}
            size="large"
            style={{ margin: 28 }}
          />
        ) : activeBookings.length === 0 ? (
          <EmptyState
            icon="shield-checkmark-outline"
            title="No active bookings"
            message="Your active security requests will appear here. Create a booking to get started."
            colors={colors}
          />
        ) : (
          activeBookings.map((booking) => renderBooking(booking))
        )}

        <SectionTitle
          title="Completed & cancelled"
          count={pastBookings.length}
          colors={colors}
        />

        {pastBookings.length === 0 ? (
          <Text style={s.smallEmpty}>
            Your completed and cancelled bookings will appear here.
          </Text>
        ) : (
          pastBookings.map((booking) => renderBooking(booking, true))
        )}

        <Text style={s.footer}>Protection when you need it most.</Text>
      </ScrollView>
    </View>
  );
}

function Info({
  label,
  value,
  colors,
}: {
  label: string;
  value: string;
  colors: ReturnType<typeof useTheme>["colors"];
}) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text
        style={{
          color: colors.muted,
          fontFamily: fonts.bold,
          fontSize: 9,
          letterSpacing: 0.4,
        }}
      >
        {label}
      </Text>
      <Text
        style={{
          color: colors.text,
          fontFamily: fonts.medium,
          fontSize: 10,
          marginTop: 4,
          lineHeight: 16,
        }}
      >
        {value || "Not provided"}
      </Text>
    </View>
  );
}

function SectionTitle({
  title,
  count,
  colors,
}: {
  title: string;
  count: number;
  colors: ReturnType<typeof useTheme>["colors"];
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginTop: 22,
        marginBottom: 11,
      }}
    >
      <Text
        style={{
          color: colors.muted,
          fontFamily: fonts.bold,
          fontSize: 11,
        }}
      >
        {title}
      </Text>
      <Text
        style={{ color: palette.brand, fontFamily: fonts.bold, fontSize: 11 }}
      >
        {count}
      </Text>
    </View>
  );
}

function EmptyState({
  icon,
  title,
  message,
  colors,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  title: string;
  message: string;
  colors: ReturnType<typeof useTheme>["colors"];
}) {
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 16,
        padding: 22,
        alignItems: "center",
      }}
    >
      <Ionicons name={icon} size={29} color={palette.brand} />
      <Text
        style={{
          color: colors.text,
          fontFamily: fonts.bold,
          fontSize: 13,
          marginTop: 10,
        }}
      >
        {title}
      </Text>
      <Text
        style={{
          color: colors.muted,
          fontFamily: fonts.regular,
          fontSize: 10,
          textAlign: "center",
          lineHeight: 16,
          marginTop: 6,
        }}
      >
        {message}
      </Text>
    </View>
  );
}

const styles = (c: ReturnType<typeof useTheme>["colors"]) =>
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
    headingContainer: {
      marginBottom: 20,
    },
    heading: {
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
    },
    createButton: {
      minHeight: 72,
      borderRadius: 16,
      paddingHorizontal: 14,
      flexDirection: "row",
      alignItems: "center",
    },
    createIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: "rgba(255,255,255,0.18)",
      alignItems: "center",
      justifyContent: "center",
      marginRight: 12,
    },
    createTitle: {
      color: "#FFFFFF",
      fontFamily: fonts.bold,
      fontSize: 13,
    },
    createSubtitle: {
      color: "rgba(255,255,255,0.82)",
      fontFamily: fonts.regular,
      fontSize: 10,
      marginTop: 4,
    },
    card: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 16,
      marginBottom: 12,
      overflow: "hidden",
    },
    cardTop: {
      minHeight: 88,
      padding: 14,
      flexDirection: "row",
      alignItems: "center",
    },
    cardMain: {
      flex: 1,
      paddingRight: 8,
    },
    eventTitle: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 13,
    },
    service: {
      color: c.muted,
      fontFamily: fonts.medium,
      fontSize: 10,
      marginTop: 4,
    },
    metaRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      marginTop: 8,
    },
    metaText: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 9,
    },
    cardRight: {
      alignItems: "flex-end",
      maxWidth: 125,
    },
    statusPill: {
      borderRadius: 7,
      paddingHorizontal: 8,
      paddingVertical: 6,
    },
    statusText: {
      fontFamily: fonts.bold,
      fontSize: 7,
      letterSpacing: 0.4,
      textAlign: "center",
    },
    expanded: {
      paddingHorizontal: 14,
      paddingBottom: 14,
    },
    separator: {
      height: 1,
      backgroundColor: c.border,
      marginBottom: 13,
    },
    privacyNote: {
      flexDirection: "row",
      gap: 8,
      alignItems: "flex-start",
      backgroundColor: c.surfaceElevated,
      borderRadius: 10,
      padding: 11,
      marginTop: 3,
    },
    privacyText: {
      flex: 1,
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 9,
      lineHeight: 15,
    },
    cancelButton: {
      minHeight: 40,
      borderWidth: 1,
      borderColor: palette.danger,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 12,
    },
    cancelText: {
      color: palette.danger,
      fontFamily: fonts.bold,
      fontSize: 10,
    },
    smallEmpty: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 10,
      lineHeight: 16,
      paddingVertical: 12,
    },
    footer: {
      color: c.muted,
      fontFamily: fonts.medium,
      fontSize: 9,
      textAlign: "center",
      marginTop: 15,
    },
  });
