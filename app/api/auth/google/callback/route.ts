import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { ensureBaseCatalogSeeded } from "@/lib/db/seed";
import {
  setSessionCookieOnResponse,
  signSessionToken,
} from "@/lib/auth/session";
import { provisionBusinessWorkspaceWithTrial } from "@/lib/subscriptions/trial";
import { Business } from "@/models/Business";
import { BusinessMembership } from "@/models/BusinessMembership";
import { User } from "@/models/User";

function getOAuthStateSecret(): Uint8Array {
  const raw =
    process.env.AUTH_SECRET?.trim() || process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!raw) {
    throw new Error("OAuth signing secret is not configured.");
  }
  return new TextEncoder().encode(raw);
}

function renderPopupResultHtml(payload: {
  ok: boolean;
  message: string;
  redirectTo?: string;
}): NextResponse {
  const serialized = JSON.stringify({
    type: payload.ok ? "INVENTOVEN_OAUTH_SUCCESS" : "INVENTOVEN_OAUTH_ERROR",
    message: payload.message,
    redirectTo: payload.redirectTo ?? "/app/dashboard",
  }).replace(/</g, "\\u003c");

  const fallbackUrl = payload.ok
    ? payload.redirectTo ?? "/app/dashboard"
    : `/login?error=${encodeURIComponent(payload.message)}`;

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>INVENTOVEN Google Authentication</title>
    <style>
      body { font-family: system-ui, sans-serif; background: #f4f6f9; color: #0f172a; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; }
      .card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px 28px; max-width: 420px; text-align: center; }
      h1 { font-size: 18px; margin: 0 0 8px; }
      p { font-size: 14px; color: #475569; margin: 0; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>${payload.ok ? "Authentication Complete" : "Authentication Not Completed"}</h1>
      <p>${payload.message.replace(/[<>&"]/g, "")}</p>
    </div>
    <script>
      (function () {
        var data = ${serialized};
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage(data, window.location.origin);
          window.close();
        } else {
          window.location.href = ${JSON.stringify(fallbackUrl)};
        }
      })();
    </script>
  </body>
</html>`;

  return new NextResponse(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

export async function GET(req: NextRequest) {
  const oauthError = req.nextUrl.searchParams.get("error");
  if (oauthError) {
    const message =
      oauthError === "access_denied"
        ? "Google sign-in was cancelled."
        : "Google authentication returned an error.";
    return renderPopupResultHtml({ ok: false, message });
  }

  const code = req.nextUrl.searchParams.get("code");
  const stateParam = req.nextUrl.searchParams.get("state");
  if (!code || !stateParam) {
    return renderPopupResultHtml({
      ok: false,
      message: "Missing authorization code or state parameter.",
    });
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return renderPopupResultHtml({
      ok: false,
      message: "Google OAuth server credentials are not configured.",
    });
  }

  if (!isDatabaseConfigured()) {
    return renderPopupResultHtml({
      ok: false,
      message: "Database is not configured. Please set MONGODB_URI.",
    });
  }

  try {
    const { payload } = await jwtVerify(stateParam, getOAuthStateSecret());
    const redirectUri = String(payload.redirectUri ?? "");
    const suggestedBusinessName = String(payload.businessName ?? "").trim();

    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenResponse.ok) {
      return renderPopupResultHtml({
        ok: false,
        message: "Failed to exchange Google authorization code.",
      });
    }

    const tokenJson = (await tokenResponse.json()) as {
      access_token?: string;
    };

    if (!tokenJson.access_token) {
      return renderPopupResultHtml({
        ok: false,
        message: "Google did not return an access token.",
      });
    }

    const userInfoRes = await fetch(
      "https://www.googleapis.com/oauth2/v3/userinfo",
      {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      }
    );

    if (!userInfoRes.ok) {
      return renderPopupResultHtml({
        ok: false,
        message: "Unable to retrieve Google profile information.",
      });
    }

    const profile = (await userInfoRes.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
    };

    if (!profile.sub || !profile.email || !profile.email_verified) {
      return renderPopupResultHtml({
        ok: false,
        message: "A verified Google email address is required to continue.",
      });
    }

    await connectDB();
    await ensureBaseCatalogSeeded();

    const normalizedEmail = profile.email.toLowerCase();

    // Prevent duplicate accounts for the same verified email or Google ID
    let user = await User.findOne({
      $or: [{ googleId: profile.sub }, { email: normalizedEmail }],
    });

    if (user && user.systemRole === "saas_admin") {
      return renderPopupResultHtml({
        ok: false,
        message:
          "SaaS Admin accounts cannot authenticate via customer Google login.",
      });
    }

    if (user && !user.isActive) {
      return renderPopupResultHtml({
        ok: false,
        message: "This account has been suspended.",
      });
    }

    if (user) {
      if (!user.googleId) {
        user.googleId = profile.sub;
        user.authProvider =
          user.authProvider === "credentials" ? "both" : "google";
      }
      user.emailVerified = true;
      user.lastLoginAt = new Date();
      await user.save();
    } else {
      user = await User.create({
        fullName: profile.name?.trim() || normalizedEmail.split("@")[0],
        email: normalizedEmail,
        googleId: profile.sub,
        authProvider: "google",
        emailVerified: true,
        systemRole: "customer",
        isActive: true,
        lastLoginAt: new Date(),
      });
    }

    const memberships = await BusinessMembership.find({
      userId: user._id,
      status: "active",
    }).lean();

    let activeBusinessId: string | undefined;
    let businessRole: "owner" | "manager" | "salesman" | undefined;
    let redirectTo = "/app/dashboard";

    if (memberships.length === 0) {
      if (suggestedBusinessName) {
        const { business } = await provisionBusinessWorkspaceWithTrial({
          userId: user._id,
          email: normalizedEmail,
          businessName: suggestedBusinessName,
        });
        activeBusinessId = String(business._id);
        businessRole = "owner";
        redirectTo = "/app/dashboard";
      } else {
        redirectTo = "/complete-registration";
      }
    } else {
      const businesses = await Business.find({
        _id: { $in: memberships.map((m) => m.businessId) },
      }).lean();

      const usableMemberships = memberships.filter((m) => {
        const biz = businesses.find((b) => String(b._id) === String(m.businessId));
        return biz && biz.status !== "suspended";
      });

      if (usableMemberships.length === 0) {
        return renderPopupResultHtml({
          ok: false,
          message:
            "Your business workspace is suspended. Contact Devntom Solutions support.",
        });
      }

      if (usableMemberships.length > 1) {
        redirectTo = "/select-workspace";
      } else {
        activeBusinessId = String(usableMemberships[0].businessId);
        businessRole = usableMemberships[0].role;
        redirectTo = "/app/dashboard";
      }
    }

    const sessionToken = await signSessionToken(
      {
        userId: String(user._id),
        email: user.email,
        fullName: user.fullName,
        systemRole: "customer",
        activeBusinessId,
        businessRole,
      },
      true
    );

    const res = renderPopupResultHtml({
      ok: true,
      message: "Signed in with Google. Redirecting to INVENTOVEN...",
      redirectTo,
    });

    setSessionCookieOnResponse(res, sessionToken, true, req);
    return res;
  } catch (err) {
    console.error("Google callback error:", err);
    return renderPopupResultHtml({
      ok: false,
      message: "An unexpected error occurred during Google authentication.",
    });
  }
}
