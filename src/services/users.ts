
import { doc, getDoc, setDoc } from "firebase/firestore";
import { updateProfile } from "firebase/auth";
import { auth, db } from "../lib/firebase";

export type ClientProfile = {
  uid: string;
  name: string;
  email: string;
  publicEmail: string;
  phone: string;
  bio: string;
  photoURL: string;
  photoData: string;
};

export type UpdateClientProfileInput = {
  name: string;
  publicEmail: string;
  phone: string;
  bio: string;
};

function getCurrentUser() {
  const user = auth.currentUser;
  if (!user) throw new Error("You must be signed in.");
  return user;
}

export async function getClientProfile(): Promise<ClientProfile> {
  const user = getCurrentUser();

  const [privateSnapshot, publicSnapshot] = await Promise.all([
    getDoc(doc(db, "users", user.uid)),
    getDoc(doc(db, "publicProfiles", user.uid)),
  ]);

  const privateData = privateSnapshot.exists()
    ? privateSnapshot.data()
    : {};
  const publicData = publicSnapshot.exists()
    ? publicSnapshot.data()
    : {};

  return {
    uid: user.uid,
    name: publicData.name || privateData.name || user.displayName || "",
    email: privateData.email || user.email || "",
    publicEmail: publicData.publicEmail || "",
    phone: publicData.phone || "",
    bio: publicData.bio || "",
    photoURL: "",
    photoData: publicData.photoData || "",
  };
}

export async function updateClientProfile(
  values: UpdateClientProfileInput
): Promise<void> {
  const user = getCurrentUser();

  const name = values.name.trim();
  const publicEmail = values.publicEmail.trim().toLowerCase();
  const phone = values.phone.trim();
  const bio = values.bio.trim();

  if (!name) throw new Error("Please enter your full name.");

  if (
    publicEmail &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(publicEmail)
  ) {
    throw new Error("Please enter a valid public contact email.");
  }

  if (bio.length > 300) {
    throw new Error("Your bio must be 300 characters or fewer.");
  }

  await Promise.all([
    setDoc(
      doc(db, "users", user.uid),
      { name, updatedAt: new Date() },
      { merge: true }
    ),
    setDoc(
      doc(db, "publicProfiles", user.uid),
      {
        name,
        publicEmail,
        phone,
        bio,
        updatedAt: new Date(),
      },
      { merge: true }
    ),
    updateProfile(user, { displayName: name }),
  ]);
}

export async function uploadProfilePhoto(
  base64: string,
  mimeType = "image/jpeg"
): Promise<string> {
  const user = getCurrentUser();

  if (!base64) throw new Error("The selected photo could not be read.");

  const approximateBytes = Math.ceil((base64.length * 3) / 4);

  if (approximateBytes > 180 * 1024) {
    throw new Error(
      "This photo is too large. Please choose a smaller image."
    );
  }

  if (!["image/jpeg", "image/png", "image/webp"].includes(mimeType)) {
    throw new Error("Please choose a JPG, PNG, or WebP image.");
  }

  const photoData = `data:${mimeType};base64,${base64}`;

  await setDoc(
    doc(db, "publicProfiles", user.uid),
    {
      photoData,
      photoUpdatedAt: new Date(),
    },
    { merge: true }
  );

  return photoData;
}
