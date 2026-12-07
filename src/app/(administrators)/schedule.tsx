import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import PageHeader from "../../components/PageHeader";
import { useTheme } from "../../context/ThemeContext";
import { fonts, palette } from "../../theme";

import {
  AdminBooking,
  AdminEmployee,
  subscribeToAdminBookings,
  subscribeToAdminEmployees,
} from "../../services/admin";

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

type EmployeeDayStatus = "available" | "unavailable" | "shift";

// =====================================================
// SCREEN
// =====================================================

export default function AdminScheduleScreen() {
  const { colors } = useTheme();
  const s = useMemo(() => styles(colors), [colors]);

  const today = new Date();

  const [month, setMonth] = useState(
    new Date(today.getFullYear(), today.getMonth(), 1)
  );

  const [selectedDate, setSelectedDate] = useState(toDateKey(today));

  const [bookings, setBookings] = useState<AdminBooking[]>([]);
  const [employees, setEmployees] = useState<AdminEmployee[]>([]);

  const [loading, setLoading] = useState(true);
  const [expandedEmployeeId, setExpandedEmployeeId] = useState<string | null>(
    null
  );

  // -------------------------------------------------
  // SUBSCRIPTIONS
  // -------------------------------------------------

  useEffect(() => {
    let active = true;
    let bookingsLoaded = false;
    let employeesLoaded = false;

    let unsubscribeBookings: (() => void) | undefined;
    let unsubscribeEmployees: (() => void) | undefined;

    const checkLoaded = () => {
      if (active && bookingsLoaded && employeesLoaded) {
        setLoading(false);
      }
    };

    unsubscribeBookings = subscribeToAdminBookings(
      (items) => {
        if (!active) return;

        setBookings(items);
        bookingsLoaded = true;
        checkLoaded();
      },
      (error) => {
        console.error("Admin bookings subscription error:", error);
        bookingsLoaded = true;
        checkLoaded();
      }
    );

    unsubscribeEmployees = subscribeToAdminEmployees(
      (items) => {
        if (!active) return;

        setEmployees(items);
        employeesLoaded = true;
        checkLoaded();
      },
      (error) => {
        console.error("Admin employees subscription error:", error);
        employeesLoaded = true;
        checkLoaded();
      }
    );

    return () => {
      active = false;
      unsubscribeBookings?.();
      unsubscribeEmployees?.();
    };
  }, []);

  // -------------------------------------------------
  // CALENDAR DATA
  // -------------------------------------------------

  const calendarDays = useMemo(() => getCalendarDays(month), [month]);

  const bookingsByDate = useMemo(() => {
    const grouped: Record<string, AdminBooking[]> = {};

    bookings.forEach((booking) => {
      const date = booking.date || booking.eventDate;

      if (!date) return;

      // Exclude cancelled and completed bookings from the
      // active schedule calendar.
      if (booking.status === "Cancelled" || booking.status === "Completed") {
        return;
      }

      if (!grouped[date]) {
        grouped[date] = [];
      }

      grouped[date].push(booking);
    });

    Object.keys(grouped).forEach((date) => {
      grouped[date].sort((a, b) =>
        (a.startTime || "").localeCompare(b.startTime || "")
      );
    });

    return grouped;
  }, [bookings]);

  const selectedBookings = bookingsByDate[selectedDate] ?? [];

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
  // EMPLOYEE STATUS FOR SELECTED DATE
  // -------------------------------------------------

  const getEmployeeStatus = (
    employee: AdminEmployee,
    dateKey: string
  ): EmployeeDayStatus => {
    const assignedShift = bookings.some((booking) => {
      const bookingDate = booking.date || booking.eventDate;

      return (
        booking.employeeId === employee.id &&
        bookingDate === dateKey &&
        booking.status !== "Cancelled" &&
        booking.status !== "Completed"
      );
    });

    // An assigned shift takes priority.
    if (assignedShift) {
      return "shift";
    }

    // A specific unavailable date overrides the weekly schedule.
    if (employee.unavailableDates.includes(dateKey)) {
      return "unavailable";
    }

    const date = parseDateKey(dateKey);
    const dayKeys = [
      "sunday",
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
      "saturday",
    ] as const;

    const dayKey = dayKeys[date.getDay()];

    return employee.weeklyAvailability?.[dayKey] ? "available" : "unavailable";
  };

  const getStatusLabel = (status: EmployeeDayStatus) => {
    if (status === "shift") return "On shift";
    if (status === "available") return "Available";
    return "Unavailable";
  };

  const getStatusColor = (status: EmployeeDayStatus) => {
    if (status === "shift") return palette.brand;
    if (status === "available") return palette.success;
    return palette.danger;
  };

  const getStatusBackground = (status: EmployeeDayStatus) => {
    if (status === "shift") return "rgba(8,169,232,0.12)";
    if (status === "available") return "rgba(21,154,114,0.12)";
    return "rgba(220,75,75,0.12)";
  };

  // -------------------------------------------------
  // EMPLOYEE EXPANSION CALENDAR
  // -------------------------------------------------

  const renderEmployeeCalendar = (employee: AdminEmployee) => {
    const days = getCalendarDays(month);

    return (
      <View style={s.employeeCalendar}>
        <View style={s.employeeCalendarHeader}>
          <Text style={s.employeeCalendarTitle}>{getMonthLabel(month)}</Text>

          <Text style={s.employeeCalendarHint}>Daily availability</Text>
        </View>

        <View style={s.employeeWeekHeader}>
          {["S", "M", "T", "W", "T", "F", "S"].map((day, index) => (
            <Text key={`${day}-${index}`} style={s.employeeWeekHeaderText}>
              {day}
            </Text>
          ))}
        </View>

        <View style={s.employeeCalendarGrid}>
          {days.map((date) => {
            const dateKey = toDateKey(date);
            const isCurrentMonth = date.getMonth() === month.getMonth();

            const status = getEmployeeStatus(employee, dateKey);
            const isSelected = dateKey === selectedDate;

            return (
              <View
                key={dateKey}
                style={[
                  s.employeeCalendarDay,
                  !isCurrentMonth && { opacity: 0.3 },
                ]}
              >
                <View
                  style={[
                    s.employeeCalendarDayCircle,
                    {
                      backgroundColor: getStatusBackground(status),
                    },
                    isSelected && {
                      borderWidth: 1,
                      borderColor: getStatusColor(status),
                    },
                  ]}
                >
                  <Text
                    style={[
                      s.employeeCalendarDayText,
                      { color: getStatusColor(status) },
                    ]}
                  >
                    {date.getDate()}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>

        <View style={s.employeeCalendarLegend}>
          <SmallLegend color={palette.success} label="Available" />
          <SmallLegend color={palette.brand} label="On shift" />
          <SmallLegend color={palette.danger} label="Unavailable" />
        </View>

        <View style={s.selectedEmployeeDate}>
          <Text style={s.selectedEmployeeDateLabel}>Selected date</Text>
          <Text style={s.selectedEmployeeDateValue}>
            {formatDate(selectedDate)}
          </Text>

          <View
            style={[
              s.employeeStatusPill,
              {
                backgroundColor: getStatusBackground(
                  getEmployeeStatus(employee, selectedDate)
                ),
              },
            ]}
          >
            <Text
              style={[
                s.employeeStatusPillText,
                {
                  color: getStatusColor(
                    getEmployeeStatus(employee, selectedDate)
                  ),
                },
              ]}
            >
              {getStatusLabel(getEmployeeStatus(employee, selectedDate))}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  // -------------------------------------------------
  // CALENDAR DAY CELL
  // -------------------------------------------------

  const renderCalendarDay = (date: Date) => {
    const dateKey = toDateKey(date);
    const isCurrentMonth = date.getMonth() === month.getMonth();

    const isSelected = dateKey === selectedDate;
    const isToday = dateKey === toDateKey(today);

    const dayBookings = bookingsByDate[dateKey] ?? [];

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

        {dayBookings.length > 0 && (
          <>
            <View style={s.dayIndicatorRow}>
              <View style={s.bookingDot} />
              <Text
                numberOfLines={1}
                style={[s.dayEventText, isSelected && s.selectedDayText]}
              >
                {dayBookings.length} booking
                {dayBookings.length > 1 ? "s" : ""}
              </Text>
            </View>

            {dayBookings.slice(0, 1).map((booking) => (
              <Text
                key={booking.id}
                numberOfLines={1}
                style={[s.dayBookingTitle, isSelected && s.selectedDayText]}
              >
                {booking.eventType || "Booking"}
              </Text>
            ))}
          </>
        )}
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
        <Text style={s.heading}>Schedule</Text>
        <Text style={s.subtitle}>
          View company bookings and check employee availability across your
          team.
        </Text>

        {loading ? (
          <ActivityIndicator
            color={palette.brand}
            size="large"
            style={{ marginTop: 40 }}
          />
        ) : (
          <>
            {/* COMPANY CALENDAR */}

            <View style={s.calendarCard}>
              <View style={s.calendarHeader}>
                <View>
                  <Text style={s.sectionLabel}>Company calendar</Text>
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
                <SmallLegend
                  color={palette.brand}
                  label="Scheduled booking"
                />
              </View>
            </View>

            {/* SELECTED DATE BOOKINGS */}

            <View style={s.sectionHeadingRow}>
              <View style={{ flex: 1 }}>
                <Text style={s.sectionLabel}>Selected date</Text>
                <Text style={s.sectionTitle}>{formatDate(selectedDate)}</Text>
              </View>

              <Text style={s.countText}>
                {selectedBookings.length} booking
                {selectedBookings.length === 1 ? "" : "s"}
              </Text>
            </View>

            {selectedBookings.length === 0 ? (
              <View style={s.emptyCard}>
                <Ionicons
                  name="calendar-outline"
                  size={25}
                  color={colors.muted}
                />
                <Text style={s.emptyTitle}>No scheduled bookings</Text>
                <Text style={s.emptyText}>
                  Active company bookings for this date will appear here.
                </Text>
              </View>
            ) : (
              selectedBookings.map((booking) => (
                <View key={booking.id} style={s.bookingCard}>
                  <View style={s.bookingIcon}>
                    <Ionicons
                      name="shield-checkmark-outline"
                      size={20}
                      color={palette.brand}
                    />
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={s.bookingTitle}>
                      {booking.eventType || "Security booking"}
                    </Text>

                    <Text style={s.bookingSubtitle}>
                      {booking.serviceType || "Security service"}
                    </Text>

                    <View style={s.bookingMetaRow}>
                      <Ionicons
                        name="time-outline"
                        size={12}
                        color={colors.muted}
                      />
                      <Text style={s.bookingMeta}>
                        {formatTime(booking.startTime)} –{" "}
                        {formatTime(booking.endTime)}
                      </Text>
                    </View>

                    <View style={s.bookingMetaRow}>
                      <Ionicons
                        name="people-outline"
                        size={12}
                        color={colors.muted}
                      />
                      <Text style={s.bookingMeta}>
                        {booking.guardsNeeded} guard(s) requested
                      </Text>
                    </View>

                    <View style={s.bookingMetaRow}>
                      <Ionicons
                        name="location-outline"
                        size={12}
                        color={colors.muted}
                      />
                      <Text style={s.bookingMeta} numberOfLines={1}>
                        {booking.address || "Address not provided"}
                      </Text>
                    </View>

                    <View style={s.bookingFooter}>
                      <Text style={s.bookingStatus}>{booking.status}</Text>

                      {booking.employeeName ? (
                        <Text style={s.assignedEmployee}>
                          {booking.employeeName}
                        </Text>
                      ) : (
                        <Text style={s.unassignedEmployee}>
                          Not assigned
                        </Text>
                      )}
                    </View>
                  </View>
                </View>
              ))
            )}

            {/* EMPLOYEE AVAILABILITY */}

            <View style={s.sectionHeadingRow}>
              <View style={{ flex: 1 }}>
                <Text style={s.sectionLabel}>Team availability</Text>
                <Text style={s.sectionTitle}>Employees</Text>
                <Text style={s.sectionDescription}>
                  Availability for {formatDate(selectedDate)}. Select an
                  employee to view their calendar.
                </Text>
              </View>

              <Text style={s.countText}>{employees.length}</Text>
            </View>

            <View style={s.legendEmployee}>
              <SmallLegend color={palette.success} label="Available" />
              <SmallLegend color={palette.brand} label="On shift" />
              <SmallLegend color={palette.danger} label="Unavailable" />
            </View>

            {employees.length === 0 ? (
              <View style={s.emptyCard}>
                <Ionicons
                  name="people-outline"
                  size={25}
                  color={colors.muted}
                />
                <Text style={s.emptyTitle}>No employees found</Text>
                <Text style={s.emptyText}>
                  Registered employees and independent guards will appear
                  here.
                </Text>
              </View>
            ) : (
              employees.map((employee) => {
                const status = getEmployeeStatus(employee, selectedDate);

                const expanded = expandedEmployeeId === employee.id;

                const statusColor = getStatusColor(status);
                const statusBackground = getStatusBackground(status);

                return (
                  <View key={employee.id} style={s.employeeCard}>
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() =>
                        setExpandedEmployeeId(expanded ? null : employee.id)
                      }
                      style={s.employeeCardHeader}
                    >
                      <View
                        style={[
                          s.employeeAvatar,
                          {
                            backgroundColor: statusBackground,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            s.employeeAvatarText,
                            { color: statusColor },
                          ]}
                        >
                          {employee.name.trim().charAt(0).toUpperCase() || "E"}
                        </Text>
                      </View>

                      <View style={{ flex: 1 }}>
                        <Text style={s.employeeName}>{employee.name}</Text>

                        <Text style={s.employeeRole}>
                          {employee.role === "independent_security_guard"
                            ? "Independent guard"
                            : "Employee"}
                        </Text>

                        <Text style={s.employeeEmail} numberOfLines={1}>
                          {employee.email || "No email provided"}
                        </Text>
                      </View>

                      <View style={s.employeeRight}>
                        <View
                          style={[
                            s.employeeStatusPill,
                            { backgroundColor: statusBackground },
                          ]}
                        >
                          <Text
                            style={[
                              s.employeeStatusPillText,
                              { color: statusColor },
                            ]}
                          >
                            {getStatusLabel(status)}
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

                    {expanded && (
                      <View style={s.expandedEmployee}>
                        <View style={s.employeeDivider} />

                        <View style={s.employeeContactRow}>
                          <Ionicons
                            name="call-outline"
                            size={13}
                            color={colors.muted}
                          />
                          <Text style={s.employeeContact}>
                            {employee.phone || "No phone provided"}
                          </Text>
                        </View>

                        {renderEmployeeCalendar(employee)}
                      </View>
                    )}
                  </View>
                );
              })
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

function SmallLegend({ color, label }: { color: string; label: string }) {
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
          color: "#8A9BAD",
          fontFamily: fonts.medium,
          fontSize: 8,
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

    bookingDot: {
      width: 5,
      height: 5,
      borderRadius: 3,
      backgroundColor: palette.brand,
    },

    dayEventText: {
      color: palette.brand,
      fontFamily: fonts.bold,
      fontSize: 6,
    },

    dayBookingTitle: {
      color: c.muted,
      fontFamily: fonts.medium,
      fontSize: 6,
      marginTop: 2,
      maxWidth: "95%",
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

    countText: {
      color: palette.brand,
      fontFamily: fonts.bold,
      fontSize: 11,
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

    bookingCard: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 16,
      padding: 14,
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 11,
      marginBottom: 12,
    },

    bookingIcon: {
      width: 42,
      height: 42,
      borderRadius: 12,
      backgroundColor: c.surfaceElevated,
      alignItems: "center",
      justifyContent: "center",
    },

    bookingTitle: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 12,
    },

    bookingSubtitle: {
      color: c.muted,
      fontFamily: fonts.medium,
      fontSize: 9,
      marginTop: 3,
    },

    bookingMetaRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginTop: 7,
    },

    bookingMeta: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 9,
      flex: 1,
    },

    bookingFooter: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 11,
      paddingTop: 9,
      borderTopWidth: 1,
      borderTopColor: c.border,
    },

    bookingStatus: {
      color: palette.brand,
      fontFamily: fonts.bold,
      fontSize: 7,
      letterSpacing: 0.2,
    },

    assignedEmployee: {
      color: palette.success,
      fontFamily: fonts.semibold,
      fontSize: 8,
    },

    unassignedEmployee: {
      color: c.muted,
      fontFamily: fonts.medium,
      fontSize: 8,
    },

    legendEmployee: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 14,
      marginBottom: 12,
    },

    employeeCard: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 16,
      marginBottom: 12,
      overflow: "hidden",
    },

    employeeCardHeader: {
      flexDirection: "row",
      alignItems: "center",
      padding: 13,
      gap: 11,
    },

    employeeAvatar: {
      width: 43,
      height: 43,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
    },

    employeeAvatarText: {
      fontFamily: fonts.bold,
      fontSize: 16,
    },

    employeeName: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 12,
    },

    employeeRole: {
      color: palette.brand,
      fontFamily: fonts.bold,
      fontSize: 8,
      letterSpacing: 0,
      marginTop: 4,
    },

    employeeEmail: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 8,
      marginTop: 4,
    },

    employeeRight: {
      alignItems: "flex-end",
      marginLeft: 4,
    },

employeeStatusPill: {
  flexDirection: "row",
  alignItems: "center",
  paddingHorizontal: 9,
  paddingVertical: 5,
  borderRadius: 20,
  gap: 5,
},

    employeeStatusPillText: {
      fontFamily: fonts.bold,
      fontSize: 7,
      letterSpacing: 0.2,
    },

    expandedEmployee: {
      paddingHorizontal: 13,
      paddingBottom: 14,
    },

    employeeDivider: {
      height: 1,
      backgroundColor: c.border,
      marginBottom: 12,
    },

    employeeContactRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
      marginBottom: 13,
    },

    employeeContact: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 9,
    },

    employeeCalendar: {
      backgroundColor: c.surfaceElevated,
      borderRadius: 12,
      padding: 11,
    },

    employeeCalendarHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 12,
    },

    employeeCalendarTitle: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 12,
    },

    employeeCalendarHint: {
      color: c.muted,
      fontFamily: fonts.medium,
      fontSize: 7,
      letterSpacing: 0,
    },

    employeeWeekHeader: {
      flexDirection: "row",
      marginBottom: 6,
    },

    employeeWeekHeaderText: {
      width: `${100 / 7}%`,
      color: c.muted,
      textAlign: "center",
      fontFamily: fonts.medium,
      fontSize: 8,
    },

    employeeCalendarGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
    },

    employeeCalendarDay: {
      width: `${100 / 7}%`,
      height: 35,
      alignItems: "center",
      justifyContent: "center",
    },

    employeeCalendarDayCircle: {
      width: 27,
      height: 27,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
    },

    employeeCalendarDayText: {
      fontFamily: fonts.bold,
      fontSize: 9,
    },

    employeeCalendarLegend: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 12,
      borderTopWidth: 1,
      borderTopColor: c.border,
      paddingTop: 10,
      marginTop: 8,
    },

    selectedEmployeeDate: {
      marginTop: 13,
      paddingTop: 11,
      borderTopWidth: 1,
      borderTopColor: c.border,
    },

    selectedEmployeeDateLabel: {
      color: c.muted,
      fontFamily: fonts.bold,
      fontSize: 7,
      letterSpacing: 0.2,
    },

    selectedEmployeeDateValue: {
      color: c.text,
      fontFamily: fonts.semibold,
      fontSize: 10,
      marginTop: 4,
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