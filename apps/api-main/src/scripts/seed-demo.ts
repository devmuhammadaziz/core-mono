import { createHash } from "node:crypto";
import mongoose from "mongoose";
import { env } from "../config/env";
import { connectDb } from "../config/db";
import { seedDefaultAdmin } from "../modules/admin-auth/admin-auth.service";
import { APP_SETTINGS_KEY, AppSettingsModel } from "../models/AppSettings";
import { AdminUserModel } from "../models/AdminUser";
import { AuditLogModel } from "../models/AuditLog";
import { BotJobModel } from "../models/BotJob";
import { BotListingModel } from "../models/BotListing";
import { BroadcastModel } from "../models/Broadcast";
import { ErrorEventModel } from "../models/ErrorEvent";
import { HealthSampleModel } from "../models/HealthSample";
import { IncidentModel } from "../models/Incident";
import { MetricMinuteModel } from "../models/MetricMinute";
import { TelemetryEventModel } from "../models/TelemetryEvent";
import { UserModel } from "../models/User";
import { parseSeedArgs } from "./seed-demo.guard";

let flags: { clearOnly: boolean };
try {
  flags = parseSeedArgs(env.NODE_ENV, process.argv);
} catch (error) {
  const message = error instanceof Error ? error.message : "refused";
  console.error(`[seed-demo] ${message}`);
  process.exit(1);
}

await connectDb(env.MONGODB_URI);

function daysAgo(days: number, hours = 12): Date {
  return new Date(Date.now() - days * 86_400_000 - hours * 3_600_000);
}

function minuteOf(date: Date): Date {
  const copy = new Date(date);
  copy.setUTCSeconds(0, 0);
  return copy;
}

const PEOPLE = [
  ["Aigerim", "Saparova", "aigerim_s", "+77010000001", "ru", false],
  ["Daniyar", "Nurlan", "daniyar_n", "+77010000002", "kk", false],
  ["Madina", "Beket", "madina_b", "+77010000003", "ru", false],
  ["Yerzhan", "Kali", "yerzhan_k", "+77010000004", "kk", false],
  ["Assel", "Toleu", "assel_t", "+77010000005", "ru", true],
  ["Nurlan", "Omar", "nurlan_o", "+77010000006", "ru", false],
  ["Kamila", "Serik", "kamila_s", "+77010000007", "kk", false],
  ["Timur", "Askar", "timur_a", "+77010000008", "ru", false],
] as const;

const LISTINGS = [
  ["rent", "apartment", "astana", "esil", "пр. Мангилик Ел 19", 250000, "PENDING_REVIEW", 2, 54],
  ["rent", "apartment", "almaty", "almaly", "ул. Панфилова 98", 320000, "PENDING_REVIEW", 3, 78],
  ["rent", "room", "shymkent", "abai", "ул. Байтурсынова 12", 90000, "PENDING_REVIEW", 1, 18],
  ["sale", "apartment", "astana", "saryarka", "ул. Бейбитшилик 42", 28500000, "PENDING_REVIEW", 2, 61],
  ["rent", "apartment", "astana", "nura", "ул. Туран 55", 180000, "PUBLISHING", 1, 42],
  ["rent", "house", "almaty", "bostandyk", "мкр. Самал-2, 18", 450000, "PUBLISHING", 4, 140],
  ["rent", "apartment", "astana", "esil", "Expo Residence, блок B", 280000, "ACTIVE", 2, 67],
  ["rent", "apartment", "almaty", "medeu", "пр. Достык 136", 390000, "ACTIVE", 3, 89],
  ["rent", "apartment", "astana", "baikonur", "ул. Абая 10", 210000, "ACTIVE", 2, 51],
  ["sale", "apartment", "karaganda", "kazybek_bi", "пр. Бухар жырау 22", 18500000, "ACTIVE", 3, 72],
  ["rent", "apartment", "astana", "almaty", "ул. Республика 24", 160000, "REJECTED", 1, 36],
  ["rent", "commercial", "shymkent", "al_farabi", "ул. Тауке хана 7", 500000, "WITHDRAWN", 0, 96],
] as const;

async function clearDemo(): Promise<void> {
  const results = await Promise.all([
    UserModel.deleteMany({ isDemo: true }),
    BotListingModel.deleteMany({ isDemo: true }),
    TelemetryEventModel.deleteMany({ isDemo: true }),
    MetricMinuteModel.deleteMany({ isDemo: true }),
    HealthSampleModel.deleteMany({ isDemo: true }),
    AuditLogModel.deleteMany({ isDemo: true }),
    BroadcastModel.deleteMany({ isDemo: true }),
    IncidentModel.deleteMany({ isDemo: true }),
    ErrorEventModel.deleteMany({ isDemo: true }),
    BotJobModel.deleteMany({ isDemo: true }),
  ]);
  const removed = results.reduce((sum, result) => sum + (result.deletedCount ?? 0), 0);
  console.log(`[seed-demo] removed ${removed} isDemo documents`);
}

async function seed(): Promise<void> {
  const adminSeed = await seedDefaultAdmin();
  await AppSettingsModel.updateOne(
    { key: APP_SETTINGS_KEY },
    {
      $setOnInsert: {
        key: APP_SETTINGS_KEY,
        maintenanceMode: false,
        maintenanceMessage: "",
        registrationsOpen: true,
        listingsOpen: true,
        dailyPostLimit: env.DAILY_POST_LIMIT,
        maxPendingPerUser: env.MAX_PENDING_PER_USER,
        bannerEnabled: false,
        bannerLevel: "info",
        bannerMessage: "",
        bannerText: { ru: "", kk: "", en: "" },
        telegramAlertsEnabled: true,
        updatedAt: new Date(),
      },
    },
    { upsert: true },
  );
  const admin = await AdminUserModel.findOne().sort({ createdAt: 1 });
  if (!admin) {
    throw new Error("an admin user is required before demo data can be created");
  }

  await clearDemo();

  const now = Date.now();
  const users = await UserModel.insertMany(
    PEOPLE.map((person, index) => ({
      name: `${person[0]} ${person[1]}`,
      firstName: person[0],
      lastName: person[1],
      username: person[2],
      phone: person[3],
      phoneVerified: index !== 7,
      language: person[4],
      isBlocked: person[5],
      telegramId: 910_000_001 + index,
      source: "telegram" as const,
      role: "user" as const,
      listingsCount: 0,
      isDemo: true,
      registeredAt: index === 7 ? undefined : daysAgo(18 - index),
      lastSeenAt: daysAgo(index % 3, 2),
      createdAt: daysAgo(20 - index),
    })),
  );

  const listings = await BotListingModel.insertMany(
    LISTINGS.map((row, index) => {
      const code = `DEMO-${String(index + 1).padStart(4, "0")}`;
      const status = row[6];
      const author = users[index % users.length];
      if (!author) throw new Error("demo user missing");
      const publishedAt = status === "ACTIVE" || status === "PUBLISHING" ? daysAgo(6 - (index % 4), 8) : undefined;
      return {
        code,
        dealType: row[0],
        propertyType: row[1],
        ownerType: index % 5 === 0 ? "agent" : "owner",
        city: row[2],
        district: row[3],
        address: row[4],
        complex: index % 2 === 0 ? "Expo Residence" : undefined,
        details: { rooms: row[7], area_total: row[8], floor: 4 + (index % 6), floors_total: 12 },
        price: row[5],
        deposit: row[0] === "rent" ? row[5] : undefined,
        description: "Светлая квартира рядом с остановкой. Демо-объявление Jayla.",
        photos: [{ tgFileId: `demo-${code}`, tgFileUniqueId: `demo-u-${code}`, width: 1200, height: 900 }],
        contactPhone: PEOPLE[index % PEOPLE.length]?.[3] ?? "+77010000001",
        whatsapp: index % 2 === 0,
        telegramUsername: PEOPLE[index % PEOPLE.length]?.[2],
        authorId: author._id,
        authorTelegramId: 910_000_001 + (index % users.length),
        source: "telegram" as const,
        status,
        rejectReason: status === "REJECTED" ? "Фото не соответствуют описанию" : undefined,
        channelMessageIds: status === "ACTIVE" ? [80_000 + index] : [],
        moderatedBy: status === "PENDING_REVIEW" ? undefined : admin.username,
        moderatedAt: status === "PENDING_REVIEW" ? undefined : daysAgo(5),
        publishedAt,
        expiresAt: publishedAt ? new Date(publishedAt.getTime() + 30 * 86_400_000) : undefined,
        contentHash: createHash("sha256").update(code).digest("hex"),
        isDemo: true,
        createdAt: daysAgo(12 - (index % 10), 3 + index),
      };
    }),
  );

  const counts = new Map<string, number>();
  for (const listing of listings) {
    const key = String(listing.authorId);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  if (counts.size > 0) {
    await UserModel.bulkWrite(
      [...counts].map(([id, listingsCount]) => ({
        updateOne: { filter: { _id: id }, update: { $set: { listingsCount } } },
      })),
    );
  }

  await TelemetryEventModel.insertMany(
    Array.from({ length: 36 }, (_, index) => ({
      name: ["page_view", "listing_view", "search"][index % 3],
      anonymousId: `demo-anon-${String(index % 8).padStart(2, "0")}`,
      sessionId: `demo-session-${index % 12}`,
      path: ["/", "/listings", "/listings/demo"][index % 3],
      props: { city: index % 2 === 0 ? "astana" : "almaty" },
      at: daysAgo(index % 14, index % 10),
      isDemo: true,
    })),
  );

  const histogram = { b25: 0, b50: 2, b100: 10, b250: 4, b500: 1, b1000: 0, b2500: 0, bInf: 0 };
  await MetricMinuteModel.insertMany(
    Array.from({ length: 14 }, (_, day) =>
      ["/_demo/home", "/_demo/listings"].map((route, routeIndex) => ({
        minute: minuteOf(daysAgo(day, 4 + routeIndex)),
        route,
        method: "GET",
        kind: "website" as const,
        count: 30 + day * 3 + routeIndex * 8,
        c4xx: day % 4,
        c5xx: day % 7 === 0 ? 1 : 0,
        sumMs: (30 + day) * 90,
        maxMs: 420 + day,
        histogram: { ...histogram },
        isDemo: true,
      })),
    ).flat(),
  );

  await HealthSampleModel.insertMany(
    Array.from({ length: 24 }, (_, hour) => ({
      at: new Date(now - hour * 3_600_000),
      service: hour % 8 === 0 ? "telegram_api" : "api",
      status: hour === 5 ? "degraded" : "ok",
      database: "connected" as const,
      latencyMs: 18 + (hour % 12),
      botOk: hour !== 5,
      isDemo: true,
    })),
  );

  const firstListing = listings[0];
  await AuditLogModel.insertMany(
    ["listing.approve", "listing.reject", "user.block", "settings.update", "broadcast.send"].map(
      (action, index) => ({
        actorId: String(admin._id),
        actorName: admin.username,
        action,
        targetType: action.startsWith("listing") ? "listing" : action.startsWith("user") ? "user" : "settings",
        targetId: action.startsWith("listing") && firstListing ? String(firstListing._id) : APP_SETTINGS_KEY,
        at: daysAgo(index + 1, 9),
        isDemo: true,
      }),
    ),
  );

  const createdAt = daysAgo(4);
  await BroadcastModel.insertMany([
    {
      title: "Новые квартиры в Астане",
      bodyHtml: "<p>На этой неделе в Есиле появились <b>проверенные</b> квартиры.</p>",
      audience: "landlords",
      status: "draft",
      createdBy: admin._id,
      targeted: 0,
      sent: 0,
      failed: 0,
      isDemo: true,
      createdAt,
      updatedAt: createdAt,
    },
    {
      title: "Дайджест Jayla",
      bodyHtml: "<p>12 новых объявлений за сутки. Откройте бота, чтобы посмотреть.</p>",
      audience: "telegram",
      status: "sent",
      sentAt: daysAgo(2, 10),
      createdBy: admin._id,
      targeted: 120,
      sent: 118,
      failed: 2,
      isDemo: true,
      createdAt: daysAgo(3),
      updatedAt: daysAgo(2, 10),
    },
    {
      title: "Отменённая рассылка",
      bodyHtml: "<p>Черновик, который отменили до отправки.</p>",
      audience: "all",
      status: "cancelled",
      createdBy: admin._id,
      targeted: 0,
      sent: 0,
      failed: 0,
      isDemo: true,
      createdAt: daysAgo(1, 6),
      updatedAt: daysAgo(1, 4),
    },
  ]);

  await IncidentModel.create({
    title: "Demo: Telegram API latency",
    summary: "Synthetic incident for the console. Safe to delete with --clear.",
    severity: "low",
    status: "resolved",
    source: "demo",
    openedAt: daysAgo(2, 5),
    resolvedAt: daysAgo(2, 3),
    updatedAt: daysAgo(2, 3),
    isDemo: true,
  });

  await ErrorEventModel.insertMany(
    [502, 404, 500].map((status, index) => ({
      at: daysAgo(index, 7),
      message: "Demo error event",
      name: "DemoError",
      code: status === 500 ? "INTERNAL_ERROR" : "DEMO",
      path: "/_demo/listings",
      method: "GET",
      status,
      isDemo: true,
    })),
  );

  if (firstListing) {
    await BotJobModel.create({
      type: "publish_listing",
      status: "succeeded",
      payload: { listingId: String(firstListing._id), code: firstListing.code },
      runAt: daysAgo(1, 2),
      attempts: 1,
      maxAttempts: 5,
      finishedAt: daysAgo(1, 2),
      isDemo: true,
      createdAt: daysAgo(1, 3),
    });
  }

  console.log(
    `[seed-demo] users=${users.length} listings=${listings.length} admin=${adminSeed.created ? "created" : "existing"}`,
  );
}

try {
  if (flags.clearOnly) {
    await clearDemo();
    console.log("[seed-demo] clear finished");
  } else {
    await seed();
  }
} catch (error) {
  const message = error instanceof Error ? error.message : "failed";
  console.error(`[seed-demo] ${message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
