import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { SignJWT } from "jose";

function resolveBaseOrigin(req: NextRequest): string {
  const appUrl = process.env.APP_URL?.trim();
  if (appUrl && appUrl !== "MY_APP_URL" && appUrl.startsWith("http")) {
    return appUrl.replace(/\/$/, "");
  }
  const proto = req.headers.get("x-forwarded-proto") || "https";
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  if (host) {
    return `${proto}://${host}`;
  }
  return req.nextUrl.origin;
}

function getOAuthStateSecret(): Uint8Array {
  const raw =
    process.env.AUTH_SECRET?.trim() || process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!raw) {
    throw new Error("OAuth signing secret is not configured.");
  }
  return new TextEncoder().encode(raw);
}

export async function GET(req: NextRequest) {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();

  if (!clientId || !clientSecret) {
    return NextResponse.json(
      {
        error:
          "Google OAuth is not configured yet. Please add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in environment variables.",
      },
      { status: 503 }
    );
  }

  const mode = req.nextUrl.searchParams.get("mode") === "register" ? "register" : "login";
  const businessName = req.nextUrl.searchParams.get("businessName")?.trim().slice(0, 120) || "";
  const origin = resolveBaseOrigin(req);
  const redirectUri = `${origin}/api/auth/google/callback`;

  const nonce = crypto.randomBytes(16).toString("hex");
  const stateToken = await new SignJWT({
    mode,
    businessName,
    nonce,
    redirectUri,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("10m")
    .sign(getOAuthStateSecret());

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    access_type: "online",
    prompt: "select_account",
    state: stateToken,
  });

  const url = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  return NextResponse.json({ url, redirectUri });
}
