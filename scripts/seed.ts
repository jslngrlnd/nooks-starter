/**
 * npm run seed                  Replace the seeded sessions with 50 fresh ones.
 * npm run seed -- --clear       Remove the seeded sessions.
 * npm run seed -- --clear-live  Remove real events too (start of a new run).
 */
import { generateSeedEvents, SEED_SESSIONS } from "../lib/seed-data";
import { clearLive, hasRedis, replaceSeeded } from "../lib/store";

async function main() {
  const args = new Set(process.argv.slice(2));
  for (const arg of args) {
    if (arg !== "--clear" && arg !== "--clear-live") throw new Error(`Unknown option: ${arg}`);
  }

  if (!hasRedis) {
    console.log("No Redis settings in .env.local, so there's nothing to write.");
    console.log(`Without Redis the app loads its own ${SEED_SESSIONS} seeded sessions on start.`);
    return;
  }

  if (args.has("--clear-live")) {
    await clearLive();
    console.log("Removed all live events.");
  }
  if (args.has("--clear")) {
    await replaceSeeded([]);
    console.log("Removed all seeded events.");
  } else {
    const events = generateSeedEvents(Date.now());
    await replaceSeeded(events);
    console.log(`Seeded ${SEED_SESSIONS} sessions (${events.length} events) into Redis.`);
  }
}

main().catch((error) => {
  console.error("Seeding failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
