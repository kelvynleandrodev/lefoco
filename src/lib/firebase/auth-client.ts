"use client";

import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase/config";

export interface AuthUserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

function toAuthProfile(user: User | null): AuthUserProfile | null {
  if (!user) return null;
  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    photoURL: user.photoURL,
  };
}

export function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: string }).code)
      : "";

  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "E-mail ou senha incorretos.";
    case "auth/email-already-in-use":
      return "Este e-mail já está cadastrado. Tente entrar com sua senha.";
    case "auth/weak-password":
      return "A senha precisa ter pelo menos 6 caracteres.";
    case "auth/invalid-email":
      return "Digite um endereço de e-mail válido.";
    case "auth/popup-closed-by-user":
      return "Login com Google cancelado.";
    case "auth/too-many-requests":
      return "Muitas tentativas seguidas. Aguarde alguns instantes e tente novamente.";
    case "auth/operation-not-allowed":
      return "Este método de login ainda não foi ativado no Console do Firebase.";
    default:
      return "Não foi possível autenticar agora. Verifique sua conexão e as configurações do Firebase.";
  }
}

export function subscribeAuthState(
  callback: (user: AuthUserProfile | null) => void
): () => void {
  const auth = getFirebaseAuth();
  if (!auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, (firebaseUser) => {
    callback(toAuthProfile(firebaseUser));
  });
}

export async function signInWithGoogle(): Promise<AuthUserProfile> {
  const auth = getFirebaseAuth();
  if (!auth) throw new Error("Firebase não configurado.");
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const cred = await signInWithPopup(auth, provider);
  return toAuthProfile(cred.user)!;
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<AuthUserProfile> {
  const auth = getFirebaseAuth();
  if (!auth) throw new Error("Firebase não configurado.");
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return toAuthProfile(cred.user)!;
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName?: string
): Promise<AuthUserProfile> {
  const auth = getFirebaseAuth();
  if (!auth) throw new Error("Firebase não configurado.");
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (displayName?.trim()) {
    await updateProfile(cred.user, { displayName: displayName.trim() });
  }
  return toAuthProfile(cred.user)!;
}

export async function resetUserPassword(email: string): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth) throw new Error("Firebase não configurado.");
  await sendPasswordResetEmail(auth, email.trim());
}

export async function signOutUser(): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth) return;
  await signOut(auth);
}

export async function getAuthIdToken(): Promise<string | null> {
  const auth = getFirebaseAuth();
  if (!auth?.currentUser) return null;
  try {
    return await auth.currentUser.getIdToken();
  } catch {
    return null;
  }
}
