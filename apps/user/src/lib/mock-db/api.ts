"use client";

import type {
  CreateListingDraft,
  District,
  DistrictStat,
  Listing,
  ListingSearchParams,
  ListingsPage,
  SavedSearch,
  User,
} from "@core/shared-types";
import { DEMO_EMAIL, DEMO_PASSWORD } from "../constants";
import { districtPhoto, SEED_LISTINGS, toCard } from "../mock-data";
import { delay } from "./delay";
import { filterListings, paginate } from "./filters";
import {
  getAllListings,
  useMockStore,
  type SessionUser,
} from "./store";

function requireSession(): SessionUser {
  const session = useMockStore.getState().session;
  if (!session) throw new Error("UNAUTHORIZED");
  return session;
}

/** API: GET /listings */
export async function getListings(
  params: ListingSearchParams = {}
): Promise<ListingsPage> {
  await delay();
  const filtered = filterListings(getAllListings(), params);
  return paginate(filtered, params.cursor, params.limit ?? 12);
}

/** API: GET /listings/count */
export async function countListings(
  params: ListingSearchParams = {}
): Promise<number> {
  await delay(80);
  return filterListings(getAllListings(), params).length;
}

/** API: GET /listings/:id */
export async function getListingById(id: string): Promise<Listing | null> {
  await delay();
  return getAllListings().find((item) => item.id === id) ?? null;
}

/** API: GET /listings/:id/similar */
export async function getSimilar(
  id: string,
  limit = 4
): Promise<ReturnType<typeof toCard>[]> {
  await delay();
  const current = getAllListings().find((item) => item.id === id);
  if (!current) return [];
  return filterListings(getAllListings(), {
    city: current.city,
    district: current.district,
    sort: "newest",
  })
    .filter((item) => item.id !== id)
    .slice(0, limit)
    .map(toCard);
}

/** API: GET /districts/stats */
export async function getDistrictCounts(): Promise<DistrictStat[]> {
  await delay();
  const active = getAllListings().filter((l) => l.status === "ACTIVE");
  const districts: District[] = [
    "esil",
    "almaty",
    "saryarka",
    "baikonur",
    "nura",
    "koshi",
  ];
  return districts.map((district, index) => ({
    city: "astana" as const,
    district,
    listingCount: active.filter((l) => l.city === "astana" && l.district === district)
      .length,
    photo: districtPhoto(district, index),
  }));
}

/** API: GET /search/suggestions */
export async function getSearchSuggestions(q: string) {
  await delay(60);
  const query = q.trim().toLowerCase();
  if (!query) return { districts: [], complexes: [] as string[] };
  const districts = (
    [
      "esil",
      "almaty",
      "saryarka",
      "baikonur",
      "nura",
      "koshi",
    ] as District[]
  ).filter((d) => d.includes(query));
  const complexes = Array.from(
    new Set(
      SEED_LISTINGS.map((l) => l.complex).filter((c) =>
        c.toLowerCase().includes(query)
      )
    )
  ).slice(0, 6);
  return { districts, complexes };
}

/** API: POST /favorites/:id */
export async function toggleFavorite(listingId: string): Promise<boolean> {
  await delay();
  const session = requireSession();
  const { favorites, setFavorites } = useMockStore.getState();
  const exists = favorites.includes(listingId);
  const next = exists
    ? favorites.filter((id) => id !== listingId)
    : [...favorites, listingId];
  setFavorites(next);
  void session;
  return !exists;
}

/** API: GET /favorites */
export async function getFavoriteListings() {
  await delay();
  const { favorites } = useMockStore.getState();
  return getAllListings()
    .filter((l) => favorites.includes(l.id) && l.status === "ACTIVE")
    .map(toCard);
}

/** API: POST /listings/:id/view */
export async function addRecentlyViewed(listingId: string) {
  await delay(40);
  const { recentlyViewed, setRecentlyViewed } = useMockStore.getState();
  const next = [
    listingId,
    ...recentlyViewed.filter((id) => id !== listingId),
  ].slice(0, 12);
  setRecentlyViewed(next);
}

/** API: GET /me/recently-viewed */
export async function getRecentlyViewed() {
  await delay();
  const { recentlyViewed } = useMockStore.getState();
  return recentlyViewed
    .map((id) => getAllListings().find((l) => l.id === id))
    .filter(Boolean)
    .map((l) => toCard(l!));
}

/** API: POST /listings */
export async function createListing(draft: CreateListingDraft): Promise<Listing> {
  await delay(180);
  const session = requireSession();
  const id = `my-${Date.now()}`;
  const listing: Listing = {
    id,
    title: draft.title,
    description: draft.description,
    dealType: draft.dealType ?? "rent",
    price: draft.price,
    deposit: draft.deposit,
    city: draft.city,
    district: draft.district,
    complex: draft.complex,
    address: draft.address,
    lat: 51.13,
    lng: 71.43,
    rooms: draft.rooms,
    area: draft.area,
    kitchenArea: draft.kitchenArea,
    floor: draft.floor,
    floorsTotal: draft.floorsTotal,
    buildingType: draft.buildingType,
    yearBuilt: draft.yearBuilt,
    ceilingHeight: draft.ceilingHeight,
    condition: draft.condition,
    furnished: draft.furnished,
    appliances: draft.appliances,
    amenities: draft.amenities,
    petsAllowed: draft.petsAllowed,
    childrenAllowed: draft.childrenAllowed,
    utilitiesIncluded: draft.utilitiesIncluded,
    minTermMonths: draft.minTermMonths,
    availableFrom: draft.availableFrom,
    nearMetro: draft.amenities.includes("near_metro"),
    photos: draft.photos.slice(0, 6),
    status: "PENDING_PAYMENT",
    source: "web",
    verified: false,
    isNew: true,
    views: 0,
    favoritesCount: 0,
    contactPhone: draft.contactPhone,
    telegramUsername: draft.telegramUsername,
    authorId: session.id,
    owner: {
      id: session.id,
      name: session.name,
      type: "owner",
      verified: false,
      memberSince: session.createdAt.slice(0, 10),
      responseTime: "обычно за 1 час",
      listingsCount: 1,
      phone: draft.contactPhone,
      telegram: draft.telegramUsername,
    },
    publishedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };
  useMockStore.getState().upsertUserListing(listing);
  return listing;
}

/** API: PATCH /listings/:id/status */
export async function updateListingStatus(
  id: string,
  status: Listing["status"]
): Promise<Listing> {
  await delay();
  const session = requireSession();
  const listing = getAllListings().find((l) => l.id === id);
  if (!listing || listing.authorId !== session.id) throw new Error("FORBIDDEN");
  const next = { ...listing, status };
  useMockStore.getState().upsertUserListing(next);
  return next;
}

/** API: DELETE /listings/:id */
export async function deleteListing(id: string): Promise<void> {
  await delay();
  const session = requireSession();
  const listing = getAllListings().find((l) => l.id === id);
  if (!listing || listing.authorId !== session.id) throw new Error("FORBIDDEN");
  useMockStore.getState().removeUserListing(id);
}

/** API: GET /me/listings */
export async function getMyListings(): Promise<Listing[]> {
  await delay();
  const session = requireSession();
  return getAllListings().filter((l) => l.authorId === session.id);
}

/** API: POST /saved-searches */
export async function saveSearch(
  name: string,
  params: ListingSearchParams,
  notifyTelegram: boolean
): Promise<SavedSearch> {
  await delay();
  requireSession();
  const item: SavedSearch = {
    id: `ss-${Date.now()}`,
    name,
    params,
    notifyTelegram,
    createdAt: new Date().toISOString(),
  };
  const { savedSearches, setSavedSearches } = useMockStore.getState();
  setSavedSearches([item, ...savedSearches]);
  return item;
}

/** API: DELETE /saved-searches/:id */
export async function deleteSearch(id: string): Promise<void> {
  await delay();
  requireSession();
  const { savedSearches, setSavedSearches } = useMockStore.getState();
  setSavedSearches(savedSearches.filter((s) => s.id !== id));
}

/** API: PATCH /saved-searches/:id */
export async function toggleSearch(
  id: string,
  patch: Partial<Pick<SavedSearch, "name" | "notifyTelegram">>
): Promise<SavedSearch> {
  await delay();
  requireSession();
  const { savedSearches, setSavedSearches } = useMockStore.getState();
  const next = savedSearches.map((s) =>
    s.id === id ? { ...s, ...patch } : s
  );
  setSavedSearches(next);
  const item = next.find((s) => s.id === id);
  if (!item) throw new Error("NOT_FOUND");
  return item;
}

/** API: GET /saved-searches */
export async function getSavedSearches(): Promise<SavedSearch[]> {
  await delay();
  requireSession();
  return useMockStore.getState().savedSearches;
}

/** API: POST /messages */
export async function sendMessage(
  listingId: string,
  body: string
): Promise<void> {
  await delay();
  const session = requireSession();
  const listing = getAllListings().find((l) => l.id === listingId);
  if (!listing) throw new Error("NOT_FOUND");
  const message = {
    id: `msg-${Date.now()}`,
    listingId,
    listingTitle: listing.title,
    body,
    createdAt: new Date().toISOString(),
    toOwnerId: listing.authorId,
  };
  const { messages, setMessages } = useMockStore.getState();
  setMessages([message, ...messages]);
  void session;
}

/** API: GET /messages */
export async function getMessages() {
  await delay();
  requireSession();
  return useMockStore.getState().messages;
}

/** API: POST /listings/:id/report */
export async function reportListing(
  listingId: string,
  reason: string,
  details?: string
): Promise<void> {
  await delay();
  requireSession();
  const { reports, setReports } = useMockStore.getState();
  setReports([
    {
      id: `rep-${Date.now()}`,
      listingId,
      reason,
      details,
      createdAt: new Date().toISOString(),
    },
    ...reports,
  ]);
}

/** API: POST /listings/:id/reveal-phone */
export async function revealPhone(listingId: string): Promise<string> {
  await delay();
  requireSession();
  const listing = getAllListings().find((l) => l.id === listingId);
  if (!listing) throw new Error("NOT_FOUND");
  const { phoneReveals, setPhoneReveals } = useMockStore.getState();
  if (!phoneReveals.includes(listingId)) {
    setPhoneReveals([...phoneReveals, listingId]);
  }
  return listing.contactPhone;
}

/** API: GET /auth/session */
export async function getSession(): Promise<User | null> {
  await delay(40);
  const session = useMockStore.getState().session;
  if (!session) return null;
  const { password: _password, ...user } = session;
  return user;
}

/** API: POST /auth/login */
export async function signInWithEmail(
  email: string,
  password: string
): Promise<User> {
  await delay();
  const user = useMockStore
    .getState()
    .users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
  if (!user || user.password !== password) {
    throw new Error("INVALID_CREDENTIALS");
  }
  useMockStore.getState().setSession(user);
  const { password: _p, ...safe } = user;
  return safe;
}

/** API: POST /auth/register */
export async function register(
  email: string,
  password: string,
  name: string
): Promise<User> {
  await delay();
  const exists = useMockStore
    .getState()
    .users.some((u) => u.email?.toLowerCase() === email.toLowerCase());
  if (exists) throw new Error("EMAIL_EXISTS");
  const user: SessionUser = {
    id: `usr-${Date.now()}`,
    email,
    name,
    password,
    role: "user",
    createdAt: new Date().toISOString(),
    provider: "email",
  };
  useMockStore.getState().upsertUser(user);
  useMockStore.getState().setSession(user);
  const { password: _p, ...safe } = user;
  return safe;
}

/** API: POST /auth/google */
export async function signInWithGoogle(): Promise<User> {
  await delay();
  const user: SessionUser = {
    id: "usr-google",
    email: "google.user@gmail.com",
    name: "Google User",
    role: "user",
    createdAt: new Date().toISOString(),
    provider: "google",
  };
  useMockStore.getState().upsertUser(user);
  useMockStore.getState().setSession(user);
  return user;
}

/** API: POST /auth/telegram */
export async function signInWithTelegram(): Promise<User> {
  await delay();
  const user: SessionUser = {
    id: "usr-telegram",
    name: "Telegram User",
    role: "user",
    telegramUsername: "jayla_user",
    createdAt: new Date().toISOString(),
    provider: "telegram",
  };
  useMockStore.getState().upsertUser(user);
  useMockStore.getState().setSession(user);
  return user;
}

/** API: POST /auth/logout */
export async function signOut(): Promise<void> {
  await delay(40);
  useMockStore.getState().setSession(null);
}

/** API: PATCH /me */
export async function updateProfile(
  patch: Partial<Pick<User, "name" | "email" | "phone" | "telegramUsername">>
): Promise<User> {
  await delay();
  const session = requireSession();
  const next = { ...session, ...patch };
  useMockStore.getState().upsertUser(next);
  useMockStore.getState().setSession(next);
  const { password: _p, ...safe } = next;
  return safe;
}

/** API: POST /me/password */
export async function changePassword(
  current: string,
  nextPassword: string
): Promise<void> {
  await delay();
  const session = requireSession();
  if (session.provider === "email" && session.password !== current) {
    throw new Error("INVALID_CREDENTIALS");
  }
  const next = { ...session, password: nextPassword };
  useMockStore.getState().upsertUser(next);
  useMockStore.getState().setSession(next);
}

/** API: DELETE /me */
export async function deleteAccount(): Promise<void> {
  await delay();
  const session = requireSession();
  const { users, upsertUser, setSession, userListings } =
    useMockStore.getState();
  void upsertUser;
  useMockStore.setState({
    users: users.filter((u) => u.id !== session.id),
    userListings: userListings.filter((l) => l.authorId !== session.id),
    session: null,
    favorites: [],
  });
  void setSession;
}

export function getDemoCredentials() {
  return { email: DEMO_EMAIL, password: DEMO_PASSWORD };
}
