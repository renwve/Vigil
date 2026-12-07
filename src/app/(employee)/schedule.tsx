import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

import PageHeader from "../../components/PageHeader";
import { useTheme } from "../../context/ThemeContext";
import { fonts, palette } from "../../theme";

import {
  EmployeeBooking,
  subscribeToEmployeeShifts,
} from "../../services/employee";

import {
  addUnavailableDate,
  removeUnavailableDate,
  subscribeToMyAvailability,
  updateWeeklyAvailability,
  WEEK_DAYS,
  WeeklyAvailability,
  DEFAULT_WEEKLY_AVAILABILITY,
} from "../../services/availability";

// =====================================================
// DATE HELPERS
// =====================================================

const toDateKey = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const parseDateKey = (value: string): Date => {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
};

const formatDate = (value: string): string => {
  if (!value) return "Date not provided";

  const date = parseDateKey(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
};

const formatTime = (value: string): string => {
  if (!value) return "—";

  const [hours, minutes] = value.split(":").map(Number);

  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) {
    return value;
  }

  const date = new Date();
  date.setHours(hours, minutes, 0, 0);

  return date.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
};

const getMonthLabel = (date: Date): string =>
  date.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });

const getCalendarDays = (month: Date): Date[] => {
  const year = month.getFullYear();
  const monthIndex = month.getMonth();

  const firstDay = new Date(year, monthIndex, 1);
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const leadingDays = firstDay.getDay();
  const totalDays = leadingDays + daysInMonth;
  const weeksNeeded = Math.ceil(totalDays / 7);

  const start = new Date(year, monthIndex, 1 - leadingDays);

  return Array.from({ length: weeksNeeded * 7 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return date;
  });
};

// =====================================================
// SCREEN
// =====================================================

export default function EmployeeScheduleScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const s = useMemo(() => styles(colors), [colors]);

  const today = new Date();

  const [month, setMonth] = useState(
    new Date(today.getFullYear(), today.getMonth(), 1)
  );

  const [selectedDate, setSelectedDate] = useState(toDateKey(today));

  const [shifts, setShifts] = useState<EmployeeBooking[]>([]);
  const [weeklyAvailability, setWeeklyAvailability] =
    useState<WeeklyAvailability>(DEFAULT_WEEKLY_AVAILABILITY);
  const [unavailableDates, setUnavailableDates] = useState<string[]>([]);

  const [loading, setLoading] = useState(true);
  const [savingDay, setSavingDay] = useState<string | null>(null);
  const [savingDate, setSavingDate] = useState(false);

  // -------------------------------------------------
  // SUBSCRIPTIONS
  // -------------------------------------------------

  useEffect(() => {
    let active = true;
    let shiftsLoaded = false;
    let availabilityLoaded = false;

    let unsubscribeShifts: (() => void) | undefined;
    let unsubscribeAvailability: (() => void) | undefined;

    const checkLoaded = () => {
      if (active && shiftsLoaded && availabilityLoaded) {
        setLoading(false);
      }
    };

    unsubscribeShifts = subscribeToEmployeeShifts(
      (items) => {
        if (!active) return;

        setShifts(items);
        shiftsLoaded = true;
        checkLoaded();
      },
      (error) => {
        console.error("Employee shifts error:", error);
        shiftsLoaded = true;
        checkLoaded();
      }
    );

    unsubscribeAvailability = subscribeToMyAvailability(
      (data) => {
        if (!active) return;

        setWeeklyAvailability(data.weeklyAvailability);
        setUnavailableDates(data.unavailableDates);
        availabilityLoaded = true;
        checkLoaded();
      },
      (error) => {
        console.error("Employee availability error:", error);
        availabilityLoaded = true;
        checkLoaded();
      }
    );

    return () => {
      active = false;
      unsubscribeShifts?.();
      unsubscribeAvailability?.();
    };
  }, []);

  // -------------------------------------------------
  // CALENDAR DATA
  // -------------------------------------------------

  const calendarDays = useMemo(() => getCalendarDays(month), [month]);

  const shiftsByDate = useMemo(() => {
    const grouped: Record<string, EmployeeBooking[]> = {};

    shifts.forEach((shift) => {
      const date = shift.date || shift.eventDate;

      if (!date) return;

      if (!grouped[date]) {
        grouped[date] = [];
      }

      grouped[date].push(shift);
    });

    Object.keys(grouped).forEach((date) => {
      grouped[date].sort((a, b) =>
        (a.startTime || "").localeCompare(b.startTime || "")
      );
    });

    return grouped;
  }, [shifts]);

  const selectedShifts = shiftsByDate[selectedDate] ?? [];

  const selectedDateObject = parseDateKey(selectedDate);
  const selectedDayKey = WEEK_DAYS[selectedDateObject.getDay()].key;

  const isSelectedDateUnavailable = unavailableDates.includes(selectedDate);

  const isSelectedDateWeeklyAvailable = weeklyAvailability[selectedDayKey];

  const isSelectedDateAvailable = isSelectedDateUnavailable
    ? false
    : isSelectedDateWeeklyAvailable;

  // -------------------------------------------------
  // MONTH NAVIGATION
  // -------------------------------------------------

  const changeMonth = (direction: number) => {
    setMonth((current) => {
      return new Date(current.getFullYear(), current.getMonth() + direction, 1);
    });
  };

  const goToToday = () => {
    const now = new Date();

    setMonth(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDate(toDateKey(now));
  };

  // -------------------------------------------------
  // WEEKLY AVAILABILITY
  // -------------------------------------------------

  const toggleWeeklyAvailability = async (
    day: keyof WeeklyAvailability,
    value: boolean
  ) => {
    const previous = weeklyAvailability;

    const updated = {
      ...weeklyAvailability,
      [day]: value,
    };

    setWeeklyAvailability(updated);
    setSavingDay(day);

    try {
      await updateWeeklyAvailability(updated);
    } catch (error) {
      setWeeklyAvailability(previous);

      Alert.alert(
        "Unable to update availability",
        error instanceof Error ? error.message : "Please try again."
      );
    } finally {
      setSavingDay(null);
    }
  };

  // -------------------------------------------------
  // SPECIFIC UNAVAILABLE DATES
  // -------------------------------------------------

  const handleAddUnavailableDate = () => {
    if (selectedShifts.length > 0) {
      Alert.alert(
        "You have a shift on this date",
        "You already have an assigned shift on this date. Contact your administrator if you need to change that assignment."
      );
      return;
    }

    if (isSelectedDateUnavailable) {
      Alert.alert(
        "Already unavailable",
        "This date is already marked as unavailable."
      );
      return;
    }

    Alert.alert(
      "Mark date unavailable?",
      `Mark ${formatDate(selectedDate)} as unavailable?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Confirm",
          style: "destructive",
          onPress: async () => {
            try {
              setSavingDate(true);

              await addUnavailableDate(selectedDate);

              Alert.alert(
                "Availability updated",
                "This date has been marked as unavailable."
              );
            } catch (error) {
              Alert.alert(
                "Unable to update date",
                error instanceof Error ? error.message : "Please try again."
              );
            } finally {
              setSavingDate(false);
            }
          },
        },
      ]
    );
  };

  const handleRemoveUnavailableDate = (date: string) => {
    Alert.alert(
      "Remove unavailable date?",
      `Make ${formatDate(
        date
      )} available according to your weekly schedule again?`,
      [
        { text: "Keep unavailable", style: "cancel" },
        {
          text: "Remove",
          onPress: async () => {
            try {
              await removeUnavailableDate(date);
            } catch (error) {
              Alert.alert(
                "Unable to update date",
                error instanceof Error ? error.message : "Please try again."
              );
            }
          },
        },
      ]
    );
  };

  // -------------------------------------------------
  // SHIFT NAVIGATION
  // -------------------------------------------------

  const openShifts = () => {
    router.push("/(employee)/shifts");
  };

  // -------------------------------------------------
  // CALENDAR CELL
  // -------------------------------------------------

  const renderCalendarDay = (date: Date) => {
    const dateKey = toDateKey(date);
    const isCurrentMonth = date.getMonth() === month.getMonth();

    const isSelected = dateKey === selectedDate;
    const isToday = dateKey === toDateKey(today);

    const dayShifts = shiftsByDate[dateKey] ?? [];
    const isUnavailable = unavailableDates.includes(dateKey);

    return (
      <TouchableOpacity
        key={dateKey}
        activeOpacity={0.75}
        onPress={() => setSelectedDate(dateKey)}
        style={[s.calendarDay, !isCurrentMonth && s.outsideMonth]}
      >
        <View
          style={[
            s.dayNumberCircle,
            isToday && s.todayCircle,
            isSelected && s.selectedDayCircle,
          ]}
        >
          <Text
            style={[
              s.dayNumber,
              !isCurrentMonth && s.outsideMonthText,
              isSelected && s.selectedDayText,
              isToday && !isSelected && s.todayText,
            ]}
          >
            {date.getDate()}
          </Text>
        </View>

        {dayShifts.length > 0 ? (
          <View style={s.dayIndicatorRow}>
            <View style={s.shiftDot} />
            <Text
              numberOfLines={1}
              style={[s.dayEventText, isSelected && s.selectedDayText]}
            >
              {dayShifts.length} shift{dayShifts.length > 1 ? "s" : ""}
            </Text>
          </View>
        ) : isUnavailable ? (
          <View style={s.dayIndicatorRow}>
            <View style={s.unavailableDot} />
            <Text style={s.unavailableDayText}>Unavailable</Text>
          </View>
        ) : null}
      </TouchableOpacity>
    );
  };

  // =================================================
  // RENDER
  // =================================================

  return (
    <View style={s.container}>
      <PageHeader />

      <ScrollView
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={s.heading}>My Schedule</Text>
        <Text style={s.subtitle}>
          Keep track of your shifts and let your employer know when you're
          available to work.
        </Text>

        {loading ? (
          <ActivityIndicator
            color={palette.brand}
            size="large"
            style={{ marginTop: 40 }}
          />
        ) : (
          <>
            {/* CALENDAR */}

            <View style={s.calendarCard}>
              <View style={s.calendarHeader}>
                <View>
                  <Text style={s.sectionLabel}>My calendar</Text>
                  <Text style={s.monthTitle}>{getMonthLabel(month)}</Text>
                </View>

                <View style={s.monthControls}>
                  <TouchableOpacity
                    onPress={() => changeMonth(-1)}
                    style={s.monthArrow}
                  >
                    <Ionicons
                      name="chevron-back"
                      size={17}
                      color={colors.text}
                    />
                  </TouchableOpacity>

                  <TouchableOpacity onPress={goToToday} style={s.todayButton}>
                    <Text style={s.todayButtonText}>Today</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => changeMonth(1)}
                    style={s.monthArrow}
                  >
                    <Ionicons
                      name="chevron-forward"
                      size={17}
                      color={colors.text}
                    />
                  </TouchableOpacity>
                </View>
              </View>

              <View style={s.weekHeader}>
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
                  (day) => (
                    <Text key={day} style={s.weekHeaderText}>
                      {day}
                    </Text>
                  )
                )}
              </View>

              <View style={s.calendarGrid}>
                {calendarDays.map(renderCalendarDay)}
              </View>

              <View style={s.legend}>
                <LegendDot
                  color={palette.brand}
                  label="Assigned shift"
                  colors={colors}
                />
                <LegendDot
                  color={palette.danger}
                  label="Unavailable"
                  colors={colors}
                />
              </View>
            </View>

            {/* SELECTED DATE */}

            <View style={s.sectionHeadingRow}>
              <View style={{ flex: 1 }}>
                <Text style={s.sectionLabel}>Selected date</Text>
                <Text style={s.selectedDateTitle}>
                  {formatDate(selectedDate)}
                </Text>
              </View>

              <View
                style={[
                  s.availabilityBadge,
                  {
                    backgroundColor:
                      selectedShifts.length > 0
                        ? "rgba(8,169,232,0.13)"
                        : isSelectedDateAvailable
                        ? "rgba(21,154,114,0.13)"
                        : "rgba(220,75,75,0.13)",
                  },
                ]}
              >
                <Text
                  style={[
                    s.availabilityBadgeText,
                    {
                      color:
                        selectedShifts.length > 0
                          ? palette.brand
                          : isSelectedDateAvailable
                          ? palette.success
                          : palette.danger,
                    },
                  ]}
                >
                  {selectedShifts.length > 0
                    ? "On shift"
                    : isSelectedDateAvailable
                    ? "Available"
                    : "Unavailable"}
                </Text>
              </View>
            </View>

            {selectedShifts.length > 0 ? (
              selectedShifts.map((shift) => (
                <TouchableOpacity
                  key={shift.id}
                  activeOpacity={0.8}
                  onPress={openShifts}
                  style={s.shiftCard}
                >
                  <View style={s.shiftIcon}>
                    <Ionicons
                      name="briefcase-outline"
                      size={20}
                      color={palette.brand}
                    />
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={s.shiftTitle}>
                      {shift.eventType || "Security assignment"}
                    </Text>
                    <Text style={s.shiftSubtitle}>
                      {shift.serviceType || "Security service"}
                    </Text>
                    <Text style={s.shiftTime}>
                      {formatTime(shift.startTime)} – {formatTime(shift.endTime)}
                    </Text>
                    <Text style={s.tapHint}>Tap to view in My Shifts</Text>
                  </View>

                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color={colors.muted}
                  />
                </TouchableOpacity>
              ))
            ) : (
              <View style={s.emptyCard}>
                <Ionicons
                  name="calendar-outline"
                  size={24}
                  color={colors.muted}
                />
                <Text style={s.emptyTitle}>No assigned shifts</Text>
                <Text style={s.emptyText}>
                  Your accepted assignments will appear here.
                </Text>
              </View>
            )}

            {/* SPECIFIC UNAVAILABLE DATE */}

            <TouchableOpacity
              activeOpacity={0.8}
              disabled={savingDate || isSelectedDateUnavailable}
              onPress={handleAddUnavailableDate}
              style={[
                s.unavailableButton,
                isSelectedDateUnavailable && s.disabledButton,
              ]}
            >
              {savingDate ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons
                    name="add-circle-outline"
                    size={18}
                    color="#FFFFFF"
                  />
                  <Text style={s.unavailableButtonText}>
                    {isSelectedDateUnavailable
                      ? "Date already marked unavailable"
                      : "Mark selected date unavailable"}
                  </Text>
                </>
              )}
            </TouchableOpacity>

            {/* WEEKLY AVAILABILITY */}

            <View style={s.sectionHeadingRow}>
              <View style={{ flex: 1 }}>
                <Text style={s.sectionLabel}>Recurring availability</Text>
                <Text style={s.sectionTitle}>Weekly availability</Text>
                <Text style={s.sectionDescription}>
                  Choose the days you are normally available to work.
                </Text>
              </View>
              <Ionicons name="repeat-outline" size={23} color={palette.brand} />
            </View>

            <View style={s.weeklyCard}>
              {WEEK_DAYS.map((day, index) => (
                <View
                  key={day.key}
                  style={[
                    s.weeklyRow,
                    index === WEEK_DAYS.length - 1 && {
                      borderBottomWidth: 0,
                    },
                  ]}
                >
                  <View style={s.weeklyDayIcon}>
                    <Text style={s.weeklyDayShort}>{day.short}</Text>
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={s.weeklyDayName}>{day.label}</Text>
                    <Text style={s.weeklyDayStatus}>
                      {weeklyAvailability[day.key]
                        ? "Available to work"
                        : "Not available"}
                    </Text>
                  </View>

                  {savingDay === day.key ? (
                    <ActivityIndicator color={palette.brand} />
                  ) : (
                    <Switch
                      value={weeklyAvailability[day.key]}
                      onValueChange={(value) =>
                        toggleWeeklyAvailability(day.key, value)
                      }
                      trackColor={{
                        false: colors.border,
                        true: palette.brand,
                      }}
                      thumbColor="#FFFFFF"
                    />
                  )}
                </View>
              ))}
            </View>

            {/* SPECIFIC UNAVAILABLE DATES LIST */}

            <View style={s.sectionHeadingRow}>
              <View style={{ flex: 1 }}>
                <Text style={s.sectionLabel}>Date exceptions</Text>
                <Text style={s.sectionTitle}>Unavailable dates</Text>
              </View>

              <Text style={s.countText}>{unavailableDates.length}</Text>
            </View>

            {unavailableDates.length === 0 ? (
              <View style={s.emptyCard}>
                <Ionicons
                  name="checkmark-circle-outline"
                  size={24}
                  color={palette.success}
                />
                <Text style={s.emptyTitle}>No date exceptions</Text>
                <Text style={s.emptyText}>
                  Dates you mark unavailable will appear here.
                </Text>
              </View>
            ) : (
              [...unavailableDates].sort().map((date) => (
                <View key={date} style={s.unavailableDateRow}>
                  <View style={s.unavailableDateIcon}>
                    <Ionicons
                      name="calendar-outline"
                      size={18}
                      color={palette.danger}
                    />
                  </View>

                  <Text style={s.unavailableDateText}>{formatDate(date)}</Text>

                  <TouchableOpacity
                    onPress={() => handleRemoveUnavailableDate(date)}
                    style={s.removeDateButton}
                  >
                    <Ionicons name="close" size={17} color={colors.muted} />
                  </TouchableOpacity>
                </View>
              ))
            )}
          </>
        )}

        <Text style={s.footer}>Protection when you need it most.</Text>
      </ScrollView>
    </View>
  );
}

// =====================================================
// SMALL COMPONENTS
// =====================================================

function LegendDot({
  color,
  label,
  colors,
}: {
  color: string;
  label: string;
  colors: ReturnType<typeof useTheme>["colors"];
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <View
        style={{
          width: 7,
          height: 7,
          borderRadius: 4,
          backgroundColor: color,
        }}
      />
      <Text
        style={{
          color: colors.muted,
          fontFamily: fonts.medium,
          fontSize: 9,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

// =====================================================
// STYLES
// =====================================================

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

    heading: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 25,
      marginTop: 0,
    },

    subtitle: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 11,
      lineHeight: 17,
      marginTop: 5,
      marginBottom: 20,
    },

    calendarCard: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 16,
      padding: 14,
    },

    calendarHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 16,
    },

    sectionLabel: {
      color: c.muted,
      fontFamily: fonts.bold,
      fontSize: 8,
      letterSpacing: 0.4,
    },

    monthTitle: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 17,
      marginTop: 5,
    },

    monthControls: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
    },

    monthArrow: {
      width: 30,
      height: 30,
      borderRadius: 9,
      backgroundColor: c.surfaceElevated,
      alignItems: "center",
      justifyContent: "center",
    },

    todayButton: {
      paddingHorizontal: 9,
      paddingVertical: 8,
      borderRadius: 8,
      backgroundColor: c.surfaceElevated,
    },

    todayButtonText: {
      color: palette.brand,
      fontFamily: fonts.bold,
      fontSize: 8,
      letterSpacing: 0.2,
    },

    weekHeader: {
      flexDirection: "row",
      marginBottom: 7,
    },

    weekHeaderText: {
      width: `${100 / 7}%`,
      color: c.muted,
      textAlign: "center",
      fontFamily: fonts.medium,
      fontSize: 8,
    },

    calendarGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
    },

    calendarDay: {
      width: `${100 / 7}%`,
      minHeight: 61,
      alignItems: "center",
      paddingTop: 5,
    },

    outsideMonth: {
      opacity: 0.35,
    },

    dayNumberCircle: {
      width: 27,
      height: 27,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
    },

    todayCircle: {
      borderWidth: 1,
      borderColor: palette.brand,
    },

    selectedDayCircle: {
      backgroundColor: palette.brand,
      borderRadius: 14,
    },

    dayNumber: {
      color: c.text,
      fontFamily: fonts.medium,
      fontSize: 10,
    },

    outsideMonthText: {
      color: c.muted,
    },

    selectedDayText: {
      color: "#FFFFFF",
    },

    todayText: {
      color: palette.brand,
      fontFamily: fonts.bold,
    },

    dayIndicatorRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 3,
      marginTop: 3,
      maxWidth: "100%",
    },

    shiftDot: {
      width: 5,
      height: 5,
      borderRadius: 3,
      backgroundColor: palette.brand,
    },

    unavailableDot: {
      width: 5,
      height: 5,
      borderRadius: 3,
      backgroundColor: palette.danger,
    },

    dayEventText: {
      color: palette.brand,
      fontFamily: fonts.bold,
      fontSize: 6,
    },

    unavailableDayText: {
      color: palette.danger,
      fontFamily: fonts.bold,
      fontSize: 6,
    },

    legend: {
      flexDirection: "row",
      gap: 17,
      paddingTop: 12,
      marginTop: 8,
      borderTopWidth: 1,
      borderTopColor: c.border,
    },

    sectionHeadingRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 20,
      marginBottom: 12,
    },

    selectedDateTitle: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 15,
      marginTop: 5,
    },

    availabilityBadge: {
      paddingHorizontal: 9,
      paddingVertical: 7,
      borderRadius: 8,
    },

    availabilityBadgeText: {
      fontFamily: fonts.bold,
      fontSize: 7,
      letterSpacing: 0.2,
    },

    shiftCard: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 16,
      padding: 14,
      flexDirection: "row",
      alignItems: "center",
      gap: 11,
      marginBottom: 12,
    },

    shiftIcon: {
      width: 42,
      height: 42,
      borderRadius: 12,
      backgroundColor: c.surfaceElevated,
      alignItems: "center",
      justifyContent: "center",
    },

    shiftTitle: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 12,
    },

    shiftSubtitle: {
      color: c.muted,
      fontFamily: fonts.medium,
      fontSize: 9,
      marginTop: 3,
    },

    shiftTime: {
      color: c.text,
      fontFamily: fonts.semibold,
      fontSize: 9,
      marginTop: 6,
    },

    tapHint: {
      color: palette.brand,
      fontFamily: fonts.bold,
      fontSize: 7,
      letterSpacing: 0.2,
      marginTop: 7,
    },

    emptyCard: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 16,
      padding: 20,
      alignItems: "center",
    },

    emptyTitle: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 12,
      marginTop: 9,
    },

    emptyText: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 9,
      lineHeight: 15,
      textAlign: "center",
      marginTop: 5,
    },

    unavailableButton: {
      minHeight: 45,
      backgroundColor: palette.danger,
      borderRadius: 11,
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "row",
      gap: 8,
      marginTop: 12,
      paddingHorizontal: 12,
    },

    disabledButton: {
      opacity: 0.5,
    },

    unavailableButtonText: {
      color: "#FFFFFF",
      fontFamily: fonts.bold,
      fontSize: 8,
      letterSpacing: 0.2,
      textAlign: "center",
    },

    sectionTitle: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 15,
      marginTop: 5,
    },

    sectionDescription: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 9,
      lineHeight: 14,
      marginTop: 5,
    },

    weeklyCard: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 16,
      paddingHorizontal: 13,
    },

    weeklyRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
      gap: 11,
    },

    weeklyDayIcon: {
      width: 37,
      height: 37,
      borderRadius: 11,
      backgroundColor: c.surfaceElevated,
      alignItems: "center",
      justifyContent: "center",
    },

    weeklyDayShort: {
      color: palette.brand,
      fontFamily: fonts.bold,
      fontSize: 9,
    },

    weeklyDayName: {
      color: c.text,
      fontFamily: fonts.semibold,
      fontSize: 11,
    },

    weeklyDayStatus: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 9,
      marginTop: 3,
    },

    countText: {
      color: palette.brand,
      fontFamily: fonts.bold,
      fontSize: 12,
    },

    unavailableDateRow: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 12,
      padding: 11,
      marginBottom: 8,
      gap: 10,
    },

    unavailableDateIcon: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: "rgba(220,75,75,0.10)",
      alignItems: "center",
      justifyContent: "center",
    },

    unavailableDateText: {
      flex: 1,
      color: c.text,
      fontFamily: fonts.medium,
      fontSize: 10,
    },

    removeDateButton: {
      width: 29,
      height: 29,
      borderRadius: 9,
      backgroundColor: c.surfaceElevated,
      alignItems: "center",
      justifyContent: "center",
    },

    footer: {
      color: c.muted,
      fontFamily: fonts.medium,
      fontSize: 8,
      letterSpacing: 0,
      textAlign: "center",
      marginTop: 25,
    },
  });