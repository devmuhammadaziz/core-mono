"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  InboxMessage,
  Listing,
  ListingReport,
  SavedSearch,
  User,
} from "@core/shared-types";
import { DEMO_EMAIL, DEMO_PASSWORD } from "../constants";
import { SEED_LISTINGS } from "../mock-data";

export type SessionUser = User & {
  password?: string;
  provider?: "email" | "google" | "telegram";
};

export type PendingAction =
  | { type: "favorite"; listingId: string }
  | { type: "reveal-phone"; listingId: string }
  | { type: "message"; listingId: string }
  | { type: "save-search" }
  | { type: "post" }
  | null;

type MockState = {
  session: SessionUser | null;
  users: SessionUser[];
  userListings: Listing[];
  favorites: string[];
  recentlyViewed: string[];
  savedSearches: SavedSearch[];
  messages: InboxMessage[];
  reports: ListingReport[];
  phoneReveals: string[];
  pendingAction: PendingAction;
  setPendingAction: (action: PendingAction) => void;
  setSession: (user: SessionUser | null) => void;
  upsertUser: (user: SessionUser) => void;
  setFavorites: (ids: string[]) => void;
  setRecentlyViewed: (ids: string[]) => void;
  setSavedSearches: (items: SavedSearch[]) => void;
  setMessages: (items: InboxMessage[]) => void;
  setReports: (items: ListingReport[]) => void;
  setPhoneReveals: (ids: string[]) => void;
  upsertUserListing: (listing: Listing) => void;
  removeUserListing: (id: string) => void;
};

const demoUser: SessionUser = {
  id: "usr-demo",
  email: DEMO_EMAIL,
  name: "Demo User",
  role: "user",
  phone: "+77001112233",
  createdAt: "2024-01-15T10:00:00.000Z",
  password: DEMO_PASSWORD,
  provider: "email",
};

export const useMockStore = create<MockState>()(
  persist(
    (set, get) => ({
      session: null,
      users: [demoUser],
      userListings: [],
      favorites: [],
      recentlyViewed: [],
      savedSearches: [],
      messages: [],
      reports: [],
      phoneReveals: [],
      pendingAction: null,
      setPendingAction: (pendingAction) => set({ pendingAction }),
      setSession: (session) => set({ session }),
      upsertUser: (user) => {
        const users = get().users.filter(
          (u) => u.id !== user.id && u.email !== user.email
        );
        set({ users: [...users, user] });
      },
      setFavorites: (favorites) => set({ favorites }),
      setRecentlyViewed: (recentlyViewed) => set({ recentlyViewed }),
      setSavedSearches: (savedSearches) => set({ savedSearches }),
      setMessages: (messages) => set({ messages }),
      setReports: (reports) => set({ reports }),
      setPhoneReveals: (phoneReveals) => set({ phoneReveals }),
      upsertUserListing: (listing) => {
        const userListings = get().userListings.filter((l) => l.id !== listing.id);
        set({ userListings: [listing, ...userListings] });
      },
      removeUserListing: (id) =>
        set({ userListings: get().userListings.filter((l) => l.id !== id) }),
    }),
    {
      name: "jayla.mock-db.v2",
      skipHydration: true,
    }
  )
);

export function getAllListings(): Listing[] {
  const userListings = useMockStore.getState().userListings;
  return [...userListings, ...SEED_LISTINGS];
}
