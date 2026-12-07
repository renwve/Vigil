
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
  EmployeeBooking,
  subscribeToPendingBookings,
  subscribeToEmployeeShifts,
  claimBooking,
} from "../../services/employee";
import { useTheme } from "../../context/ThemeContext";
import { fonts, palette } from "../../theme";

export default function ShiftsScreen() {
  const { colors } = useTheme();
  const s = useMemo(() => styles(colors), [colors]);

  const [available, setAvailable] = useState<EmployeeBooking[]>([]);
  const [myShifts, setMyShifts] = useState<EmployeeBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let availableUnsubscribe: (() => void) | undefined;
    let shiftsUnsubscribe: (() => void) | undefined;
    let loadedSubscriptions = 0;

    const markLoaded = () => {
      loadedSubscriptions += 1;
      if (active && loadedSubscriptions >= 2) setLoading(false);
    };

    try {
      availableUnsubscribe = subscribeToPendingBookings(
        (items) => {
          if (!active) return;
          setAvailable(items);
          markLoaded();
        },
        (error) => {
          console.error("Available shifts subscription error:", error);
          markLoaded();
        }
      );

      shiftsUnsubscribe = subscribeToEmployeeShifts(
        (items) => {
          if (!active) return;
          setMyShifts(items);
          markLoaded();
        },
        (error) => {
          console.error("Employee shifts subscription error:", error);
          markLoaded();
        }
      );
    } catch (error) {
      console.error("Unable to load shifts:", error);
      setLoading(false);
    }

    return () => {
      active = false;
      availableUnsubscribe?.();
      shiftsUnsubscribe?.();
    };
  }, []);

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

  const handleClaim = async (booking: EmployeeBooking) => {
    Alert.alert(
      "Accept this shift?",
      "You'll be assigned to this security booking if it is still available.",
      [
        { text: "Not now", style: "cancel" },
        {
          text: "Accept shift",
          onPress: async () => {
            try {
              setClaimingId(booking.id);
              await claimBooking(booking.id);
              Alert.alert(
                "Shift accepted",
                "This assignment has been added to your shifts."
              );
            } catch (error) {
              Alert.alert(
                "Unable to accept shift",
                error instanceof Error ? error.message : "Please try again."
              );
            } finally {
              setClaimingId(null);
            }
          },
        },
      ]
    );
  };

  const renderInfo = (
    icon: React.ComponentProps<typeof Ionicons>["name"],
    value: string
  ) => (
    <View style={s.infoRow}>
      <Ionicons name={icon} size={14} color={colors.muted} />
      <Text style={s.infoText}>{value || "Not provided"}</Text>
    </View>
  );

  const renderShift = (shift: EmployeeBooking, assigned: boolean) => {
    const expanded = expandedId === shift.id;
    const clockStatus = shift.employeeClockStatus || "Not Clocked In";

    return (
      <View key={shift.id} style={s.card}>
        <TouchableOpacity
          activeOpacity={0.8}
          style={s.cardHeader}
          onPress={() => setExpandedId(expanded ? null : shift.id)}
        >
          <View style={s.iconBox}>
            <Ionicons
              name="briefcase-outline"
              size={20}
              color={palette.brand}
            />
          </View>

          <View style={s.headerText}>
            <Text style={s.cardTitle}>
              {shift.eventType || "Security assignment"}
            </Text>
            <Text style={s.cardSubtitle}>
              {shift.serviceType || "Security service"}
            </Text>
            <Text style={s.dateText}>
              {formatDate(shift.date)} · {formatTime(shift.startTime)}
            </Text>
          </View>

          <View style={s.headerRight}>
            <View
              style={[
                s.statusPill,
                {
                  backgroundColor: assigned
                    ? "rgba(21,154,114,0.13)"
                    : "rgba(8,169,232,0.13)",
                },
              ]}
            >
              <Text
                style={[
                  s.statusText,
                  { color: assigned ? palette.success : palette.brand },
                ]}
              >
                {assigned ? "Accepted" : "Available"}
              </Text>
            </View>
            <Ionicons
              name={expanded ? "chevron-up" : "chevron-down"}
              size={16}
              color={colors.muted}
              style={{ marginTop: 9 }}
            />
          </View>
        </TouchableOpacity>

        <View style={s.cardDetails}>
          {renderInfo("calendar-outline", formatDate(shift.date))}
          {renderInfo(
            "time-outline",
            `${formatTime(shift.startTime)} – ${formatTime(shift.endTime)}`
          )}
          {renderInfo("location-outline", shift.address)}
          {renderInfo(
            "people-outline",
            `${shift.guardsNeeded || shift.guards || 1} guard(s) requested`
          )}
        </View>

        {expanded && (
          <View style={s.expanded}>
            <View style={s.separator} />
            {shift.details ? (
              <Detail
                label="Booking details"
                value={shift.details}
                colors={colors}
              />
            ) : null}
            {shift.instructions ? (
              <Detail
                label="Special instructions"
                value={shift.instructions}
                colors={colors}
              />
            ) : null}
            {shift.uniformRequired ? (
              <Detail
                label="Uniform"
                value="Uniform required"
                colors={colors}
              />
            ) : null}
            {shift.privateInvestigation && (
              <Detail
                label="Private investigation"
                value={
                  shift.investigationDetails ||
                  "Additional details will be provided by the employer."
                }
                colors={colors}
              />
            )}
            {shift.vipRequired && (
              <Detail
                label="VIP protection"
                value={shift.vipDetails || "VIP protection required."}
                colors={colors}
              />
            )}
            {assigned ? (
              <Detail
                label="Your clock status"
                value={clockStatus}
                colors={colors}
              />
            ) : (
              <Text style={s.notice}>
                Review the shift information before accepting. Once another
                employee accepts the assignment, it will no longer be
                available.
              </Text>
            )}
          </View>
        )}

        {!assigned && (
          <TouchableOpacity
            activeOpacity={0.85}
            style={s.acceptButton}
            disabled={claimingId === shift.id}
            onPress={() => handleClaim(shift)}
          >
            {claimingId === shift.id ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Ionicons
                  name="checkmark-circle-outline"
                  size={17}
                  color="#FFFFFF"
                />
                <Text style={s.acceptText}>I can take this shift</Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {assigned && (
          <View style={s.acceptedFooter}>
            <Ionicons
              name="checkmark-circle"
              size={15}
              color={palette.success}
            />
            <Text style={s.acceptedFooterText}>
              You accepted this shift
            </Text>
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
          <Text style={s.heading}>My Shifts</Text>
          <Text style={s.subtitle}>
            Browse available assignments and manage the shifts you've accepted.
          </Text>
        </View>

        {loading ? (
          <ActivityIndicator
            color={palette.brand}
            size="large"
            style={{ marginTop: 35 }}
          />
        ) : (
          <>
            <SectionTitle
              title="Available shifts"
              count={available.length}
              colors={colors}
            />
            {available.length === 0 ? (
              <EmptyState
                icon="briefcase-outline"
                title="No available shifts"
                message="New assignments will appear here when your employer releases approved bookings."
                colors={colors}
              />
            ) : (
              available.map((shift) => renderShift(shift, false))
            )}

            <SectionTitle
              title="My accepted shifts"
              count={myShifts.length}
              colors={colors}
            />
            {myShifts.length === 0 ? (
              <EmptyState
                icon="calendar-outline"
                title="No accepted shifts yet"
                message="When you accept an available shift, it will appear here."
                colors={colors}
              />
            ) : (
              myShifts.map((shift) => renderShift(shift, true))
            )}
          </>
        )}

        <Text style={s.footer}>Protection when you need it most.</Text>
      </ScrollView>
    </View>
  );
}

function Detail({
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
      <Text style={detailStyles.label(colors)}>{label}</Text>
      <Text style={detailStyles.value(colors)}>{value}</Text>
    </View>
  );
}

const detailStyles = {
  label: (colors: ReturnType<typeof useTheme>["colors"]) => ({
    color: colors.muted,
    fontFamily: fonts.bold,
    fontSize: 9,
    letterSpacing: 0.4,
  }),
  value: (colors: ReturnType<typeof useTheme>["colors"]) => ({
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: 10,
    lineHeight: 16,
    marginTop: 4,
  }),
};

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
    <View style={sectionStyles.container}>
      <Text style={sectionStyles.title(colors)}>{title}</Text>
      <Text style={sectionStyles.count}>{count}</Text>
    </View>
  );
}

const sectionStyles = {
  container: {
    flexDirection: "row" as const,
    justifyContent: "space-between" as const,
    alignItems: "center" as const,
    marginTop: 22,
    marginBottom: 11,
  },
  title: (colors: ReturnType<typeof useTheme>["colors"]) => ({
    color: colors.muted,
    fontFamily: fonts.bold,
    fontSize: 11,
  }),
  count: {
    color: palette.brand,
    fontFamily: fonts.bold,
    fontSize: 11,
  },
};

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
    card: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 16,
      marginBottom: 12,
      overflow: "hidden",
    },
    cardHeader: {
      flexDirection: "row",
      alignItems: "center",
      padding: 14,
    },
    iconBox: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: c.surfaceElevated,
      alignItems: "center",
      justifyContent: "center",
      marginRight: 11,
    },
    headerText: {
      flex: 1,
    },
    cardTitle: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 13,
    },
    cardSubtitle: {
      color: c.muted,
      fontFamily: fonts.medium,
      fontSize: 10,
      marginTop: 3,
    },
    dateText: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 9,
      marginTop: 5,
    },
    headerRight: {
      alignItems: "flex-end",
      marginLeft: 5,
    },
    statusPill: {
      borderRadius: 7,
      paddingHorizontal: 8,
      paddingVertical: 6,
    },
    statusText: {
      fontFamily: fonts.bold,
      fontSize: 8,
    },
    cardDetails: {
      paddingHorizontal: 15,
      paddingBottom: 13,
    },
    infoRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginTop: 7,
    },
    infoText: {
      flex: 1,
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 10,
    },
    expanded: {
      paddingHorizontal: 15,
      paddingBottom: 14,
    },
    separator: {
      height: 1,
      backgroundColor: c.border,
      marginBottom: 13,
    },
    notice: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 10,
      lineHeight: 16,
      backgroundColor: c.surfaceElevated,
      padding: 11,
      borderRadius: 10,
    },
    acceptButton: {
      minHeight: 42,
      marginHorizontal: 14,
      marginBottom: 14,
      borderRadius: 10,
      backgroundColor: palette.brand,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    acceptText: {
      color: "#FFFFFF",
      fontFamily: fonts.bold,
      fontSize: 10,
    },
    acceptedFooter: {
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
      paddingHorizontal: 15,
      paddingVertical: 12,
      borderTopWidth: 1,
      borderTopColor: c.border,
    },
    acceptedFooterText: {
      color: palette.success,
      fontFamily: fonts.bold,
      fontSize: 9,
    },
    footer: {
      color: c.muted,
      fontFamily: fonts.medium,
      fontSize: 9,
      textAlign: "center",
      marginTop: 15,
    },
  });
