/**
 * Dry-run by default. Deletes listings + dependent docs + local storage files
 * only when run with --yes. Never touches users, admin accounts, or sessions.
 *
 *   bun run scripts/wipe-legacy-data.ts
 *   bun run scripts/wipe-legacy-data.ts --yes
 */
import { rm } from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import { env } from "../src/config/env";
import { connectDb } from "../src/config/db";

const yes = process.argv.includes("--yes");

async function main() {
  await connectDb(env.MONGODB_URI);
  const db = mongoose.connection.db;
  if (!db) throw new Error("No db");

  const listings = db.collection("botlistings");
  const favorites = db.collection("favorites");
  const media = db.collection("media");
  const mediaReports = db.collection("mediareports");
  const drafts = db.collection("listingdrafts");

  const listingIds = (await listings.find({}, { projection: { _id: 1 } }).toArray()).map((d) => d._id);
  const listingIdStrs = listingIds.map(String);

  const favCount = await favorites.countDocuments({
    listingId: { $in: listingIds },
  });
  const mediaCount = await media.countDocuments({});
  const reportCount = await mediaReports.countDocuments({});
  const draftCount = await drafts.countDocuments({});

  const storageDir = path.resolve(process.cwd(), env.STORAGE_DIR);

  console.log("=== wipe-legacy-data ===");
  console.log(`mode: ${yes ? "DELETE (--yes)" : "DRY RUN"}`);
  console.log(`listings: ${listingIds.length}`);
  console.log(`favorites on those listings: ${favCount}`);
  console.log(`media docs: ${mediaCount}`);
  console.log(`media reports: ${reportCount}`);
  console.log(`listing drafts: ${draftCount}`);
  console.log(`local storage dir: ${storageDir}`);
  console.log(`listing id sample: ${listingIdStrs.slice(0, 5).join(", ") || "(none)"}`);

  if (!yes) {
    console.log("Re-run with --yes to delete.");
    await mongoose.disconnect();
    return;
  }

  if (listingIds.length) {
    await favorites.deleteMany({ listingId: { $in: listingIds } });
  }
  await media.deleteMany({});
  await mediaReports.deleteMany({});
  await drafts.deleteMany({});
  await listings.deleteMany({});

  await rm(storageDir, { recursive: true, force: true });

  console.log("Done. Listings, related favorites/media/reports/drafts, and local storage removed.");
  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error(error);
  try {
    await mongoose.disconnect();
  } catch {
    // ignore
  }
  process.exit(1);
});
