import { isBot } from "@/lib/bots";
import { LIMITS, parseEvent } from "@/lib/events";
import { addLiveEvent, readEvents } from "@/lib/store";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };
const reject = (error: string, status: number) =>
  Response.json({ error }, { status, headers: noStore });

export async function GET() {
  return Response.json(await readEvents(), { headers: noStore });
}

export async function POST(request: Request) {
  const userAgent = request.headers.get("user-agent");
  if (isBot(userAgent)) {
    console.log("Ignored bot event from:", userAgent?.slice(0, 300) || "(no user agent)");
    // Success, so bots have no reason to retry.
    return Response.json({ ok: true, ignored: "bot" }, { headers: noStore });
  }

  if (Number(request.headers.get("content-length") ?? 0) > LIMITS.bodyBytes) {
    return reject(`Body must be ${LIMITS.bodyBytes} bytes or fewer.`, 413);
  }
  const raw = await request.text();
  if (new TextEncoder().encode(raw).length > LIMITS.bodyBytes) {
    return reject(`Body must be ${LIMITS.bodyBytes} bytes or fewer.`, 413);
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return reject("Body must be valid JSON.", 400);
  }

  const result = parseEvent(body, Date.now());
  if (!result.ok) return reject(result.error, 400);

  const { storage } = await addLiveEvent(result.event);
  return Response.json({ ok: true, storage }, { status: 201, headers: noStore });
}
