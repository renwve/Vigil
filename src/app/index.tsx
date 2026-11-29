
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

import {
  loginUser,
  registerUser,
  getUserRole,
  type UserRole,
} from "../services/auth";import type { User } from "firebase/auth";
import { useTheme } from "../context/ThemeContext";
import { fonts, palette } from "../theme";

type Role =
  | "independent_security_guard"
  | "employee"
  | "company_admin"
  | "client";

type AuthMode = "choice" | "login" | "role" | "register";

const ROLES: {
  id: Role;
  title: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  {
    id: "independent_security_guard",
    title: "Independent Security Guard",
    description: "Offer security services independently.",
    icon: "shield-checkmark-outline",
  },
  {
    id: "employee",
    title: "Employee",
    description: "Join a security company as a team member.",
    icon: "briefcase-outline",
  },
  {
    id: "company_admin",
    title: "Company Admin",
    description: "Manage your security company and employees.",
    icon: "business-outline",
  },
  {
    id: "client",
    title: "Client",
    description: "Find and book professional security services.",
    icon: "person-outline",
  },
];

export default function AuthScreen() {
  const router = useRouter();
  const { colors } = useTheme();

  const [mode, setMode] = useState<AuthMode>("choice");
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  function startRegistration() {
    setSelectedRole(null);
    setMode("role");
  }

  function selectRole(role: Role) {
    setSelectedRole(role);
    setMode("register");
  }

  function goBack() {
    if (mode === "register") {
      setMode("role");
      return;
    }

    setMode("choice");
    setPassword("");
  }


async function handleSubmit() {
  if (!email.trim() || !password) {
    return Alert.alert(
      "Missing information",
      "Enter your email and password."
    );
  }

  if (mode === "register" && !name.trim()) {
    return Alert.alert("Missing information", "Enter your name.");
  }

  if (mode === "register" && !selectedRole) {
    return Alert.alert(
      "Choose an account type",
      "Please select your role."
    );
  }

  try {
    setLoading(true);

let user: User;
let role: UserRole;

    if (mode === "register") {
      if (!selectedRole) return;

      user = await registerUser(
        name,
        email,
        password,
        selectedRole
      );

      role = selectedRole;
    } else if (mode === "login") {
      user = await loginUser(email, password);
      role = await getUserRole(user.uid);
    } else {
      return;
    }

    if (role === "employee") {
      router.replace("/(employee)");
    } else if (role === "client") {
      router.replace("/(client)");
    } else {
      Alert.alert(
        "Coming soon",
        "This account type is not available yet."
      );
    }
  } catch (error: any) {
    let message =
      error?.message || "Something went wrong. Please try again.";

    if (error?.code === "auth/email-already-in-use") {
      message = "This email is already registered. Please sign in.";
    } else if (error?.code === "auth/invalid-email") {
      message = "Please enter a valid email address.";
    } else if (
      [
        "auth/invalid-credential",
        "auth/wrong-password",
        "auth/user-not-found",
      ].includes(error?.code)
    ) {
      message = "Your email or password is incorrect.";
    }

    Alert.alert("Unable to continue", message);
  } finally {
    setLoading(false);
  }
}

  const s = styles(colors);

  return (
    <KeyboardAvoidingView
      style={s.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={s.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* BRANDING */}

        <View style={s.brand}>
          <LinearGradient
            colors={[palette.brand, palette.brandDark]}
            style={s.logo}
          >
            <Text style={s.logoLetter}>V</Text>
          </LinearGradient>

          <Text style={s.brandName}>VIGIL</Text>

          <Text style={s.tagline}>
            YOUR SAFETY. OUR PRIORITY.
          </Text>
        </View>

        <View style={s.card}>
          {/* WELCOME SCREEN */}

          {mode === "choice" && (
            <>
              <Text style={s.heading}>Welcome to Vigil.</Text>

              <Text style={s.description}>
                Reliable security booking, whenever you need it.
              </Text>

              <TouchableOpacity
                onPress={() => setMode("login")}
                activeOpacity={0.85}
              >
                <LinearGradient
                  colors={[palette.brand, palette.brandDark]}
                  style={s.primary}
                >
                  <Text style={s.primaryText}>LOG IN</Text>
                </LinearGradient>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={startRegistration}
                style={s.secondary}
                activeOpacity={0.85}
              >
                <Text style={s.secondaryText}>CREATE AN ACCOUNT</Text>
              </TouchableOpacity>

              <Text style={s.note}>
                Sign in or create an account to manage your security services.
              </Text>
            </>
          )}

          {/* ROLE SELECTION */}

          {mode === "role" && (
            <>
              <TouchableOpacity onPress={goBack}>
                <Text style={s.back}>‹  Back</Text>
              </TouchableOpacity>

              <Text style={s.stepLabel}>ACCOUNT REGISTRATION</Text>

              <Text style={s.heading}>Join Vigil.</Text>

              <Text style={s.description}>
                First, tell us how you would like to use Vigil.
                Select the account type that best describes you.
              </Text>

              <View style={s.roleList}>
                {ROLES.map((role) => {
                  const selected = selectedRole === role.id;

                  return (
                    <TouchableOpacity
                      key={role.id}
                      activeOpacity={0.8}
                      onPress={() => selectRole(role.id)}
                      style={[
                        s.roleCard,
                        selected && s.roleCardSelected,
                      ]}
                    >
                      <View
                        style={[
                          s.roleIcon,
                          selected && s.roleIconSelected,
                        ]}
                      >
                        <Ionicons
                          name={role.icon}
                          size={25}
                          color={palette.brand}
                        />
                      </View>

                      <View style={s.roleContent}>
                        <Text style={s.roleTitle}>{role.title}</Text>
                        <Text style={s.roleDescription}>
                          {role.description}
                        </Text>
                      </View>

                      <Ionicons
                        name={
                          selected
                            ? "radio-button-on"
                            : "radio-button-off"
                        }
                        size={22}
                        color={selected ? palette.brand : colors.muted}
                      />
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={s.note}>
                Your account type determines how you use Vigil.
              </Text>
            </>
          )}

          {/* LOGIN AND REGISTRATION FORM */}

          {(mode === "login" || mode === "register") && (
            <>
              <TouchableOpacity onPress={goBack}>
                <Text style={s.back}>‹  Back</Text>
              </TouchableOpacity>

              <Text style={s.heading}>
                {mode === "login" ? "Welcome back." : "Create your account."}
              </Text>

              <Text style={s.description}>
                {mode === "login"
                  ? "Sign in to continue to your Vigil account."
                  : "Enter your details to get started with Vigil."}
              </Text>

              {mode === "register" && selectedRole && (
                <TouchableOpacity
                  style={s.selectedRole}
                  onPress={() => setMode("role")}
                >
                  <Ionicons
                    name={
                      ROLES.find((r) => r.id === selectedRole)?.icon ||
                      "person-outline"
                    }
                    size={19}
                    color={palette.brand}
                  />

                  <View style={{ flex: 1 }}>
                    <Text style={s.selectedRoleLabel}>
                      ACCOUNT TYPE
                    </Text>
                    <Text style={s.selectedRoleText}>
                      {ROLES.find((r) => r.id === selectedRole)?.title}
                    </Text>
                  </View>

                  <Text style={s.changeText}>CHANGE</Text>
                </TouchableOpacity>
              )}

              {mode === "register" && (
                <>
                  <Text style={s.label}>FULL NAME</Text>

                  <TextInput
                    style={s.input}
                    placeholder="Enter your full name"
                    placeholderTextColor={colors.muted}
                    value={name}
                    onChangeText={setName}
                    autoCapitalize="words"
                    editable={!loading}
                  />
                </>
              )}

              <Text style={s.label}>EMAIL ADDRESS</Text>

              <TextInput
                style={s.input}
                placeholder="you@example.com"
                placeholderTextColor={colors.muted}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                editable={!loading}
              />

              <Text style={s.label}>PASSWORD</Text>

              <TextInput
                style={s.input}
                placeholder="Enter your password"
                placeholderTextColor={colors.muted}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCapitalize="none"
                onSubmitEditing={handleSubmit}
                editable={!loading}
              />

              <TouchableOpacity
                onPress={handleSubmit}
                disabled={loading}
                activeOpacity={0.85}
              >
                <LinearGradient
                  colors={[palette.brand, palette.brandDark]}
                  style={s.primary}
                >
                  {loading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={s.primaryText}>
                      {mode === "login" ? "SIGN IN" : "CREATE ACCOUNT"}
                    </Text>
                  )}
                </LinearGradient>
              </TouchableOpacity>

              <View style={s.switchRow}>
                <Text style={s.note}>
                  {mode === "login"
                    ? "New to Vigil?"
                    : "Already have an account?"}
                </Text>

                <Text
                  onPress={() => {
                    if (mode === "login") {
                      startRegistration();
                    } else {
                      setMode("login");
                      setPassword("");
                    }
                  }}
                  style={s.secondaryText}
                >
                  {mode === "login" ? " Register" : " Sign in"}
                </Text>
              </View>
            </>
          )}
        </View>

        <Text style={s.footer}>
          SECURE ACCESS · VIGIL SECURITY SERVICES
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = (c: ReturnType<typeof useTheme>["colors"]) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.background,
    },

    scroll: {
      flexGrow: 1,
      justifyContent: "center",
      paddingHorizontal: 24,
      paddingVertical: 30,
    },

    brand: {
      alignItems: "center",
      marginBottom: 25,
    },

    logo: {
      width: 58,
      height: 58,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 10,
    },

    logoLetter: {
      color: "#fff",
      fontFamily: fonts.bold,
      fontSize: 31,
    },

    brandName: {
      color: c.text,
      fontFamily: fonts.logo,
      fontSize: 42,
      letterSpacing: 3,
    },

    tagline: {
      color: palette.brand,
      fontFamily: fonts.bold,
      fontSize: 9,
      letterSpacing: 1.7,
      marginTop: 4,
    },

    card: {
      width: "100%",
      maxWidth: 440,
      alignSelf: "center",
      backgroundColor: c.surface,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: c.border,
      padding: 22,
    },

    stepLabel: {
      color: palette.brand,
      fontFamily: fonts.bold,
      fontSize: 9,
      letterSpacing: 1.5,
      marginBottom: 8,
    },

    heading: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 24,
    },

    description: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 13,
      lineHeight: 21,
      marginTop: 7,
      marginBottom: 16,
    },

    primary: {
      minHeight: 50,
      borderRadius: 13,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 10,
    },

    primaryText: {
      color: "#fff",
      fontFamily: fonts.bold,
      fontSize: 12,
      letterSpacing: 1.2,
    },

    secondary: {
      minHeight: 50,
      borderRadius: 13,
      borderWidth: 1,
      borderColor: palette.brand,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 12,
    },

    secondaryText: {
      color: palette.brand,
      fontFamily: fonts.bold,
      fontSize: 11,
    },

    note: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 11,
      textAlign: "center",
      marginTop: 16,
    },

    back: {
      color: palette.brand,
      fontFamily: fonts.semibold,
      marginBottom: 16,
    },

    roleList: {
      gap: 11,
      marginTop: 5,
    },

    roleCard: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: c.input,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 14,
      padding: 12,
      minHeight: 82,
      gap: 12,
    },

    roleCardSelected: {
      borderColor: palette.brand,
      backgroundColor: c.surfaceElevated,
    },

    roleIcon: {
      width: 46,
      height: 46,
      borderRadius: 13,
      backgroundColor: c.surfaceElevated,
      alignItems: "center",
      justifyContent: "center",
    },

    roleIconSelected: {
      backgroundColor: c.surface,
    },

    roleContent: {
      flex: 1,
      gap: 4,
    },

    roleTitle: {
      color: c.text,
      fontFamily: fonts.semibold,
      fontSize: 12,
    },

    roleDescription: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 10,
      lineHeight: 15,
    },

    selectedRole: {
      flexDirection: "row",
      alignItems: "center",
      gap: 11,
      backgroundColor: c.surfaceElevated,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 12,
      padding: 12,
      marginBottom: 7,
    },

    selectedRoleLabel: {
      color: c.muted,
      fontFamily: fonts.bold,
      fontSize: 8,
      letterSpacing: 1,
    },

    selectedRoleText: {
      color: c.text,
      fontFamily: fonts.semibold,
      fontSize: 11,
      marginTop: 3,
    },

    changeText: {
      color: palette.brand,
      fontFamily: fonts.bold,
      fontSize: 9,
      letterSpacing: 0.5,
    },

    label: {
      color: c.muted,
      fontFamily: fonts.bold,
      fontSize: 10,
      letterSpacing: 1,
      marginTop: 12,
      marginBottom: 7,
    },

    input: {
      backgroundColor: c.input,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 13,
      color: c.text,
      fontFamily: fonts.regular,
      minHeight: 48,
    },

    switchRow: {
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      flexWrap: "wrap",
    },

    footer: {
      color: c.muted,
      opacity: 0.8,
      fontFamily: fonts.medium,
      fontSize: 8,
      letterSpacing: 1,
      textAlign: "center",
      marginTop: 22,
    },
  });
