import type { NextRequest } from "next/server";
import { forward } from "@/lib/forward";

// Explicit proxy (not the generic rewrite) so the API's per-IP rate limit sees the visitor.
export const POST = (request: NextRequest) => forward(request, "/api/reservations");
