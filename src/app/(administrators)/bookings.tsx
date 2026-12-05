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

import PageHeader from "../../components/PageHeader";
import {
  AdminBooking,
  subscribeToAdminBookings,
  releaseBookingToEmployees,
} from "../../services/admin";
import { useTheme } from "../../context/ThemeContext";
import { fonts, palette } from "../../theme";

export default function AdminBookingsScreen() {
  const { colors } = useTheme();
  const s = useMemo(() => styles(colors), [colors]);

  const [bookings, setBookings] = useState<AdminBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [releasingId, setReleasingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    try {
      unsubscribe = subscribeToAdminBookings(
        (items) => {
          if (!active) return;
          setBookings(items);
          setErrorMessage(null);
          setLoading(false);
        },
        (error) => {
          if (!active) return;
          console.error("Admin bookings subscription failed:", error);
          setErrorMessage(error.message);
          setLoading(false);
        }
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Unable to load bookings."
      );
      setLoading(false);
    }

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  const counts = useMemo(
    () => ({
      approved: bookings.filter((b) => b.status === "ClientApproved").length,
      staffing: bookings.filter((b) => b.status === "Staffing").length,
      assigned: bookings.filter((b) => b.status === "Confirmed").length,
      completed: bookings.filter((b) => b.status === "Completed").length,
    }),
    [bookings]
  );

  const statusColor = (status: string) => {
    switch (status) {
      case "ClientApproved":
        return palette.brand;
      case "Staffing":
        return palette.warning;
      case "Confirmed":
      case "Completed":
        return palette.success;
      case "Cancelled":
        return palette.danger;
      default:
        return colors.muted;
    }
  };

  const statusLabel = (status: string) => {
    const labels: Record<string, string> = {
      Pending: "PENDING REVIEW",
      ClientApproved: "CLIENT APPROVED",
      Staffing: "AVAILABLE TO EMPLOYEES",
      Confirmed: "EMPLOYEE ACCEPTED",
      Completed: "COMPLETED",
      Cancelled: "CANCELLED",
    };
    return labels[status] ?? status.replace(/_/g, " ").toUpperCase();
  };

  const formatDate = (value: string) => {
    if (!value) return "Not provided";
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

  const handleRelease = (booking: AdminBooking) => {
    Alert.alert(
      "Release booking to employees?",
      "This will make the approved booking available for eligible employees to accept.",
      [
        { text: "Not now", style: "cancel" },
        {
          text: "Release booking",
          onPress: async () => {
            try {
              setReleasingId(booking.id);
              await releaseBookingToEmployees(booking.id);
              Alert.alert(
                "Booking released",
                "Eligible employees can now see and accept this shift."
              );
            } catch (error) {
              Alert.alert(
                "Unable to release booking",
                error instanceof Error ? error.message : "Please try again."
              );
            } finally {
              setReleasingId(null);
            }
          },
        },
      ]
    );
  };

  const renderBooking = (booking: AdminBooking) => {
    const expanded = expandedId === booking.id;
    const assigned = Boolean(booking.employeeId);

    return (
      <View key={booking.id} style={s.card}>
        <TouchableOpacity
          activeOpacity={0.8}
          style={s.cardHeader}
          onPress={() => setExpandedId(expanded ? null : booking.id)}
        >
          <View style={s.headerMain}>
            <View style={s.statusRow}>
              <View
                style={[
                  s.statusDot,
                  { backgroundColor: statusColor(booking.status) },
                ]}
              />
              <Text
                style={[s.statusText, { color: statusColor(booking.status) }]}
              >
                {statusLabel(booking.status)}
              </Text>
            </View>

            <Text style={s.cardTitle}>
              {booking.eventType || booking.serviceType || "Security booking"}
            </Text>
            <Text style={s.cardSubtitle}>
              {booking.serviceType || "Security service"}
            </Text>

            <View style={s.metaRow}>
              <Ionicons
                name="calendar-outline"
                size={13}
                color={colors.muted}
              />
              <Text style={s.metaText}>
                {formatDate(booking.date || booking.eventDate)}
              </Text>
              <Text style={s.metaText}>·</Text>
              <Ionicons name="time-outline" size={13} color={colors.muted} />
              <Text style={s.metaText}>{formatTime(booking.startTime)}</Text>
            </View>
          </View>

          <Ionicons
            name={expanded ? "chevron-up" : "chevron-down"}
            size={17}
            color={colors.muted}
          />
        </TouchableOpacity>

        <View style={s.cardInfo}>
          <Info label="SERVICE ADDRESS" value={booking.address} colors={colors} />
          <Info
            label="GUARDS REQUESTED"
            value={String(
              booking.guardsNeeded || booking.guards || "Not specified"
            )}
            colors={colors}
          />
        </View>

        {assigned ? (
          <View style={s.employeeBox}>
            <View style={s.employeeIcon}>
              <Ionicons name="person" size={16} color={palette.success} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.employeeLabel}>EMPLOYEE ACCEPTED</Text>
              <Text style={s.employeeName}>
                {booking.employeeName || "Employee name unavailable"}
              </Text>
              <Text style={s.employeeResponse}>
                Response: {booking.employeeResponse || "Accepted"}
              </Text>
            </View>
            <Ionicons
              name="checkmark-circle"
              size={20}
              color={palette.success}
            />
          </View>
        ) : booking.status === "Staffing" ? (
          <View style={s.waitingBox}>
            <Ionicons
              name="hourglass-outline"
              size={16}
              color={palette.warning}
            />
            <Text style={s.waitingText}>
              Waiting for an employee to accept this shift
            </Text>
          </View>
        ) : null}

        {expanded && (
          <View style={s.expanded}>
            <View style={s.separator} />

            <Text style={s.sectionLabel}>BOOKING INFORMATION</Text>
            <Info label="CLIENT USER ID" value={booking.userId} colors={colors} />
            <Info label="EVENT" value={booking.eventType} colors={colors} />
            <Info label="SERVICE" value={booking.serviceType} colors={colors} />
            <Info
              label="DATE"
              value={formatDate(booking.date || booking.eventDate)}
              colors={colors}
            />
            <Info
              label="TIME"
              value={`${formatTime(booking.startTime)} – ${formatTime(
                booking.endTime
              )}`}
              colors={colors}
            />
            <Info label="ADDRESS" value={booking.address} colors={colors} />
            <Info label="DETAILS" value={booking.details} colors={colors} />
            <Info
              label="INSTRUCTIONS"
              value={booking.instructions}
              colors={colors}
            />

            {booking.uniformRequired ? (
              <Info label="UNIFORM" value="Uniform required" colors={colors} />
            ) : null}

            {booking.privateInvestigation ? (
              <>
                <Text style={s.sectionLabel}>PRIVATE INVESTIGATION</Text>
                <Info
                  label="INVESTIGATION DETAILS"
                  value={booking.investigationDetails}
                  colors={colors}
                />
              </>
            ) : null}

            {booking.vipRequired ? (
              <>
                <Text style={s.sectionLabel}>VIP PROTECTION</Text>
                <Info
                  label="VIP NAMES"
                  value={booking.vipNames}
                  colors={colors}
                />
                <Info
                  label="VIP DETAILS"
                  value={booking.vipDetails}
                  colors={colors}
                />
              </>
            ) : null}

            {booking.movingFrom || booking.movingTo ? (
              <>
                <Text style={s.sectionLabel}>MOVING SECURITY</Text>
                <Info
                  label="MOVING FROM"
                  value={booking.movingFrom}
                  colors={colors}
                />
                <Info
                  label="MOVING TO"
                  value={booking.movingTo}
                  colors={colors}
                />
                <Info
                  label="MOVING DATE"
                  value={booking.movingDate}
                  colors={colors}
                />
                <Info
                  label="ACCESS"
                  value={booking.movingAccess}
                  colors={colors}
                />
                <Info
                  label="ITEMS TO PROTECT"
                  value={booking.itemsToProtect}
                  colors={colors}
                />
              </>
            ) : null}

            {booking.alcoholServed ? (
              <>
                <Text style={s.sectionLabel}>
                  ALCOHOL-RELATED REQUIREMENTS
                </Text>
                <Info
                  label="REQUIREMENTS"
                  value={booking.alcoholRequirements}
                  colors={colors}
                />
                <Info
                  label="PREFERRED QUALIFICATION"
                  value={booking.alcoholCredential}
                  colors={colors}
                />
              </>
            ) : null}

            <Info
              label="EXPECTED GUESTS"
              value={booking.expectedGuests}
              colors={colors}
            />
            <Info
              label="AGE RESTRICTIONS"
              value={booking.ageRestrictions}
              colors={colors}
            />
            <Info
              label="ACCESS REQUIREMENTS"
              value={booking.accessRequirements}
              colors={colors}
            />

            <Text style={s.sectionLabel}>STAFFING</Text>
            <Info
              label="ASSIGNED EMPLOYEE"
              value={booking.employeeName || "Not assigned"}
              colors={colors}
            />
            <Info
              label="EMPLOYEE RESPONSE"
              value={booking.employeeResponse || "No response yet"}
              colors={colors}
            />
            <Info
              label="CLOCK STATUS"
              value={booking.employeeClockStatus || "Not clocked in"}
              colors={colors}
            />
          </View>
        )}

        {booking.status === "ClientApproved" && !assigned ? (
          <TouchableOpacity
            activeOpacity={0.85}
            style={s.releaseButton}
            disabled={releasingId === booking.id}
            onPress={() => handleRelease(booking)}
          >
            {releasingId === booking.id ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Ionicons
                  name="paper-plane-outline"
                  size={16}
                  color="#FFFFFF"
                />
                <Text style={s.releaseText}>RELEASE TO EMPLOYEES</Text>
              </>
            )}
          </TouchableOpacity>
        ) : null}

        {booking.status === "Staffing" && !assigned ? (
          <View style={s.releasedFooter}>
            <Ionicons name="people-outline" size={15} color={palette.brand} />
            <Text style={s.releasedText}>
              VISIBLE TO ELIGIBLE EMPLOYEES
            </Text>
          </View>
        ) : null}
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
        <Text style={s.eyebrow}>ADMINISTRATION</Text>
        <Text style={s.heading}>Bookings</Text>
        <Text style={s.subtitle}>
          Review approved requests, release shifts, and monitor employee
          responses.
        </Text>

        <View style={s.statsRow}>
          <StatCard label="APPROVED" value={counts.approved} colors={colors} />
          <StatCard label="STAFFING" value={counts.staffing} colors={colors} />
          <StatCard label="ASSIGNED" value={counts.assigned} colors={colors} />
        </View>

        <View style={s.sectionHeader}>
          <Text style={s.sectionTitle}>BOOKING OVERVIEW</Text>
          <Text style={s.totalCount}>{bookings.length} TOTAL</Text>
        </View>

        {loading ? (
          <ActivityIndicator
            color={palette.brand}
            size="large"
            style={{ marginTop: 35 }}
          />
        ) : errorMessage ? (
          <View style={s.empty}>
            <Ionicons
              name="alert-circle-outline"
              size={28}
              color={palette.danger}
            />
            <Text style={s.emptyTitle}>Unable to load bookings</Text>
            <Text style={s.emptyText}>{errorMessage}</Text>
          </View>
        ) : bookings.length === 0 ? (
          <View style={s.empty}>
            <Ionicons name="calendar-outline" size={30} color={palette.brand} />
            <Text style={s.emptyTitle}>No approved bookings yet</Text>
            <Text style={s.emptyText}>
              Bookings will appear here after clients approve sharing their
              information.
            </Text>
          </View>
        ) : (
          bookings.map(renderBooking)
        )}

        <Text style={s.footer}>VIGIL · YOUR SAFETY, OUR PRIORITY</Text>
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
  if (!value) return null;

  return (
    <View style={{ marginBottom: 12 }}>
      <Text
        style={{
          color: colors.muted,
          fontFamily: fonts.bold,
          fontSize: 8,
          letterSpacing: 1,
        }}
      >
        {label}
      </Text>
      <Text
        style={{
          color: colors.text,
          fontFamily: fonts.medium,
          fontSize: 10,
          lineHeight: 16,
          marginTop: 4,
        }}
      >
        {value}
      </Text>
    </View>
  );
}

function StatCard({
  label,
  value,
  colors,
}: {
  label: string;
  value: number;
  colors: ReturnType<typeof useTheme>["colors"];
}) {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 13,
        padding: 12,
      }}
    >
      <Text
        style={{
          color: colors.muted,
          fontFamily: fonts.bold,
          fontSize: 7,
          letterSpacing: 0.7,
        }}
      >
        {label}
      </Text>
      <Text
        style={{
          color: colors.text,
          fontFamily: fonts.bold,
          fontSize: 22,
          marginTop: 6,
        }}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = (c: ReturnType<typeof useTheme>["colors"]) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    content: { padding: 20, paddingBottom: 40 },
    eyebrow: {
      color: palette.brand,
      fontFamily: fonts.bold,
      fontSize: 9,
      letterSpacing: 1.5,
    },
    heading: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 29,
      marginTop: 5,
    },
    subtitle: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 11,
      lineHeight: 17,
      marginTop: 6,
      marginBottom: 20,
    },
    statsRow: { flexDirection: "row", gap: 9, marginBottom: 25 },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 12,
    },
    sectionTitle: {
      color: c.muted,
      fontFamily: fonts.bold,
      fontSize: 9,
      letterSpacing: 1.1,
    },
    totalCount: { color: palette.brand, fontFamily: fonts.bold, fontSize: 9 },
    card: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 16,
      marginBottom: 12,
      overflow: "hidden",
    },
    cardHeader: { padding: 15, flexDirection: "row", alignItems: "center" },
    headerMain: { flex: 1, paddingRight: 8 },
    statusRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginBottom: 8,
    },
    statusDot: { width: 6, height: 6, borderRadius: 3 },
    statusText: { fontFamily: fonts.bold, fontSize: 8, letterSpacing: 0.5 },
    cardTitle: { color: c.text, fontFamily: fonts.bold, fontSize: 14 },
    cardSubtitle: {
      color: c.muted,
      fontFamily: fonts.medium,
      fontSize: 10,
      marginTop: 4,
    },
    metaRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      marginTop: 9,
    },
    metaText: { color: c.muted, fontFamily: fonts.regular, fontSize: 9 },
    cardInfo: { paddingHorizontal: 15, paddingBottom: 5 },
    employeeBox: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginHorizontal: 14,
      marginBottom: 13,
      padding: 12,
      borderRadius: 12,
      backgroundColor: "rgba(21,154,114,0.10)",
    },
    employeeIcon: {
      width: 33,
      height: 33,
      borderRadius: 11,
      backgroundColor: "rgba(21,154,114,0.13)",
      alignItems: "center",
      justifyContent: "center",
    },
    employeeLabel: {
      color: palette.success,
      fontFamily: fonts.bold,
      fontSize: 7,
      letterSpacing: 0.8,
    },
    employeeName: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 11,
      marginTop: 3,
    },
    employeeResponse: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 9,
      marginTop: 2,
    },
    waitingBox: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginHorizontal: 14,
      marginBottom: 13,
      padding: 11,
      borderRadius: 10,
      backgroundColor: "rgba(199,131,25,0.10)",
    },
    waitingText: {
      flex: 1,
      color: palette.warning,
      fontFamily: fonts.medium,
      fontSize: 9,
    },
    expanded: { padding: 15, paddingTop: 0 },
    separator: { height: 1, backgroundColor: c.border, marginBottom: 15 },
    sectionLabel: {
      color: palette.brand,
      fontFamily: fonts.bold,
      fontSize: 8,
      letterSpacing: 1,
      marginTop: 8,
      marginBottom: 13,
    },
    releaseButton: {
      minHeight: 44,
      marginHorizontal: 14,
      marginBottom: 14,
      borderRadius: 11,
      backgroundColor: palette.brand,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    releaseText: {
      color: "#FFFFFF",
      fontFamily: fonts.bold,
      fontSize: 9,
      letterSpacing: 0.7,
    },
    releasedFooter: {
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
      paddingHorizontal: 15,
      paddingVertical: 13,
      borderTopWidth: 1,
      borderTopColor: c.border,
    },
    releasedText: {
      color: palette.brand,
      fontFamily: fonts.bold,
      fontSize: 8,
      letterSpacing: 0.7,
    },
    empty: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 17,
      padding: 27,
      alignItems: "center",
    },
    emptyTitle: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 13,
      marginTop: 10,
    },
    emptyText: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 10,
      textAlign: "center",
      lineHeight: 16,
      marginTop: 6,
    },
    footer: {
      color: c.muted,
      fontFamily: fonts.medium,
      fontSize: 8,
      letterSpacing: 1,
      textAlign: "center",
      marginTop: 28,
    },
  });