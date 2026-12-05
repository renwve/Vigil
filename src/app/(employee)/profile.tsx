
import React from "react";
import SharedProfileScreen from "../../components/SharedProfileScreen";

export default function EmployeeProfile() {
  return (
    <SharedProfileScreen
      roleLabel="VIGIL EMPLOYEE"
      links={[
        {
          icon: "calendar-outline",
          title: "My schedule",
          subtitle: "Manage your availability",
          route: "/(employee)/schedule",
        },
        {
          icon: "briefcase-outline",
          title: "My shifts",
          subtitle: "View your security assignments",
          route: "/(employee)/shifts",
        },
        {
          icon: "notifications-outline",
          title: "Shift alerts",
          subtitle: "New booking opportunities and updates",
          route: "/(employee)/alerts",
        },
      ]}
    />
  );
}
