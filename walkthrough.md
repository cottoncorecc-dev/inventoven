# Security Summary

**Reviewed Files**: 42
**Issues Resolved**: 11

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Hardcoded Credentials | `lib/db/seed.ts`, `scripts/seed-users.ts` | 64 | Default administrator and demo owner passwords were hardcoded in source files and auto-seeded on startup. | High | Fixed | Removed hardcoded passwords and default emails; initial accounts seed only when explicit environment credentials are configured, preserving the first-run SaaS admin setup flow when unset. |
| OAuth State Fallback Secret | `app/api/auth/google/url/route.ts`, `app/api/auth/google/callback/route.ts` | 9 | Google OAuth state HMAC signing fell back to a static literal string when environment secrets were missing. | High | Fixed | Removed the static fallback secret so state signing requires `AUTH_SECRET` or `GOOGLE_CLIENT_SECRET` from environment variables. |
| Cross-Window Messaging Origin | `app/api/auth/google/callback/route.ts`, `components/auth/GoogleAuthButton.tsx` | 209 | OAuth popup callback posted messages with wildcard target origin `*`, and the listener matched host suffixes/substrings instead of strict origin equality. | High | Fixed | Scoped `window.opener.postMessage` to `window.location.origin` and enforced strict `event.origin === window.location.origin` verification. |
| Webhook Replay Window | `lib/payments/providers.ts` | 150 | Stripe webhook signature verification checked the HMAC signature without enforcing a timestamp age limit. | Medium | Fixed | Added a 5-minute (`300s`) timestamp tolerance check to reject stale replayed webhook payloads. |
| Object Ownership Bypass | `app/api/app/sales/orders/route.ts` | 289 | A salesman could invoke `generate_verification` on another salesman's order within the same business workspace. | Medium | Fixed | Enforced salesman ownership verification (`order.salesmanId === user._id`) on `generate_verification` requests. |
| Arbitrary Workspace Permission Injection | `app/api/app/users/route.ts` | 150 | Adding or updating team members accepted arbitrary strings in `permissions` without verifying allowed workspace keys. | Medium | Fixed | Whitelisted incoming permission keys strictly against `ALL_BUSINESS_PERMISSIONS`, rejecting or defaulting unrecognized values. |
| Unsanitized Backup Restore Payloads | `app/api/app/settings/backup/route.ts` | 140 | Restoring uploaded backup JSON spread raw document properties directly into MongoDB `$setOnInsert` upserts. | High | Fixed | Validated document `_id` formats and stripped `$`-prefixed operator keys, `__v`, and prototype-modifying property names before upserting within the authenticated tenant scope. |
| Regex Pattern Injection | `lib/services/inventory.ts`, `app/api/app/products/route.ts`, `app/api/app/suppliers/route.ts`, `app/api/app/customers/route.ts`, `app/api/app/activity/route.ts` | 492 | Unescaped user search strings and SKU strings were passed directly into MongoDB `$regex` filters. | Medium | Fixed | Added `escapeRegex()` in `lib/utils/format.ts` and applied it to every `$regex` query filter. |
| Unbounded Public Verification Endpoint | `app/api/verify-order/[token]/route.ts` | 95 | Public order verification submissions lacked IP rate limiting, database configuration checks, signature image validation, and comment length caps. | Medium | Fixed | Added `isDatabaseConfigured()` checks, IP-based rate limiting (`20` attempts per 15 minutes), base64 PNG/JPEG/WebP size/format checks on `signatureData`, and length limits on `comments`. |
| Unvalidated Entity IDs & Numeric Fields | `app/api/checkout/route.ts`, `app/api/webhooks/*`, `app/api/app/*`, `app/api/saas-admin/*` | Multiple | Route parameters, query strings, and request bodies passed raw ID strings to Mongoose queries or unchecked `Number(...)` values into calculations. | Medium | Fixed | Added `mongoose.Types.ObjectId.isValid` checks before database lookups, `Number.isFinite` / non-negative guards on numeric fields, and strict `status` filter whitelisting. |
| Header Injection & Missing Error Bounds | `app/api/saas-admin/payments/[id]/receipt/route.ts`, `app/api/app/reports/route.ts`, `app/layout.tsx` | 54 | Receipt proxy `Content-Disposition` did not strip CR/LF/backslash characters; malformed report date strings produced `Invalid Date`; invalid `APP_URL` crashed metadata construction. | Low | Fixed | Stripped `[\r\n"\\]` from receipt filenames, added `Number.isNaN(date.getTime())` fallbacks in report bounds parsing, and added safe URL validation for `metadataBase`. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Session & Cookie Security | `lib/auth/session.ts` | Signs JWTs with HS256 via `jose`, sets `HttpOnly` + `SameSite` cookies, and verifies `Origin`/`Referer` headers on state-changing API requests (`verifyMutationOrigin`). |
| Route Protection Boundary | `proxy.ts` | Validates signed session tokens and enforces role separation before serving `/app/*` (customer workspaces) and `/saas-admin/*` (platform admin) routes. |
| Receipt Proxy SSRF Defense | `app/api/saas-admin/payments/[id]/receipt/route.ts` | Restricts upstream receipt fetches strictly to HTTPS `res.cloudinary.com` / `.cloudinary.com` URLs after verifying SaaS Admin authentication. |
| Tenant Data Isolation | `lib/services/api-auth.ts`, `app/api/app/*` | Resolves `ctx.business._id` from the authenticated user's verified `BusinessMembership` and scopes every query and write strictly by `businessId`. |

---

## PoC Verification

### 1. Removed Hardcoded Admin & Demo Account Credentials
#### Summary
| Field | Value |
|---|---|
| Issue Type | Hardcoded Credentials in Source Code |
| Impact | High |
| Affected File | `lib/db/seed.ts:64`, `scripts/seed-users.ts:26` |
| Test Scenario | Booting the application or running the seed script without `SAAS_ADMIN_EMAIL` / `SAAS_ADMIN_PASSWORD` configured in the environment. |

#### How It Was Fixed
Removed static plaintext password literals from both `lib/db/seed.ts` and `scripts/seed-users.ts`. Account seeding now executes only when explicit environment variable pairs (`SAAS_ADMIN_EMAIL` + `SAAS_ADMIN_PASSWORD`, `DEMO_PRODUCT_EMAIL` + `DEMO_PRODUCT_PASSWORD`) are provided. When no SaaS Admin exists, `/saas-admin/login` offers the one-time first-run administrator setup flow.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `ensureBaseCatalogSeeded()` executes on startup or login status check | Catalog plans, admin roles, and settings seed cleanly |
| 2 | `lib/db/seed.ts` checks `process.env.SAAS_ADMIN_EMAIL` and `process.env.SAAS_ADMIN_PASSWORD` | Skips creating any user with a default password if unset |
| 3 | Visitor opens `/saas-admin/login` when `adminExists` is `false` | First-run setup form creates the initial administrator securely |

#### Conclusion
**Fix Verified** - No fixed passwords remain in source code, and first-time platform initialization continues to work without locking out administrators.

---

### 2. Google OAuth State Signing & Cross-Window `postMessage` Origin Pinning
#### Summary
| Field | Value |
|---|---|
| Issue Type | Predictable OAuth State Secret & Wildcard Cross-Window Messaging |
| Impact | High |
| Affected File | `app/api/auth/google/url/route.ts:9`, `app/api/auth/google/callback/route.ts:209`, `components/auth/GoogleAuthButton.tsx:31` |
| Test Scenario | Sending an untrusted `postMessage` payload (`{ type: "INVENTOVEN_GOOGLE_AUTH", status: "success" }`) from an unrelated origin `https://evil.example` to the parent login window. |

#### How It Was Fixed
Eliminated the static `"inventoven-oauth-ephemeral-state"` fallback string, changed `window.opener.postMessage(..., '*')` to `window.opener.postMessage(..., window.location.origin)`, and replaced host-suffix checks in `GoogleAuthButton.tsx` with exact `event.origin !== window.location.origin`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Untrusted popup dispatches `postMessage` from `https://evil.example` | Browser delivers event to `handleMessage` |
| 2 | `GoogleAuthButton.tsx` evaluates `event.origin !== window.location.origin` | Origin mismatch detected immediately |
| 3 | Handler returns early before inspecting `event.data` | **Handled Safely** — spoofed message ignored |

#### Conclusion
**Fix Verified** - Cross-origin frames can neither intercept callback tokens nor forge OAuth completion events.

---

### 3. Backup JSON Restore Operator & Prototype Key Sanitization
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unsanitized Object Injection in Database Restore |
| Impact | High |
| Affected File | `app/api/app/settings/backup/route.ts:141` |
| Test Scenario | Uploading a backup JSON document inside `categories[]` containing `{"_id": "invalid", "$where": "malicious", "__proto__": {"admin": true}, "businessId": "other_tenant_id"}`. |

#### How It Was Fixed
Before writing to MongoDB, `upsertDocs` validates `mongoose.Types.ObjectId.isValid(rawId)`, skips invalid records, strips keys starting with `$` as well as `__v`, `__proto__`, `constructor`, and `prototype`, and overwrites `businessId` with the authenticated owner's `bId`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Owner sends `POST /api/app/settings/backup` with `action: "restore_upload"` | Schema validates structure and checks top-level `businessId` |
| 2 | `upsertDocs` checks `mongoose.Types.ObjectId.isValid` and filters keys | Malformed IDs skipped; `$`-prefixed and prototype keys dropped |
| 3 | Clean object receives `clean.businessId = bId` and executes scoped `updateOne` | **Handled Safely** — tenant isolation and data integrity preserved |

#### Conclusion
**Fix Verified** - Uploaded backup files cannot inject query operators, pollute object prototypes, or write into another business's records.

---

### 4. Search Regex Escaping & Salesman Order Verification Access Control
#### Summary
| Field | Value |
|---|---|
| Issue Type | Regex Pattern Injection & Cross-Salesman Verification Link Access |
| Impact | Medium |
| Affected File | `app/api/app/products/route.ts:53`, `app/api/app/sales/orders/route.ts:289` |
| Test Scenario | Sending `GET /api/app/products?q=((((a+)+)+)+)` and sending `PATCH /api/app/sales/orders` (`action: "generate_verification"`) as a salesman for another salesman's order ID. |

#### How It Was Fixed
Wrapped search terms in `escapeRegex()` so regex metacharacters are matched literally, and added a salesman ownership check on `generate_verification` matching the existing restriction on `GET`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `?q=((((a+)+)+)+)` enters `GET /api/app/products` | Escaped by `escapeRegex(q)` into literal text pattern |
| 2 | Salesman sends `PATCH /api/app/sales/orders` with `generate_verification` for another user's `orderId` | `String(order.salesmanId) !== String(ctx.user._id)` evaluates true |
| 3 | Route returns HTTP `403` JSON error | **Handled Safely** — access denied and ReDoS prevented |

#### Conclusion
**Fix Verified** - Regex search queries execute safely as literal substring matches and salesmen cannot generate verification links for orders not assigned to them.
