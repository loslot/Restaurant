import type { NextRequest } from "next/server";
import { forward } from "@/lib/forward";

// Per-IP login rate limit + refresh cookie pass-through.
export const POST = (request: NextRequest) => forward(request, "/api/auth/login");
