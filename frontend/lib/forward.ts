import "server-only";
import { NextResponse, type NextRequest } from "next/server";

const API = process.env.API_INTERNAL_URL ?? "http://localhost:8000";

/**
 * Forward a POST to the API with the visitor's IP (for per-IP rate limits) and pass
 * the response — including Set-Cookie — straight back.
 */
export async function forward(request: NextRequest, path: string) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const res = await fetch(`${API}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Forwarded-For": ip, Cookie: request.headers.get("cookie") ?? "" },
    body: await request.text(),
    cache: "no-store",
  }).catch(() => null);
  if (!res) {
    return NextResponse.json({ error: { code: "unavailable", message: "The service is unavailable right now." } }, { status: 503 });
  }
  const out = new NextResponse(await res.text(), { status: res.status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  for (const c of res.headers.getSetCookie()) out.headers.append("Set-Cookie", c);
  return out;
}
