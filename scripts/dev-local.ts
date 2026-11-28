/**
 * `npm run dev:local` — the control plane against a throwaway database.
 *
 * Starts an in-memory MongoDB replica set, seeds sample data (src/lib/dev-seed.ts),
 * prints the logins, then runs `next dev` with that MONGODB_URI. Everything is
 * gone when you stop it (Ctrl+C).
 *
 * .env.local is still read by Next, but the variables below are blanked here
 * first so a local run can never create a real Cloudflare tunnel, send a real
 * e-mail or sign in with the production bootstrap admin (Next does not
 * override a variable that is already set). To keep one, set
 * DEV_LOCAL_KEEP=CLOUDFLARE_API_TOKEN,RESEND_API_KEY,…
 *
 * Optional env: DEV_ADMIN_EMAIL, DEV_ADMIN_PASSWORD, DEV_USER_PASSWORD, PORT.
 *
 * `npm run dev:demo` (DEV_LOCAL_DATA_DIR set): the same, but the database lives in
 * <dir>/db on a fixed port (DEV_LOCAL_MONGO_PORT, default 27027) and survives a
 * restart. It is seeded only while empty; the printed logins, the setup key and the
 * STORE_SECRET_KEY that encrypts the saved data are kept in <dir>/seed.json (mode 600,
 * local only, gitignored). Delete the folder to start fresh.
 */
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { MongoMemoryReplSet } from "mongodb-memory-server";

import { DEV_LOCAL_BLANKED_ENV } from "../src/lib/dev-local-env";

const BLANKED: readonly string[] = DEV_LOCAL_BLANKED_ENV;

type Seed = Awaited<ReturnType<typeof import("../src/lib/dev-seed").seedDevData>>;
/** What a persistent run keeps between starts: the printed seed and the key its secrets are sealed with. */
type Saved = { seed: Seed; storeSecretKey: string };

/** Stopped on a failed start too, so a crash never leaves a mongod holding the fixed port. */
let running: { replSet: MongoMemoryReplSet; keepFiles: boolean } | null = null;

async function main() {
  const keep = new Set((process.env.DEV_LOCAL_KEEP ?? "").split(",").map((key) => key.trim()).filter(Boolean));
  for (const key of BLANKED) if (!keep.has(key)) process.env[key] = "";
  const dataDir = process.env.DEV_LOCAL_DATA_DIR ? path.resolve(process.env.DEV_LOCAL_DATA_DIR) : null;
  const seedFile = dataDir ? path.join(dataDir, "seed.json") : null;
  const saved: Saved | null = seedFile && existsSync(seedFile) ? (JSON.parse(readFileSync(seedFile, "utf8")) as Saved) : null;
  // A saved database is sealed with the key it was made with; a new key would make its secrets unreadable.
  process.env.STORE_SECRET_KEY ||= saved?.storeSecretKey || randomBytes(32).toString("base64url");

  let replSet: MongoMemoryReplSet;
  if (dataDir) {
    const dbPath = path.join(dataDir, "db");
    mkdirSync(dbPath, { recursive: true, mode: 0o700 });
    const port = Number(process.env.DEV_LOCAL_MONGO_PORT || 27027);
    console.log(`[dev:local] starting MongoDB on port ${port} with its data in ${dbPath}…`);
    // A saved replica set names its port; if that port is taken, MongoDB starts elsewhere and refuses its own config.
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: "wiredTiger" },
      instanceOpts: [{ dbPath, port, storageEngine: "wiredTiger" }]
    }).catch((error: unknown) => {
      throw new Error(`could not start the saved database on port ${port} (in use? set DEV_LOCAL_MONGO_PORT): ${String(error)}`);
    });
    running = { replSet, keepFiles: true };
  } else {
    console.log("[dev:local] starting an in-memory MongoDB replica set…");
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
    running = { replSet, keepFiles: false };
  }
  const uri = replSet.getUri("storedesk_dev");
  process.env.MONGODB_URI = uri;

  const { seedDevData } = await import("../src/lib/dev-seed");
  const { connectDb } = await import("../src/lib/db");
  const { InternalAdminModel } = await import("../src/models/ControlPlane");
  const mongoose = (await import("mongoose")).default;
  await connectDb();
  // Not "no collections": connecting builds every model's indexes, which creates the collections.
  // The seed's first write is the staff admin, so no admin means nothing was seeded.
  const empty = (await InternalAdminModel.countDocuments()) === 0;
  let seed: Seed;
  if (empty || !saved) {
    if (!empty) throw new Error(`${dataDir} has a database but no seed.json; delete the folder to start fresh`);
    seed = await seedDevData({
      adminEmail: process.env.DEV_ADMIN_EMAIL,
      adminPassword: process.env.DEV_ADMIN_PASSWORD,
      userPassword: process.env.DEV_USER_PASSWORD
    });
    if (seedFile) {
      writeFileSync(seedFile, JSON.stringify({ seed, storeSecretKey: process.env.STORE_SECRET_KEY } satisfies Saved, null, 2), { mode: 0o600 });
      chmodSync(seedFile, 0o600);
    }
  } else {
    seed = saved.seed;
    console.log(`[dev:local] Using saved local data in ${dataDir} (delete the folder to start fresh)`);
  }
  await mongoose.disconnect();

  // No Cloudflare here, so stub the remote-status source (lib/remote-status.ts,
  // STOREDESK_REMOTE_STATUS_STUB; ignored in production) for some variety:
  // Store 17 offline for the last 30 minutes, every other store online.
  const offlineStore = seed.stores.find((store) => store.name.startsWith("Store 17"));
  const offlineSince = new Date(Date.now() - 30 * 60_000);
  if (!process.env.STOREDESK_REMOTE_STATUS_STUB) {
    process.env.STOREDESK_REMOTE_STATUS_STUB = JSON.stringify({
      "*": { status: "online" },
      ...(offlineStore ? { [offlineStore.storeId]: { status: "offline", since: offlineSince.toISOString() } } : {})
    });
  }

  const port = process.env.PORT || "3000";
  const lines = [
    "",
    "──────────────────────── StoreDesk control plane (local) ────────────────────────",
    `  Admin console   http://localhost:${port}/admin`,
    `  Staff sign-in   ${seed.admin.email}  /  ${seed.admin.password}`,
    `  Customer portal http://portal.localhost:${port}`,
    `  Portal sign-in  ${seed.portal.email}  /  ${seed.portal.password}   owner of ${seed.portal.store} (licence requested: ${seed.portal.licenseRequest})`,
    "",
    ...seed.organizations.flatMap((org) => [
      `  Organization    ${org.name}   org tag: ${org.slug}   licensing: ${org.licensing}`,
      ...seed.stores
        .filter((store) => store.organization === org.name)
        .map((store) => `    Store         ${store.name}   features: ${store.features}   ${store.license}`)
    ]),
    "",
    "  App users (sign in at a store server, not here):",
    ...seed.users.map((user) =>
      user.kind === "managed"
        ? `    ${user.email.padEnd(30)} ${user.role} @ ${user.where}   password: ${user.password}`
        : `    ${user.email.padEnd(30)} ${user.role} @ ${user.where}   invitation code (paste at /enroll):\n      ${user.invitationCode}`
    ),
    ...(seed.setupKey
      ? ["", `  Setup key for ${seed.setupKey.store} (${seed.setupKey.expiresAt ? `expires ${seed.setupKey.expiresAt}` : "reusable"}):`, `    ${seed.setupKey.key}`]
      : []),
    "",
    dataDir ? `  MongoDB         ${uri}  (saved in ${dataDir}; delete the folder to start fresh)` : `  MongoDB         ${uri}  (in memory; gone on exit)`,
    "  Cloudflare and e-mail are off: stores show the tunnel as not configured.",
    `  Remote status is stubbed: ${offlineStore ? `${offlineStore.name} offline since ${offlineSince.toTimeString().slice(0, 5)}, ` : ""}every other store online.`,
    "──────────────────────────────────────────────────────────────────────────────────",
    ""
  ];
  console.log(lines.join("\n"));

  const child = spawn("npx", ["next", "dev", "--turbopack", "-p", port], {
    stdio: "inherit",
    shell: process.platform === "win32",
    env: process.env
  });

  let stopping = false;
  const stop = async (code: number) => {
    if (stopping) return;
    stopping = true;
    if (!child.killed) child.kill();
    // Never clean up a saved database: doCleanup would remove its files.
    await replSet.stop({ doCleanup: !dataDir }).catch(() => undefined);
    process.exit(code);
  };
  child.on("exit", (code) => void stop(code ?? 0));
  process.on("SIGINT", () => void stop(0));
  process.on("SIGTERM", () => void stop(0));
}

main().catch(async (error) => {
  console.error("[dev:local] failed:", error);
  await running?.replSet.stop({ doCleanup: !running.keepFiles }).catch(() => undefined);
  process.exit(1);
});
