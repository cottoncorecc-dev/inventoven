import { cookies, headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { SignJWT, jwtVerify } from "jose";
import type { SessionPayload } from "@/types";

export const SESSION_COOKIE_NAME = "inventoven_session";
const STANDARD_EXPIRY = "1d";
const REMEMBER_ME_EXPIRY = "30d";

async function getSigningSecret(): Promise<Uint8Array> {
  const envSecret = process.env.AUTH_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return new TextEncoder().encode(envSecret);
  }
  const fallbackSeed = `inventoven:${envSecret || ""}:${process.env.MONGODB_URI || "dev-local"}:session-v1`;
  const digest = await globalThis.crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(fallbackSeed)
  );
  return new Uint8Array(digest);
}

export async function signSessionToken(
  payload: Omit<SessionPayload, "iat" | "exp">,
  rememberMe = false
): Promise<string> {
  const secret = await getSigningSecret();
  return new SignJWT({ ...payload, rememberMe })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(rememberMe ? REMEMBER_ME_EXPIRY : STANDARD_EXPIRY)
    .sign(secret);
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const secret = await getSigningSecret();
    const { payload } = await jwtVerify(token, secret);
    if (
      typeof payload.userId !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.systemRole !== "string"
    ) {
      return null;
    }
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

function isHttpsContext(req?: NextRequest): boolean {
  if (req) {
    const proto = req.headers.get("x-forwarded-proto");
    if (proto) {
      return proto.split(",")[0].trim().toLowerCase() === "https";
    }
    if (req.nextUrl.protocol === "https:") return true;
    const host = req.headers.get("host") || req.nextUrl.host || "";
    if (host.startsWith("localhost") || host.startsWith("127.0.0.1")) {
      return false;
    }
  }
  const appUrl = process.env.APP_URL?.trim();
  if (appUrl && appUrl.startsWith("https://")) return true;
  return process.env.NODE_ENV === "production";
}

export function buildSessionCookieHeader(
  token: string,
  rememberMe: boolean,
  https: boolean
): string {
  const maxAge = rememberMe ? 60 * 60 * 24 * 30 : 60 * 60 * 24;
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    `Max-Age=${maxAge}`,
    "HttpOnly",
  ];
  if (https) {
    parts.push("Secure", "SameSite=None", "Partitioned");
  } else {
    parts.push("SameSite=Lax");
  }
  return parts.join("; ");
}

export function setSessionCookieOnResponse(
  res: NextResponse,
  token: string,
  rememberMe = false,
  req?: NextRequest
): void {
  const https = isHttpsContext(req);
  res.headers.append("Set-Cookie", buildSessionCookieHeader(token, rememberMe, https));
}

export function clearSessionCookieOnResponse(
  res: NextResponse,
  req?: NextRequest
): void {
  const https = isHttpsContext(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "Max-Age=0",
    "HttpOnly",
  ];
  if (https) {
    parts.push("Secure", "SameSite=None", "Partitioned");
  } else {
    parts.push("SameSite=Lax");
  }
  res.headers.append("Set-Cookie", parts.join("; "));
}

export async function getSessionFromRequest(
  req: NextRequest
): Promise<SessionPayload | null> {
  const authHeader = req.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) return verifySessionToken(token);
  }
  const rawCookie = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!rawCookie) return null;
  return verifySessionToken(decodeURIComponent(rawCookie));
}

export async function getServerSession(): Promise<SessionPayload | null> {
  const headerList = await headers();
  const authHeader = headerList.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) return verifySessionToken(token);
  }

  const cookieStore = await cookies();
  const rawCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawCookie) return null;
  return verifySessionToken(decodeURIComponent(rawCookie));
}

export function verifyMutationOrigin(req: NextRequest): boolean {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return true;
  }

  const forwardedHost = req.headers.get("x-forwarded-host");
  const host = forwardedHost || req.headers.get("host") || req.nextUrl.host;
  const appUrl = process.env.APP_URL?.trim();
  let appHost: string | null = null;
  if (appUrl && appUrl !== "MY_APP_URL") {
    try {
      appHost = new URL(appUrl).host;
    } catch {
      appHost = null;
    }
  }

  const origin = req.headers.get("origin");
  if (origin) {
    try {
      const originHost = new URL(origin).host;
      if (host && originHost === host) return true;
      if (appHost && originHost === appHost) return true;
      return false;
    } catch {
      return false;
    }
  }

  const referer = req.headers.get("referer");
  if (referer) {
    try {
      const refHost = new URL(referer).host;
      if (host && refHost === host) return true;
      if (appHost && refHost === appHost) return true;
      return false;
    } catch {
      return false;
    }
  }

  const secFetchSite = req.headers.get("sec-fetch-site");
  if (secFetchSite && secFetchSite === "cross-site") {
    return false;
  }

  return true;
}
