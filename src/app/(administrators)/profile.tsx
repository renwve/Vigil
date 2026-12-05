import React from "react";
import SharedProfileScreen from "../../components/SharedProfileScreen";

export default function AdminProfileScreen() {
  return (
    <SharedProfileScreen
      roleLabel="VIGIL ADMINISTRATOR"
      links={[
        {
          icon: "calendar-outline",
          title: "Bookings",
          subtitle: "Review and manage security bookings",
          route: "/(administrators)/bookings",
        },
        {
          icon: "time-outline",
          title: "Schedule",
          subtitle: "Manage company scheduling",
          route: "/(administrators)/schedule",
        },
        {
          icon: "people-outline",
          title: "Employees",
          subtitle: "View and manage security personnel",
          route: "/(administrators)/employees",
        },
        {
          icon: "notifications-outline",
          title: "Alerts",
          subtitle: "Review administrator notifications",
          route: "/(administrators)/alerts",
        },
      ]}
    />
  );
}