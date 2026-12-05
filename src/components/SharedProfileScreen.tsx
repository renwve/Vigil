import React, { useEffect, useState } from "react";

import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";

import { doc, getDoc, updateDoc } from "firebase/firestore";

import { auth, db } from "../lib/firebase";
import { logoutUser } from "../services/auth";
import { uploadProfilePhoto } from "../services/users";

import PageHeader from "./PageHeader";

import { useTheme } from "../context/ThemeContext";
import { fonts, palette } from "../theme";

type ProfileLink = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  route: string;
};

type SharedProfileScreenProps = {
  roleLabel: string;
  links: ProfileLink[];
};

type ProfileData = {
  name: string;
  email: string;
  phone: string;
  photoData: string;
  photoURL: string;
};

export default function SharedProfileScreen({
  roleLabel,
  links,
}: SharedProfileScreenProps) {
  const { colors, mode, toggleMode } = useTheme();
  const router = useRouter();

  const [profile, setProfile] = useState<ProfileData>({
    name: "",
    email: "",
    phone: "",
    photoData: "",
    photoURL: "",
  });

  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"error" | "success">(
    "success"
  );

  const s = styles(colors);

  // =====================================================
  // LOAD PROFILE
  // =====================================================

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      try {
        const user = auth.currentUser;

        if (!user) {
          throw new Error("You must be signed in to view your profile.");
        }

        const profileRef = doc(db, "users", user.uid);
        const profileSnapshot = await getDoc(profileRef);

        if (!profileSnapshot.exists()) {
          throw new Error("Your profile could not be found.");
        }

        const data = profileSnapshot.data();

        const result: ProfileData = {
          name: data.name || user.displayName || "Vigil Member",
          email: data.email || user.email || "",
          phone: data.phone || "",
          photoData: data.photoData || "",
          photoURL: data.photoURL || "",
        };

        if (active) {
          setProfile(result);
          setName(result.name);
          setPhone(result.phone);
        }
      } catch (error) {
        if (active) {
          setMessage(
            error instanceof Error
              ? error.message
              : "Unable to load your profile."
          );
          setMessageType("error");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadProfile();

    return () => {
      active = false;
    };
  }, []);

  // =====================================================
  // SHOW MESSAGE
  // =====================================================

  function showMessage(text: string, type: "error" | "success" = "error") {
    setMessage(text);
    setMessageType(type);
  }

  // =====================================================
  // CHOOSE PROFILE PHOTO
  // =====================================================

  async function choosePhoto() {
    if (photoUploading) {
      return;
    }

    try {
      setMessage("");

      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        showMessage(
          "Please allow photo-library access to choose a profile picture."
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.2,
        base64: true,
      });

      if (result.canceled) {
        return;
      }

      const asset = result.assets[0];

      if (!asset?.base64) {
        showMessage("We couldn't read that photo. Please choose another.");
        return;
      }

      setPhotoUploading(true);

      const mimeType =
        asset.mimeType ||
        (asset.uri.toLowerCase().endsWith(".png")
          ? "image/png"
          : "image/jpeg");

      const photoData = await uploadProfilePhoto(asset.base64, mimeType);

      setProfile((current) => ({
        ...current,
        photoData,
        photoURL: "",
      }));

      showMessage("Your profile picture has been updated.", "success");
    } catch (error) {
      showMessage(
        error instanceof Error
          ? error.message
          : "Unable to update your profile picture."
      );
    } finally {
      setPhotoUploading(false);
    }
  }

  // =====================================================
  // SAVE PROFILE
  // =====================================================

  async function saveProfile() {
    if (saving) {
      return;
    }

    if (!name.trim()) {
      showMessage("Please enter your full name.");
      return;
    }

    try {
      setSaving(true);
      setMessage("");

      const user = auth.currentUser;

      if (!user) {
        throw new Error("You must be signed in.");
      }

      const profileRef = doc(db, "users", user.uid);

      await updateDoc(profileRef, {
        name: name.trim(),
        phone: phone.trim(),
      });

      setProfile((current) => ({
        ...current,
        name: name.trim(),
        phone: phone.trim(),
      }));

      setEditing(false);

      showMessage("Your profile has been saved.", "success");
    } catch (error) {
      showMessage(
        error instanceof Error
          ? error.message
          : "Unable to save your profile."
      );
    } finally {
      setSaving(false);
    }
  }

  // =====================================================
  // CANCEL EDITING
  // =====================================================

  function cancelEdit() {
    setName(profile.name);
    setPhone(profile.phone);
    setEditing(false);
    setMessage("");
  }

  // =====================================================
  // LOG OUT
  // =====================================================

  async function handleLogout() {
    try {
      setLoggingOut(true);
      setMessage("");

      await logoutUser();

      router.replace("/");
    } catch (error) {
      setLoggingOut(false);
      setConfirmLogout(false);

      showMessage(
        error instanceof Error
          ? error.message
          : "Logout failed. Please try again."
      );
    }
  }

  // =====================================================
  // LOADING SCREEN
  // =====================================================

  if (loading) {
    return (
      <View style={s.loading}>
        <ActivityIndicator size="large" color={palette.brand} />
      </View>
    );
  }

  // =====================================================
  // DISPLAY DATA
  // =====================================================

  const currentPhoto =
    profile.photoData ||
    profile.photoURL ||
    auth.currentUser?.photoURL ||
    "";

  const displayName =
    profile.name || auth.currentUser?.displayName || "Vigil Member";

  // =====================================================
  // SCREEN
  // =====================================================

  return (
    <View style={s.container}>
      <PageHeader />

      <ScrollView
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* PAGE TITLE */}

        <View style={s.titleRow}>
          <View>
            <Text style={s.title}>My Profile</Text>
          </View>

          <TouchableOpacity
            onPress={() => {
              if (editing) {
                cancelEdit();
              } else {
                setEditing(true);
                setMessage("");
              }
            }}
            style={s.editButton}
            activeOpacity={0.75}
          >
            <Ionicons
              name={editing ? "close-outline" : "create-outline"}
              size={17}
              color={palette.brand}
            />

            <Text style={s.editText}>{editing ? "CANCEL" : "EDIT"}</Text>
          </TouchableOpacity>
        </View>

        {/* STATUS MESSAGE */}

        {message ? (
          <View
            style={[
              s.message,
              messageType === "error" ? s.errorMessage : s.successMessage,
            ]}
          >
            <Ionicons
              name={
                messageType === "error"
                  ? "alert-circle"
                  : "checkmark-circle"
              }
              size={18}
              color={
                messageType === "error" ? palette.danger : palette.success
              }
            />

            <Text
              style={[
                s.messageText,
                {
                  color:
                    messageType === "error"
                      ? palette.danger
                      : palette.success,
                },
              ]}
            >
              {message}
            </Text>
          </View>
        ) : null}

        {/* PROFILE CARD */}

        <View style={s.profileCard}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={choosePhoto}
            disabled={photoUploading}
            style={s.avatarWrap}
          >
            {currentPhoto ? (
              <Image source={{ uri: currentPhoto }} style={s.avatar} />
            ) : (
              <View style={[s.avatar, s.avatarFallback]}>
                <Text style={s.avatarText}>
                  {displayName.charAt(0).toUpperCase()}
                </Text>
              </View>
            )}

            <View style={s.camera}>
              {photoUploading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name="camera" size={14} color="#FFFFFF" />
              )}
            </View>
          </TouchableOpacity>

          <View style={{ flex: 1 }}>
            <Text style={s.name}>{displayName}</Text>

            <Text style={s.email}>
              {profile.email || "No email available"}
            </Text>

            <Text style={s.member}>{roleLabel}</Text>

            <Text style={s.photoHint}>Tap your photo to change it</Text>
          </View>
        </View>

        {/* EDIT PROFILE */}

        {editing ? (
          <>
            <Text style={s.section}>EDIT PROFILE</Text>

            <View style={s.group}>
              <View style={s.field}>
                <Text style={s.fieldLabel}>FULL NAME</Text>

                <TextInput
                  style={s.input}
                  value={name}
                  onChangeText={setName}
                  placeholder="Your full name"
                  placeholderTextColor={colors.muted}
                  autoCapitalize="words"
                />
              </View>

              <View style={s.field}>
                <Text style={s.fieldLabel}>PHONE NUMBER</Text>

                <TextInput
                  style={s.input}
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="Your phone number"
                  placeholderTextColor={colors.muted}
                  keyboardType="phone-pad"
                />
              </View>

              <TouchableOpacity
                style={s.saveButton}
                onPress={saveProfile}
                disabled={saving}
                activeOpacity={0.8}
              >
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={s.saveButtonText}>SAVE CHANGES</Text>
                )}
              </TouchableOpacity>
            </View>
          </>
        ) : (
          <>
            {/* PERSONAL INFORMATION */}

            <Text style={s.section}>PERSONAL INFORMATION</Text>

            <View style={s.group}>
              <InfoRow
                icon="mail-outline"
                title="Email address"
                value={profile.email || "Not provided"}
                colors={colors}
              />

              <Divider colors={colors} />

              <InfoRow
                icon="call-outline"
                title="Phone number"
                value={profile.phone || "Not provided"}
                colors={colors}
              />
            </View>
          </>
        )}

        {/* ROLE-SPECIFIC LINKS */}

        <Text style={s.section}>
          {roleLabel === "VIGIL CLIENT"
            ? "MY ACCOUNT"
            : roleLabel === "VIGIL ADMINISTRATOR"
            ? "ADMINISTRATION"
            : "MY WORK"}
        </Text>

        <View style={s.group}>
          {links.map((link, index) => (
            <React.Fragment key={link.title}>
              <TouchableOpacity
                style={s.infoRow}
                activeOpacity={0.75}
                onPress={() => router.push(link.route as never)}
              >
                <View style={s.preferenceIcon}>
                  <Ionicons
                    name={link.icon}
                    size={18}
                    color={palette.brand}
                  />
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={s.rowTitle}>{link.title}</Text>

                  <Text style={s.rowSub}>{link.subtitle}</Text>
                </View>

                <Ionicons
                  name="chevron-forward"
                  size={17}
                  color={colors.muted}
                />
              </TouchableOpacity>

              {index < links.length - 1 ? <Divider colors={colors} /> : null}
            </React.Fragment>
          ))}
        </View>

        {/* PREFERENCES */}

        <Text style={s.section}>PREFERENCES</Text>

        <View style={s.group}>
          <View style={s.preference}>
            <View style={s.preferenceIcon}>
              <Ionicons
                name={mode === "dark" ? "moon-outline" : "sunny-outline"}
                size={18}
                color={palette.brand}
              />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={s.rowTitle}>Dark mode</Text>

              <Text style={s.rowSub}>
                {mode === "dark"
                  ? "Dark appearance enabled"
                  : "Light appearance enabled"}
              </Text>
            </View>

            <Switch
              value={mode === "dark"}
              onValueChange={toggleMode}
              trackColor={{
                false: colors.border,
                true: palette.brand,
              }}
              thumbColor="#FFFFFF"
            />
          </View>

          <Divider colors={colors} />

          <TouchableOpacity
            style={s.infoRow}
            activeOpacity={0.75}
            onPress={() =>
              Alert.alert(
                "Privacy & Security",
                "Account protection settings will be available in a future update."
              )
            }
          >
            <View style={s.preferenceIcon}>
              <Ionicons
                name="shield-checkmark-outline"
                size={18}
                color={palette.brand}
              />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={s.rowTitle}>Privacy & security</Text>

              <Text style={s.rowSub}>Account protection settings</Text>
            </View>

            <Ionicons
              name="chevron-forward"
              size={17}
              color={colors.muted}
            />
          </TouchableOpacity>
        </View>

        {/* LOGOUT CONFIRMATION */}

        {confirmLogout ? (
          <View style={s.confirmCard}>
            <Text style={s.confirmTitle}>Log out of Vigil?</Text>

            <Text style={s.confirmText}>
              You will need to sign in again to access your account.
            </Text>

            <View style={s.confirmActions}>
              <TouchableOpacity
                style={s.cancelButton}
                onPress={() => setConfirmLogout(false)}
                disabled={loggingOut}
              >
                <Text style={s.cancelButtonText}>CANCEL</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={s.confirmButton}
                onPress={handleLogout}
                disabled={loggingOut}
              >
                {loggingOut ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={s.confirmButtonText}>LOG OUT</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <TouchableOpacity
            style={s.logout}
            onPress={() => setConfirmLogout(true)}
            activeOpacity={0.75}
          >
            <Ionicons
              name="log-out-outline"
              size={18}
              color={palette.danger}
            />

            <Text style={s.logoutText}>Log out</Text>
          </TouchableOpacity>
        )}

        {/* FOOTER */}

        <Text style={s.footer}>VIGIL · YOUR SAFETY, OUR PRIORITY</Text>
      </ScrollView>
    </View>
  );
}

// =====================================================
// REUSABLE ROW
// =====================================================

function InfoRow({
  icon,
  title,
  value,
  colors,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  value: string;
  colors: any;
}) {
  const s = styles(colors);

  return (
    <View style={s.infoRow}>
      <View style={s.preferenceIcon}>
        <Ionicons name={icon} size={18} color={palette.brand} />
      </View>

      <View style={{ flex: 1 }}>
        <Text style={s.rowTitle}>{title}</Text>

        <Text style={s.rowSub}>{value}</Text>
      </View>
    </View>
  );
}

// =====================================================
// DIVIDER
// =====================================================

function Divider({ colors }: { colors: any }) {
  return (
    <View
      style={{
        height: 1,
        backgroundColor: colors.border,
      }}
    />
  );
}

// =====================================================
// SHARED STYLES
// =====================================================

const styles = (c: any) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.background,
    },

    loading: {
      flex: 1,
      backgroundColor: c.background,
      alignItems: "center",
      justifyContent: "center",
    },

    content: {
      paddingHorizontal: 20,
      paddingBottom: 35,
    },

    titleRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 20,
      marginBottom: 18,
    },

    eyebrow: {
      color: palette.brand,
      fontFamily: fonts.bold,
      fontSize: 9,
      letterSpacing: 1.4,
    },

    title: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 23,
      marginTop: 3,
    },

    editButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 9,
    },

    editText: {
      color: palette.brand,
      fontFamily: fonts.bold,
      fontSize: 10,
    },

    message: {
      flexDirection: "row",
      alignItems: "center",
      gap: 9,
      borderRadius: 12,
      padding: 12,
      marginBottom: 14,
      borderWidth: 1,
    },

    errorMessage: {
      backgroundColor: "rgba(217,74,85,0.09)",
      borderColor: "rgba(217,74,85,0.35)",
    },

    successMessage: {
      backgroundColor: "rgba(21,154,114,0.09)",
      borderColor: "rgba(21,154,114,0.35)",
    },

    messageText: {
      flex: 1,
      fontFamily: fonts.medium,
      fontSize: 11,
      lineHeight: 17,
    },

    profileCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: 15,
      backgroundColor: c.surface,
      borderColor: c.border,
      borderWidth: 1,
      borderRadius: 18,
      padding: 16,
      marginBottom: 23,
    },

    avatarWrap: {
      position: "relative",
    },

    avatar: {
      width: 68,
      height: 68,
      borderRadius: 23,
      backgroundColor: c.surfaceElevated,
    },

    avatarFallback: {
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: palette.brand,
    },

    avatarText: {
      color: "#FFFFFF",
      fontFamily: fonts.bold,
      fontSize: 26,
    },

    camera: {
      position: "absolute",
      right: -3,
      bottom: -3,
      width: 25,
      height: 25,
      borderRadius: 9,
      backgroundColor: palette.brand,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 2,
      borderColor: c.surface,
    },

    name: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 15,
    },

    email: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 10,
      marginTop: 3,
    },

    member: {
      color: palette.brand,
      fontFamily: fonts.bold,
      fontSize: 8,
      letterSpacing: 1,
      marginTop: 7,
    },

    photoHint: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 8,
      marginTop: 4,
    },

    section: {
      color: c.muted,
      fontFamily: fonts.bold,
      fontSize: 9,
      letterSpacing: 1.3,
      marginBottom: 9,
      marginTop: 5,
    },

    group: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 16,
      paddingHorizontal: 13,
      marginBottom: 20,
    },

    infoRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 11,
      paddingVertical: 14,
      minHeight: 62,
    },

    preference: {
      flexDirection: "row",
      alignItems: "center",
      gap: 11,
      paddingVertical: 13,
      minHeight: 62,
    },

    preferenceIcon: {
      width: 35,
      height: 35,
      borderRadius: 11,
      backgroundColor: c.surfaceElevated,
      alignItems: "center",
      justifyContent: "center",
    },

    rowTitle: {
      color: c.text,
      fontFamily: fonts.semibold,
      fontSize: 11,
    },

    rowSub: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 9,
      marginTop: 3,
      lineHeight: 14,
    },

    field: {
      marginTop: 13,
    },

    fieldLabel: {
      color: c.muted,
      fontFamily: fonts.bold,
      fontSize: 8,
      letterSpacing: 0.8,
      marginBottom: 7,
    },

    input: {
      minHeight: 46,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.input,
      color: c.text,
      paddingHorizontal: 12,
      fontFamily: fonts.regular,
      fontSize: 11,
    },

    saveButton: {
      minHeight: 47,
      backgroundColor: palette.brand,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 17,
      marginBottom: 15,
    },

    saveButtonText: {
      color: "#FFFFFF",
      fontFamily: fonts.bold,
      fontSize: 10,
      letterSpacing: 0.8,
    },

    confirmCard: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 15,
      padding: 15,
      marginTop: 4,
    },

    confirmTitle: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 14,
    },

    confirmText: {
      color: c.muted,
      fontFamily: fonts.regular,
      fontSize: 10,
      lineHeight: 16,
      marginTop: 5,
    },

    confirmActions: {
      flexDirection: "row",
      justifyContent: "flex-end",
      gap: 9,
      marginTop: 14,
    },

    cancelButton: {
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 9,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },

    cancelButtonText: {
      color: c.text,
      fontFamily: fonts.bold,
      fontSize: 9,
    },

    confirmButton: {
      backgroundColor: palette.danger,
      borderRadius: 9,
      paddingHorizontal: 15,
      paddingVertical: 10,
      minWidth: 85,
      alignItems: "center",
    },

    confirmButtonText: {
      color: "#FFFFFF",
      fontFamily: fonts.bold,
      fontSize: 9,
    },

    logout: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      padding: 15,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: "rgba(217,74,85,0.3)",
      marginTop: 2,
    },

    logoutText: {
      color: palette.danger,
      fontFamily: fonts.bold,
      fontSize: 11,
    },

    footer: {
      color: c.muted,
      fontFamily: fonts.medium,
      fontSize: 8,
      textAlign: "center",
      letterSpacing: 0.8,
      marginTop: 25,
    },
  });