
import React from "react";
import {
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { useTheme } from "../context/ThemeContext";

interface PageHeaderProps {
  onLogout?: () => void;
  loggingOut?: boolean;
}

export default function PageHeader({
  onLogout,
  loggingOut = false,
}: PageHeaderProps) {
  const { colors } = useTheme();

  return (
    <LinearGradient
      colors={[colors.surfaceElevated, colors.background]}
      style={[
        styles.header,
        { borderBottomColor: colors.border },
      ]}
    >
      <View>
        <Text style={[styles.logo, { color: colors.text }]}>
          VIGIL
        </Text>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingTop: 52,
    paddingBottom: 16,
    paddingHorizontal: 22,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
  },

  logo: {
    fontFamily: "sidewalk",
    fontSize: 25,
    letterSpacing: 2,
  },
});