import { NextRequest, NextResponse } from "next/server";
import { requireApiCustomer } from "@/lib/auth/guards";
import { verifyMutationOrigin } from "@/lib/auth/session";
import { ensureDefaultBusinessCatalog, hasApiPermission } from "./rbac";
import type { BusinessPermission } from "@/types";

export async function authorizeBusinessApi(
  req: NextRequest,
  requiredPermission?: BusinessPermission,
  options?: { allowExpired?: boolean }
) {
  const method = req.method.toUpperCase();
  if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
    if (!verifyMutationOrigin(req)) {
      return {
        error: NextResponse.json(
          { error: "Invalid request origin." },
          { status: 403 }
        ),
      };
    }
  }

  const ctx = await requireApiCustomer(req);
  if (!ctx) {
    return {
      error: NextResponse.json({ error: "Unauthorized." }, { status: 401 }),
    };
  }

  if (!options?.allowExpired && !ctx.subscriptionStatus.hasActiveAccess) {
    return {
      error: NextResponse.json(
        {
          error:
            "Subscription expired. Please upgrade your plan to modify or access business modules.",
        },
        { status: 402 }
      ),
    };
  }

  if (requiredPermission && !hasApiPermission(ctx, requiredPermission)) {
    return {
      error: NextResponse.json(
        { error: `Permission denied (${requiredPermission}).` },
        { status: 403 }
      ),
    };
  }

  await ensureDefaultBusinessCatalog(ctx.business._id);

  return { ctx };
}
