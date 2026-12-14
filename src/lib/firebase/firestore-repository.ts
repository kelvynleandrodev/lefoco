"use client";

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  writeBatch,
} from "firebase/firestore";
import { migrateAppState } from "@/lib/default-data";
import { getFirebaseDb } from "@/lib/firebase/config";
import type { AppDataState, Book, ReadingSession } from "@/types/book";
import type {
  AiConversation,
  KnowledgeItem,
  KnowledgeLink,
  ReadingPlan,
  ReviewCard,
} from "@/types/domain";

const SUBCOLLECTIONS = [
  "books",
  "media",
  "sessions",
  "knowledge",
  "knowledgeLinks",
  "reviewCards",
  "aiConversations",
  "readingPlans",
] as const;

/**
 * Remove valores `undefined` recursivamente, pois o Firestore rejeita campos undefined.
 */
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === "object") {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        clean[k] = stripUndefined(v);
      }
    }
    return clean as T;
  }
  return value;
}

export async function hasCloudUserData(uid: string): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db) return false;
  const userSnap = await getDoc(doc(db, "users", uid));
  return userSnap.exists();
}

export async function loadUserStateFromCloud(uid: string): Promise<AppDataState | null> {
  const db = getFirebaseDb();
  if (!db) return null;

  const userDocRef = doc(db, "users", uid);
  const [
    userSnap,
    booksSnap,
    mediaSnap,
    sessionsSnap,
    knowledgeSnap,
    linksSnap,
    reviewsSnap,
    aiConvSnap,
    plansSnap,
  ] = await Promise.all([
    getDoc(userDocRef),
    getDocs(collection(db, "users", uid, "books")),
    getDocs(collection(db, "users", uid, "media")),
    getDocs(collection(db, "users", uid, "sessions")),
    getDocs(collection(db, "users", uid, "knowledge")),
    getDocs(collection(db, "users", uid, "knowledgeLinks")),
    getDocs(collection(db, "users", uid, "reviewCards")),
    getDocs(collection(db, "users", uid, "aiConversations")),
    getDocs(collection(db, "users", uid, "readingPlans")),
  ]);

  if (!userSnap.exists() && booksSnap.empty && sessionsSnap.empty) {
    return null;
  }

  const mediaById = new Map<string, string>();
  for (const mDoc of mediaSnap.docs) {
    const data = mDoc.data() as { dataUrl?: string };
    if (data.dataUrl) {
      mediaById.set(mDoc.id, data.dataUrl);
    }
  }

  const books: Book[] = booksSnap.docs
    .map((d) => {
      const b = d.data() as Book;
      const photo = b.mediaId ? mediaById.get(b.mediaId) : b.capturedPhotoUrl;
      return {
        ...b,
        id: d.id,
        capturedPhotoUrl: photo ?? b.capturedPhotoUrl,
      };
    })
    .sort((a, b) => (b.addedAt ?? "").localeCompare(a.addedAt ?? ""));

  const sessions: ReadingSession[] = sessionsSnap.docs
    .map((d) => ({ ...(d.data() as ReadingSession), id: d.id }))
    .sort((a, b) => (b.timestamp ?? "").localeCompare(a.timestamp ?? ""));

  const knowledgeItems: KnowledgeItem[] = knowledgeSnap.docs
    .map((d) => ({ ...(d.data() as KnowledgeItem), id: d.id }))
    .sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""));

  const knowledgeLinks: KnowledgeLink[] = linksSnap.docs.map((d) => ({
    ...(d.data() as KnowledgeLink),
    id: d.id,
  }));

  const reviewCards: ReviewCard[] = reviewsSnap.docs.map((d) => ({
    ...(d.data() as ReviewCard),
    id: d.id,
  }));

  const aiConversations: AiConversation[] = aiConvSnap.docs
    .map((d) => ({ ...(d.data() as AiConversation), id: d.id }))
    .sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""));

  const readingPlans: ReadingPlan[] = plansSnap.docs.map((d) => ({
    ...(d.data() as ReadingPlan),
    id: d.id,
  }));

  const rawUser = userSnap.exists() ? (userSnap.data() as AppDataState["user"]) : undefined;

  return migrateAppState({
    user: rawUser,
    books,
    sessions,
    knowledgeItems,
    knowledgeLinks,
    reviewCards,
    aiConversations,
    readingPlans,
  });
}

async function syncSubcollection<T extends { id: string }>(
  uid: string,
  subName: string,
  items: T[]
) {
  const db = getFirebaseDb();
  if (!db) return;

  const colRef = collection(db, "users", uid, subName);
  const existingSnap = await getDocs(colRef);
  const incomingIds = new Set(items.map((item) => item.id));

  const batch = writeBatch(db);
  let ops = 0;

  for (const item of items) {
    batch.set(doc(db, "users", uid, subName, item.id), stripUndefined(item));
    ops += 1;
    if (ops >= 400) break;
  }

  for (const existing of existingSnap.docs) {
    if (!incomingIds.has(existing.id) && ops < 450) {
      batch.delete(existing.ref);
      ops += 1;
    }
  }

  if (ops > 0) {
    await batch.commit();
  }
}

export async function saveUserStateToCloud(uid: string, state: AppDataState): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;

  const clean = migrateAppState(state);

  // Salva documento principal do perfil/gamificação do usuário
  await setDoc(
    doc(db, "users", uid),
    stripUndefined({
      ...clean.user,
      updatedAt: new Date().toISOString(),
    }),
    { merge: true }
  );

  // Separa fotos base64 das capas em `users/{uid}/media/{mediaId}` para manter `books` leve no Spark Free
  const mediaItems: Array<{ id: string; dataUrl: string; updatedAt: string }> = [];
  const lightBooks: Book[] = clean.books.map((book) => {
    if (book.capturedPhotoUrl && book.capturedPhotoUrl.startsWith("data:")) {
      const mediaId = book.mediaId || `cover-${book.id}`;
      mediaItems.push({
        id: mediaId,
        dataUrl: book.capturedPhotoUrl,
        updatedAt: new Date().toISOString(),
      });
      const copy: Book = { ...book, mediaId };
      delete copy.capturedPhotoUrl;
      return copy;
    }
    return book;
  });

  await Promise.all([
    syncSubcollection(uid, "books", lightBooks),
    syncSubcollection(uid, "media", mediaItems),
    syncSubcollection(uid, "sessions", clean.sessions.slice(0, 200)),
    syncSubcollection(uid, "knowledge", clean.knowledgeItems ?? []),
    syncSubcollection(uid, "knowledgeLinks", clean.knowledgeLinks ?? []),
    syncSubcollection(uid, "reviewCards", clean.reviewCards ?? []),
    syncSubcollection(uid, "aiConversations", (clean.aiConversations ?? []).slice(0, 60)),
    syncSubcollection(uid, "readingPlans", clean.readingPlans ?? []),
  ]);
}

export async function deleteAllUserCloudData(uid: string): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;

  for (const sub of SUBCOLLECTIONS) {
    const snap = await getDocs(collection(db, "users", uid, sub));
    if (snap.empty) continue;
    const batch = writeBatch(db);
    for (const d of snap.docs) {
      batch.delete(d.ref);
    }
    await batch.commit();
  }

  await deleteDoc(doc(db, "users", uid));
}
