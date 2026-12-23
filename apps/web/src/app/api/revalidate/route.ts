import { revalidateTag } from "next/cache";
import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

const body = z.object({ tags: z.array(z.string().regex(/^[a-z0-9:_-]{1,160}$/i)).min(1).max(200) });

/** Called by the API (outbox worker) after an admin publishes. Authenticated with a shared secret. */
export async function POST(request: NextRequest) {
  const secret = process.env.REVALIDATE_SECRET ?? "";
  const given = request.headers.get("x-revalidate-secret") ?? "";
  const a = Buffer.from(secret);
  const b = Buffer.from(given);
  if (!secret || a.length !== b.length || !timingSafeEqual(a, b)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  for (const tag of parsed.data.tags) revalidateTag(tag, "max");
  return NextResponse.json({ revalidated: parsed.data.tags.length });
}
