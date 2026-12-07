
import React, { useState } from "react";

import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  Vibration,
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
} from "../services/auth";

import { useTheme } from "../context/ThemeContext";
import { fonts, palette } from "../theme";

type AuthMode = "choice" | "login" | "role" | "register" | "welcome";

type FieldErrors = {
  name?: string;
  email?: string;
  password?: string;
  role?: string;
};

const ROLES: {
  id: UserRole;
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
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState("");

  function vibrate() {
    Vibration.vibrate(100);
  }

  function clearErrors() {
    setErrors({});
    setSubmitError("");
  }

  function updateField(
    field: keyof FieldErrors,
    value: string
  ) {
    if (field === "name") setName(value);
    if (field === "email") setEmail(value);
    if (field === "password") setPassword(value);

    setErrors((previous) => ({
      ...previous,
      [field]: undefined,
    }));

    setSubmitError("");
  }

  function startRegistration() {
    clearErrors();
    setSelectedRole(null);
    setMode("role");
  }

  function selectRole(role: UserRole) {
    setSelectedRole(role);
    clearErrors();
    setMode("register");
  }

  function goBack() {
    clearErrors();

    if (mode === "register") {
      setMode("role");
      return;
    }

    if (mode === "role") {
      setMode("choice");
      return;
    }

    setMode("choice");
    setPassword("");
  }

  function navigateByRole(role: UserRole) {
    switch (role) {
      case "company_admin":
        router.replace("/(administrators)" as never);
        break;

      case "employee":
        router.replace("/(employee)" as never);
        break;

      case "client":
        router.replace("/(client)" as never);
        break;

      case "independent_security_guard":
        setSubmitError(
          "The independent security guard dashboard is not available yet."
        );
        break;

      default:
        setSubmitError("Your account has an unsupported role.");
    }
  }

  function validateForm() {
    const newErrors: FieldErrors = {};

    if (mode === "register" && !name.trim()) {
      newErrors.name = "Please enter your full name.";
    }

    if (!email.trim()) {
      newErrors.email = "Please enter your email address.";
    } else if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
      newErrors.email = "Please enter a valid email address.";
    }

    if (!password) {
      newErrors.password = "Please enter your password.";
    } else if (mode === "register" && password.length < 6) {
      newErrors.password =
        "Your password must contain at least 6 characters.";
    }

    if (mode === "register" && !selectedRole) {
      newErrors.role = "Please select an account type.";
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      vibrate();
      return false;
    }

    return true;
  }

  async function handleSubmit() {
    if (loading) return;

    clearErrors();

    if (!validateForm()) return;

    const cleanEmail = email.trim().toLowerCase();

    try {
      setLoading(true);

      if (mode === "register") {
        if (!selectedRole) return;

        await registerUser(
          name.trim(),
          cleanEmail,
          password,
          selectedRole
        );

        setPassword("");
        setShowPassword(false);
        setErrors({});
        setSubmitError("");

        // Show our custom success screen instead of a system alert.
        setMode("welcome");
      } else if (mode === "login") {
        const user = await loginUser(cleanEmail, password);
        const role = await getUserRole(user.uid);

        navigateByRole(role);
      }
    } catch (error: unknown) {
      const firebaseError = error as {
        code?: string;
        message?: string;
      };

      let message =
        firebaseError.message ||
        "Something went wrong. Please try again.";

      if (firebaseError.code === "auth/email-already-in-use") {
        message = "This email is already registered. Please log in.";
      } else if (firebaseError.code === "auth/invalid-email") {
        message = "Please enter a valid email address.";
      } else if (
        [
          "auth/invalid-credential",
          "auth/wrong-password",
          "auth/user-not-found",
        ].includes(firebaseError.code ?? "")
      ) {
        message = "Your email or password is incorrect.";
      } else if (firebaseError.code === "auth/weak-password") {
        message = "Your password must contain at least 6 characters.";
      } else if (firebaseError.code === "auth/network-request-failed") {
        message = "Unable to connect. Check your internet connection.";
      } else if (firebaseError.code === "auth/too-many-requests") {
        message = "Too many attempts. Please try again later.";
      }

      setSubmitError(message);
      vibrate();
    } finally {
      setLoading(false);
    }
  }

  const s = styles(colors);

  return (
    <KeyboardAvoidingView
      style={s.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={
          mode === "choice" ? s.choiceScroll : s.formScroll
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >

        {/* MAIN WELCOME SCREEN */}

        {mode === "choice" && (
          <View style={s.choiceContent}>

            <View style={s.brand}>
              <Text style={s.brandName}>V</Text>

              <Text style={s.tagline}>
                Protection when you need it most.
              </Text>
            </View>

            <View style={s.bottomActions}>
              <TouchableOpacity
                onPress={startRegistration}
                activeOpacity={0.85}
                disabled={loading}
              >
                <LinearGradient
                  colors={[palette.brand, palette.brandDark]}
                  style={s.primary}
                >
                  <Text style={s.primaryText}>
                    Create an account
                  </Text>
                </LinearGradient>
              </TouchableOpacity>

              <View style={s.loginPrompt}>
                <Text style={s.promptText}>
                  Already have an account?
                </Text>

                <Text
                  style={s.loginLink}
                  onPress={() => {
                    clearErrors();
                    setMode("login");
                  }}
                >
                  {" "}Login
                </Text>
              </View>
            </View>

          </View>
        )}

        {/* ACCOUNT ROLE SELECTION */}

        {mode === "role" && (
          <View style={s.card}>

            <TouchableOpacity onPress={goBack}>
              <Text style={s.back}>‹ Back</Text>
            </TouchableOpacity>

            <Text style={s.stepLabel}>Account registration</Text>

            <Text style={s.heading}>Join Vigil</Text>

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
                        size={24}
                        color={palette.brand}
                      />
                    </View>

                    <View style={s.roleContent}>
                      <Text style={s.roleTitle}>
                        {role.title}
                      </Text>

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
                      color={
                        selected ? palette.brand : colors.muted
                      }
                    />
                  </TouchableOpacity>
                );
              })}
            </View>

            {errors.role && (
              <Text style={s.errorText}>{errors.role}</Text>
            )}

          </View>
        )}

        {/* LOGIN AND REGISTRATION */}

        {(mode === "login" || mode === "register") && (
          <View style={s.card}>

            <TouchableOpacity onPress={goBack}>
              <Text style={s.back}>‹ Back</Text>
            </TouchableOpacity>

            <Text style={s.heading}>
              {mode === "login"
                ? "Welcome back!"
                : "Create your account"}
            </Text>

            {/* Selected account type */}

            {mode === "register" && selectedRole && (
              <TouchableOpacity
                style={s.selectedRole}
                onPress={() => setMode("role")}
                disabled={loading}
              >
                <Ionicons
                  name={
                    ROLES.find((r) => r.id === selectedRole)?.icon ??
                    "person-outline"
                  }
                  size={21}
                  color={palette.brand}
                />

                <View style={{ flex: 1 }}>
                  <Text style={s.selectedRoleLabel}>
                    Account type
                  </Text>

                  <Text style={s.selectedRoleText}>
                    {ROLES.find((r) => r.id === selectedRole)?.title}
                  </Text>
                </View>

                <Text style={s.changeText}>Change</Text>
              </TouchableOpacity>
            )}

            {/* Name */}

            {mode === "register" && (
              <>
                <Text style={s.label}>Full name</Text>

                <TextInput
                  style={[
                    s.input,
                    errors.name && s.inputError,
                  ]}
                  placeholder="Enter your full name"
                  placeholderTextColor={colors.muted}
                  value={name}
                  onChangeText={(value) =>
                    updateField("name", value)
                  }
                  autoCapitalize="words"
                  autoCorrect={false}
                  editable={!loading}
                  returnKeyType="next"
                />

                {errors.name && (
                  <Text style={s.errorText}>{errors.name}</Text>
                )}
              </>
            )}

            {/* Email */}

            <Text style={s.label}>Email address</Text>

            <TextInput
              style={[
                s.input,
                errors.email && s.inputError,
              ]}
              placeholder="you@example.com"
              placeholderTextColor={colors.muted}
              value={email}
              onChangeText={(value) =>
                updateField("email", value)
              }
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!loading}
              returnKeyType="next"
            />

            {errors.email && (
              <Text style={s.errorText}>{errors.email}</Text>
            )}

            {/* Password */}

            <Text style={s.label}>Password</Text>

            <View
              style={[
                s.passwordContainer,
                errors.password && s.inputError,
              ]}
            >
              <TextInput
                style={s.passwordInput}
                placeholder="Enter your password"
                placeholderTextColor={colors.muted}
                value={password}
                onChangeText={(value) =>
                  updateField("password", value)
                }
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!loading}
                returnKeyType="done"
                onSubmitEditing={handleSubmit}
              />

              <TouchableOpacity
                onPress={() =>
                  setShowPassword((previous) => !previous)
                }
                style={s.eyeButton}
              >
                <Ionicons
                  name={
                    showPassword ? "eye-off-outline" : "eye-outline"
                  }
                  size={21}
                  color={colors.muted}
                />
              </TouchableOpacity>
            </View>

            {errors.password && (
              <Text style={s.errorText}>{errors.password}</Text>
            )}

            {/* Firebase / general error */}

            {submitError !== "" && (
              <View style={s.errorBanner}>
                <Ionicons
                  name="alert-circle-outline"
                  size={18}
                  color="#D65A65"
                />

                <Text style={s.errorBannerText}>
                  {submitError}
                </Text>
              </View>
            )}

            {/* Submit */}

            <TouchableOpacity
              onPress={handleSubmit}
              disabled={loading}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={[palette.brand, palette.brandDark]}
                style={[
                  s.primary,
                  loading && s.disabledButton,
                ]}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={s.primaryText}>
                    {mode === "login"
                      ? "Login"
                      : "Create account"}
                  </Text>
                )}
              </LinearGradient>
            </TouchableOpacity>

            {/* Login / signup switch */}

            <View style={s.switchRow}>
              <Text style={s.note}>
                {mode === "login"
                  ? "New to Vigil?"
                  : "Already have an account?"}
              </Text>

              <Text
                onPress={() => {
                  if (loading) return;

                  clearErrors();

                  if (mode === "login") {
                    startRegistration();
                  } else {
                    setMode("login");
                    setPassword("");
                    setShowPassword(false);
                  }
                }}
                style={s.loginLink}
              >
                {mode === "login" ? " Create an account" : " Login"}
              </Text>
            </View>

          </View>
        )}

        {/* CUSTOM REGISTRATION SUCCESS SCREEN */}

        {mode === "welcome" && (
          <View style={s.card}>

            <View style={s.successIcon}>
              <Ionicons
                name="checkmark"
                size={38}
                color="#FFFFFF"
              />
            </View>

            <Text style={s.welcomeTitle}>
              Welcome to VIGIL
            </Text>

            <Text style={s.welcomeDescription}>
              Your account has been successfully created.
              We're glad to have you with us.
            </Text>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => {
                clearErrors();
                setMode("login");
                setPassword("");
              }}
            >
              <LinearGradient
                colors={[palette.brand, palette.brandDark]}
                style={s.primary}
              >
                <Text style={s.primaryText}>
                  Continue to login
                </Text>
              </LinearGradient>
            </TouchableOpacity>

          </View>
        )}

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

    // Main welcome screen

    choiceScroll: {
      flexGrow: 1,
    },

    choiceContent: {
      flex: 1,
      paddingHorizontal: 24,
      paddingTop: 20,
      paddingBottom: 28,
    },

    brand: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
    },

    brandName: {
      color: c.text,
      fontFamily: "sidewalk",
      fontSize: 80,
      letterSpacing: 2,
      textAlign: "center",
    },

    tagline: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 12,
      textAlign: "center",
      marginTop: 5,
      letterSpacing: 0.2,
    },

    bottomActions: {
      width: "100%",
      maxWidth: 440,
      alignSelf: "center",
      paddingBottom: 10,
    },

    loginPrompt: {
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      marginTop: 10,
      marginBottom: 25,
      flexWrap: "wrap",
    },

    promptText: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 12,
    },

    loginLink: {
      color: palette.brand,
      fontFamily: fonts.semibold,
      fontSize: 12,
    },

    // Form layout

    formScroll: {
      flexGrow: 1,
      justifyContent: "center",
      paddingHorizontal: 24,
      paddingVertical: 30,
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

    back: {
      color: palette.brand,
      fontFamily: fonts.semibold,
      fontSize: 12,
      marginBottom: 18,
    },

    stepLabel: {
      color: palette.brand,
      fontFamily: fonts.semibold,
      fontSize: 11,
      marginBottom: 8,
    },

    heading: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 25,
      marginBottom: 15,
    },

    description: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 12,
      lineHeight: 21,
      marginTop: -7,
      marginBottom: 17,
    },

    // Buttons

    primary: {
      minHeight: 52,
      borderRadius: 13,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 12,
      paddingHorizontal: 16,
    },

    primaryText: {
      color: "#FFFFFF",
      fontFamily: fonts.semibold,
      fontSize: 12,
      letterSpacing: 0.2,
    },

    disabledButton: {
      opacity: 0.7,
    },

    // Role selection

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
      fontFamily: fonts.medium,
      fontSize: 10,
    },

    selectedRoleText: {
      color: c.text,
      fontFamily: fonts.semibold,
      fontSize: 12,
      marginTop: 3,
    },

    changeText: {
      color: palette.brand,
      fontFamily: fonts.semibold,
      fontSize: 11,
    },

    // Input fields

    label: {
      color: c.text,
      fontFamily: fonts.semibold,
      fontSize: 12,
      marginTop: 13,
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
      fontSize: 14,
      minHeight: 50,
    },

    passwordContainer: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: c.input,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 12,
      minHeight: 50,
    },

    passwordInput: {
      flex: 1,
      color: c.text,
      fontFamily: fonts.regular,
      fontSize: 14,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },

    eyeButton: {
      paddingHorizontal: 14,
      paddingVertical: 10,
    },

    inputError: {
      borderColor: "#D65A65",
    },

    errorText: {
      color: "#D65A65",
      fontFamily: fonts.medium,
      fontSize: 11,
      marginTop: 6,
      marginLeft: 3,
    },

    errorBanner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 9,
      backgroundColor: c.surfaceElevated,
      borderWidth: 1,
      borderColor: "#D65A65",
      borderRadius: 11,
      padding: 12,
      marginTop: 15,
    },

    errorBannerText: {
      flex: 1,
      color: "#D65A65",
      fontFamily: fonts.medium,
      fontSize: 11,
      lineHeight: 17,
    },

    // Form switching

    switchRow: {
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      flexWrap: "wrap",
      marginTop: 17,
    },

    note: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 11,
    },

    // Registration success

    successIcon: {
      width: 68,
      height: 68,
      borderRadius: 24,
      backgroundColor: palette.brand,
      alignItems: "center",
      justifyContent: "center",
      alignSelf: "center",
      marginBottom: 22,
    },

    welcomeTitle: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 25,
      textAlign: "center",
    },

    welcomeDescription: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 12,
      lineHeight: 21,
      textAlign: "center",
      marginTop: 12,
      marginBottom: 12,
    },

  });
>>>>>>> renspace
