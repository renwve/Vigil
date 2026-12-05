import React, { useMemo } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import PageHeader from "./PageHeader";
import { useTheme } from "../context/ThemeContext";
import { fonts, palette } from "../theme";

export type HomeFeedItem = {
  id: string;
  personName: string;
  personSubtitle: string;
  eventType: string;
  serviceType: string;
  description?: string;
  date?: string;
  startTime?: string;
  endTime?: string;
  location?: string;
  guardsNeeded?: number;
  status: string;
  actionLabel?: string;
  onAction?: () => void;
  actionLoading?: boolean;
};

type HomeFeedProps = {
  name: string;
  subtitle: string;
  items: HomeFeedItem[];
  loading: boolean;
  error: string | null;
  emptyTitle: string;
  emptyMessage: string;
  showAction?: boolean;
};

export default function HomeFeed({
  name,
  subtitle,
  items,
  loading,
  error,
  emptyTitle,
  emptyMessage,
  showAction = true,
}: HomeFeedProps) {
  const { colors } = useTheme();
  const s = useMemo(() => styles(colors), [colors]);

  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

  function formatDate(date?: string) {
    if (!date) return "Date not provided";

    const parsed = new Date(`${date}T12:00:00`);

    if (Number.isNaN(parsed.getTime())) return date;

    return parsed.toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  function formatTime(time?: string) {
    if (!time) return "—";

    const [hour, minute] = time.split(":").map(Number);

    if (Number.isNaN(hour) || Number.isNaN(minute)) return time;

    const date = new Date();
    date.setHours(hour, minute, 0, 0);

    return date.toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });
  }

  function statusStyle(status: string) {
    switch (status) {
      case "Confirmed":
      case "Completed":
      case "Approved":
      case "ClientApproved":
        return {
          backgroundColor: "rgba(21,154,114,0.14)",
          color: palette.success,
          label:
            status === "ClientApproved" ? "APPROVED" : status.toUpperCase(),
        };

      case "Cancelled":
      case "Declined":
        return {
          backgroundColor: "rgba(217,74,85,0.12)",
          color: palette.danger,
          label: status.toUpperCase(),
        };

      case "Staffing":
        return {
          backgroundColor: "rgba(7,157,224,0.14)",
          color: palette.brand,
          label: "FINDING GUARDS",
        };

      case "AwaitingClientApproval":
        return {
          backgroundColor: "rgba(199,131,25,0.14)",
          color: palette.warning,
          label: "ACTION NEEDED",
        };

      case "Listed":
        return {
          backgroundColor: "rgba(7,157,224,0.14)",
          color: palette.brand,
          label: "NEW REQUEST",
        };

      case "Open":
        return {
          backgroundColor: "rgba(21,154,114,0.14)",
          color: palette.success,
          label: "OPEN",
        };

      default:
        return {
          backgroundColor: "rgba(199,131,25,0.14)",
          color: palette.warning,
          label: status.replace(/_/g, " ").toUpperCase(),
        };
    }
  }

  return (
    <View style={s.container}>
      <PageHeader />

      <ScrollView
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.welcomeRow}>
          <View style={s.welcomeText}>
            <Text style={s.title}>Welcome back, {name}</Text>
            <Text style={s.subtitle}>{subtitle}</Text>
          </View>

          <View style={s.avatar}>
            <Text style={s.avatarText}>{initials || "V"}</Text>
          </View>
        </View>

        <View style={s.sectionHeader}>
          <View>
            <Text style={s.sectionTitle}>Latest activity</Text>
            <Text style={s.sectionSubtitle}>
              Updates and security requests
            </Text>
          </View>

          <View style={s.feedIcon}>
            <Ionicons
              name="newspaper-outline"
              size={18}
              color={palette.brand}
            />
          </View>
        </View>

        {loading ? (
          <View style={s.loading}>
            <ActivityIndicator size="large" color={palette.brand} />
          </View>
        ) : error ? (
          <View style={s.emptyCard}>
            <View style={s.emptyIcon}>
              <Ionicons
                name="alert-circle-outline"
                size={25}
                color={palette.danger}
              />
            </View>
            <Text style={s.emptyTitle}>Unable to load activity</Text>
            <Text style={s.emptyText}>{error}</Text>
          </View>
        ) : items.length === 0 ? (
          <View style={s.emptyCard}>
            <View style={s.emptyIcon}>
              <Ionicons
                name="documents-outline"
                size={25}
                color={colors.muted}
              />
            </View>
            <Text style={s.emptyTitle}>{emptyTitle}</Text>
            <Text style={s.emptyText}>{emptyMessage}</Text>
          </View>
        ) : (
          items.map((item) => {
            const status = statusStyle(item.status);

            return (
              <View key={item.id} style={s.postCard}>
                <View style={s.postHeader}>
                  <View style={s.personAvatar}>
                    <Text style={s.personAvatarText}>
                      {item.personName
                        .split(" ")
                        .filter(Boolean)
                        .slice(0, 2)
                        .map((part) => part[0].toUpperCase())
                        .join("") || "V"}
                    </Text>
                  </View>

                  <View style={s.personDetails}>
                    <Text style={s.personName}>{item.personName}</Text>
                    <Text style={s.personSubtitle}>
                      {item.personSubtitle}
                    </Text>
                  </View>

                  <View
                    style={[
                      s.statusBadge,
                      { backgroundColor: status.backgroundColor },
                    ]}
                  >
                    <Text style={[s.statusText, { color: status.color }]}>
                      {status.label}
                    </Text>
                  </View>
                </View>

                <View style={s.divider} />

                <Text style={s.eventType}>
                  {item.eventType || "Security request"}
                </Text>

                <Text style={s.serviceType}>
                  {item.serviceType || "Security service"}
                </Text>

                {item.description ? (
                  <Text style={s.description} numberOfLines={4}>
                    {item.description}
                  </Text>
                ) : null}

                <View style={s.detailsContainer}>
                  <View style={s.detailItem}>
                    <Ionicons
                      name="calendar-outline"
                      size={15}
                      color={palette.brand}
                    />
                    <View style={s.detailText}>
                      <Text style={s.detailLabel}>DATE</Text>
                      <Text style={s.detailValue}>
                        {formatDate(item.date)}
                      </Text>
                    </View>
                  </View>

                  <View style={s.detailItem}>
                    <Ionicons
                      name="time-outline"
                      size={15}
                      color={palette.brand}
                    />
                    <View style={s.detailText}>
                      <Text style={s.detailLabel}>TIME</Text>
                      <Text style={s.detailValue}>
                        {formatTime(item.startTime)} –{" "}
                        {formatTime(item.endTime)}
                      </Text>
                    </View>
                  </View>

                  <View style={s.detailItem}>
                    <Ionicons
                      name="location-outline"
                      size={15}
                      color={palette.brand}
                    />
                    <View style={s.detailText}>
                      <Text style={s.detailLabel}>LOCATION</Text>
                      <Text style={s.detailValue} numberOfLines={2}>
                        {item.location || "Not specified"}
                      </Text>
                    </View>
                  </View>

                  <View style={s.detailItem}>
                    <Ionicons
                      name="people-outline"
                      size={15}
                      color={palette.brand}
                    />
                    <View style={s.detailText}>
                      <Text style={s.detailLabel}>GUARDS NEEDED</Text>
                      <Text style={s.detailValue}>
                        {item.guardsNeeded ?? 1}{" "}
                        {(item.guardsNeeded ?? 1) === 1 ? "guard" : "guards"}
                      </Text>
                    </View>
                  </View>
                </View>

                {showAction && item.onAction ? (
                  <TouchableOpacity
                    style={[
                      s.actionButton,
                      item.actionLoading && s.actionDisabled,
                    ]}
                    activeOpacity={0.8}
                    disabled={item.actionLoading}
                    onPress={item.onAction}
                  >
                    {item.actionLoading ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Text style={s.actionText}>
                          {item.actionLabel || "VIEW"}
                        </Text>
                        <Ionicons
                          name="arrow-forward"
                          size={15}
                          color="#FFFFFF"
                        />
                      </>
                    )}
                  </TouchableOpacity>
                ) : null}
              </View>
            );
          })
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
      padding: 20,
      paddingBottom: 35,
    },
    welcomeRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 25,
      gap: 12,
    },
    welcomeText: {
      flex: 1,
    },
    title: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 25,
    },
    subtitle: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 10,
      lineHeight: 16,
      marginTop: 6,
      maxWidth: 260,
    },
    avatar: {
      width: 49,
      height: 49,
      borderRadius: 17,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarText: {
      color: palette.brand,
      fontFamily: fonts.bold,
      fontSize: 13,
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 13,
    },
    sectionTitle: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 14,
    },
    sectionSubtitle: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 9,
      marginTop: 3,
    },
    feedIcon: {
      width: 37,
      height: 37,
      borderRadius: 12,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      alignItems: "center",
      justifyContent: "center",
    },
    loading: {
      paddingVertical: 45,
      alignItems: "center",
    },
    postCard: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 17,
      padding: 15,
      marginBottom: 13,
    },
    postHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 9,
    },
    personAvatar: {
      width: 40,
      height: 40,
      borderRadius: 14,
      backgroundColor: c.surfaceElevated,
      borderWidth: 1,
      borderColor: c.border,
      alignItems: "center",
      justifyContent: "center",
    },
    personAvatarText: {
      color: palette.brand,
      fontFamily: fonts.bold,
      fontSize: 11,
    },
    personDetails: {
      flex: 1,
    },
    personName: {
      color: c.text,
      fontFamily: fonts.semibold,
      fontSize: 11,
    },
    personSubtitle: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 9,
      marginTop: 3,
    },
    statusBadge: {
      borderRadius: 7,
      paddingHorizontal: 8,
      paddingVertical: 6,
    },
    statusText: {
      fontFamily: fonts.bold,
      fontSize: 7,
      letterSpacing: 0.4,
    },
    divider: {
      height: 1,
      backgroundColor: c.border,
      marginVertical: 13,
    },
    eventType: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 15,
    },
    serviceType: {
      color: palette.brand,
      fontFamily: fonts.semibold,
      fontSize: 10,
      marginTop: 4,
    },
    description: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 10,
      lineHeight: 16,
      marginTop: 10,
    },
    detailsContainer: {
      flexDirection: "row",
      flexWrap: "wrap",
      borderTopWidth: 1,
      borderTopColor: c.border,
      marginTop: 14,
      paddingTop: 13,
      rowGap: 14,
    },
    detailItem: {
      width: "50%",
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 8,
      paddingRight: 5,
    },
    detailText: {
      flex: 1,
    },
    detailLabel: {
      color: c.muted,
      fontFamily: fonts.bold,
      fontSize: 7,
      letterSpacing: 0.6,
    },
    detailValue: {
      color: c.text,
      fontFamily: fonts.medium,
      fontSize: 9,
      marginTop: 4,
    },
    actionButton: {
      minHeight: 41,
      borderRadius: 10,
      backgroundColor: palette.brand,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 9,
      marginTop: 15,
    },
    actionText: {
      color: "#FFFFFF",
      fontFamily: fonts.bold,
      fontSize: 9,
      letterSpacing: 0.5,
    },
    actionDisabled: {
      opacity: 0.6,
    },
    emptyCard: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 17,
      padding: 28,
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
      letterSpacing: 0.8,
      textAlign: "center",
      marginTop: 15,
    },
  });