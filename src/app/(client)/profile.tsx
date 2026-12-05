
import React from "react";
import SharedProfileScreen from "../../components/SharedProfileScreen";

export default function ProfileScreen() {
  return (
    <SharedProfileScreen
      roleLabel="VIGIL CLIENT"
      links={[
        {
          icon: "calendar-outline",
          title: "My bookings",
          subtitle: "View your security bookings",
          route: "/(client)/book",
        },
        {
          icon: "notifications-outline",
          title: "Alerts",
          subtitle: "Booking updates and administrator requests",
          route: "/(client)/alerts",
        },
      ]}
    />
  );
}
