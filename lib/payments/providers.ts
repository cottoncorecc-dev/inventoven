import crypto from "crypto";
import path from "path";
import {
  PROVIDER_SETTLEMENT_CURRENCIES,
  getPlanDisplayPrice,
} from "@/config/constants";
import type {
  CurrencyCode,
  CurrencyConfig,
  PaymentProvider,
  PlanConfig,
} from "@/types";

export interface ProviderSettlementQuote {
  provider: PaymentProvider;
  providerLabel: string;
  displayCurrency: CurrencyCode;
  displayAmount: number;
  paymentCurrency: CurrencyCode;
  paymentAmount: number;
  paymentAmountMinor: number;
  isSupportedForCurrency: boolean;
  isConfigured: boolean;
  notes: string;
}

export function resolveProviderSettlementQuote(params: {
  plan: Pick<PlanConfig, "basePrice" | "discountPercent" | "currencyOverrides">;
  displayCurrency: CurrencyCode;
  provider: PaymentProvider;
  currencies?: CurrencyConfig[];
}): ProviderSettlementQuote {
  const { plan, displayCurrency, provider, currencies } = params;
  const displayAmount = getPlanDisplayPrice(plan, displayCurrency, currencies);
  const providerInfo = PROVIDER_SETTLEMENT_CURRENCIES[provider];

  const currencyDoc = currencies?.find((c) => c.code === displayCurrency);
  const allowedProviders = currencyDoc?.supportedProviders ?? [];
  const isSupportedForCurrency =
    allowedProviders.length > 0
      ? allowedProviders.includes(provider)
      : providerInfo.supportedCurrencies.includes(displayCurrency);

  // Settle in the selected currency if provider supports it; otherwise default provider currency
  const paymentCurrency = providerInfo.supportedCurrencies.includes(displayCurrency)
    ? displayCurrency
    : providerInfo.defaultSettlementCurrency;
  const paymentAmount = getPlanDisplayPrice(plan, paymentCurrency, currencies);
  const paymentAmountMinor = Math.round(paymentAmount * 100);

  let isConfigured = true;
  if (provider === "stripe") {
    const stripeKey = process.env.STRIPE_SECRET_KEY?.trim() || "";
    isConfigured = stripeKey.length >= 8;
  } else if (provider === "gopayfast") {
    const merchantId = process.env.GOPAYFAST_MERCHANT_ID?.trim() || "";
    const securedKey = process.env.GOPAYFAST_SECURED_KEY?.trim() || "";
    isConfigured = merchantId.length >= 2 && securedKey.length >= 4;
  }

  return {
    provider,
    providerLabel: providerInfo.label,
    displayCurrency,
    displayAmount,
    paymentCurrency,
    paymentAmount,
    paymentAmountMinor,
    isSupportedForCurrency,
    isConfigured,
    notes: providerInfo.notes,
  };
}

export async function createStripeCheckoutSession(params: {
  paymentId: string;
  businessId: string;
  customerEmail: string;
  planCode: string;
  planName: string;
  billingType: "monthly" | "yearly" | "lifetime";
  currency: CurrencyCode;
  amountMinor: number;
  successUrl: string;
  cancelUrl: string;
}): Promise<{ sessionId: string; checkoutUrl: string }> {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey || secretKey.length < 8) {
    throw new Error("Stripe secret key is not configured.");
  }

  const form = new URLSearchParams();
  form.set(
    "mode",
    params.billingType === "lifetime" ? "payment" : "subscription"
  );
  form.set("success_url", params.successUrl);
  form.set("cancel_url", params.cancelUrl);
  form.set("customer_email", params.customerEmail);
  form.set("client_reference_id", params.paymentId);
  form.set("metadata[paymentId]", params.paymentId);
  form.set("metadata[businessId]", params.businessId);
  form.set("metadata[planCode]", params.planCode);
  form.set("line_items[0][quantity]", "1");
  form.set(
    "line_items[0][price_data][currency]",
    params.currency.toLowerCase()
  );
  form.set(
    "line_items[0][price_data][unit_amount]",
    String(params.amountMinor)
  );
  form.set(
    "line_items[0][price_data][product_data][name]",
    `INVENTOVEN — ${params.planName}`
  );
  if (params.billingType !== "lifetime") {
    form.set(
      "line_items[0][price_data][recurring][interval]",
      params.billingType === "yearly" ? "year" : "month"
    );
    form.set("subscription_data[metadata][paymentId]", params.paymentId);
    form.set("subscription_data[metadata][businessId]", params.businessId);
    form.set("subscription_data[metadata][planCode]", params.planCode);
  }

  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: form.toString(),
  });

  const data = (await res.json()) as {
    id?: string;
    url?: string;
    error?: { message?: string };
  };

  if (!res.ok || !data.id || !data.url) {
    throw new Error(
      data.error?.message || "Unable to create Stripe Checkout session."
    );
  }

  return { sessionId: data.id, checkoutUrl: data.url };
}

export async function createGoPayFastCheckoutSession(params: {
  paymentId: string;
  businessName: string;
  customerEmail: string;
  customerPhone: string;
  amountPKR: number;
  planName: string;
  returnUrl: string;
  cancelUrl: string;
}): Promise<{
  actionUrl: string;
  fields: Record<string, string>;
}> {
  const merchantId = process.env.GOPAYFAST_MERCHANT_ID?.trim();
  const securedKey = process.env.GOPAYFAST_SECURED_KEY?.trim();
  if (!merchantId || !securedKey || merchantId.length < 2 || securedKey.length < 4) {
    throw new Error("GoPayFast credentials are not configured.");
  }

  const baseApiUrl =
    process.env.GOPAYFAST_API_URL?.trim() ||
    "https://ipg1.apps.net.pk/Ecommerce/api/Transaction";

  const orderDate = new Date().toISOString().slice(0, 10);
  const amountStr = params.amountPKR.toFixed(2);

  // Request Access Token from GoPayFast
  const tokenBody = new URLSearchParams({
    MERCHANT_ID: merchantId,
    SECURED_KEY: securedKey,
    BASKET_ID: params.paymentId,
    TXNAMT: amountStr,
    CURRENCY_CODE: "PKR",
  });

  const tokenRes = await fetch(`${baseApiUrl}/GetAccessToken`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: tokenBody.toString(),
  });

  const tokenJson = (await tokenRes.json().catch(() => ({}))) as {
    ACCESS_TOKEN?: string;
    ERROR_MESSAGE?: string;
  };

  if (!tokenRes.ok || !tokenJson.ACCESS_TOKEN) {
    throw new Error(
      tokenJson.ERROR_MESSAGE || "Unable to obtain GoPayFast checkout token."
    );
  }

  const signature = crypto
    .createHmac("sha256", securedKey)
    .update(`${merchantId}|${params.paymentId}|${amountStr}|PKR`)
    .digest("hex");

  return {
    actionUrl: `${baseApiUrl}/PostTransaction`,
    fields: {
      MERCHANT_ID: merchantId,
      MERCHANT_NAME: "INVENTOVEN — Devntom Solutions",
      TOKEN: tokenJson.ACCESS_TOKEN,
      PROCCODE: "00",
      TXNAMT: amountStr,
      CUSTOMER_MOBILE_NO: params.customerPhone || "03000000000",
      CUSTOMER_EMAIL_ADDRESS: params.customerEmail,
      SIGNATURE: signature,
      VERSION: "MERCHANT-CART-0.1",
      TXNDESC: `INVENTOVEN ${params.planName}`,
      SUCCESS_URL: params.returnUrl,
      FAILURE_URL: params.cancelUrl,
      CHECKOUT_URL: params.returnUrl,
      BASKET_ID: params.paymentId,
      ORDER_DATE: orderDate,
      CURRENCY_CODE: "PKR",
    },
  };
}

export function verifyStripeWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!secret || !signatureHeader) return false;

  const elements = signatureHeader.split(",");
  const timestamp = elements.find((e) => e.startsWith("t="))?.slice(2);
  const signatures = elements
    .filter((e) => e.startsWith("v1="))
    .map((e) => e.slice(3));

  if (!timestamp || signatures.length === 0) return false;
  const tsNum = Number(timestamp);
  if (!Number.isFinite(tsNum) || Math.abs(Math.floor(Date.now() / 1000) - tsNum) > 300) {
    return false;
  }

  const signedPayload = `${timestamp}.${rawBody}`;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(signedPayload)
    .digest("hex");

  return signatures.some((sig) => {
    const a = Buffer.from(sig, "utf8");
    const b = Buffer.from(expected, "utf8");
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  });
}

export function verifyGoPayFastWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  const secret = process.env.GOPAYFAST_WEBHOOK_SECRET?.trim();
  if (!secret || !signatureHeader) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");

  const a = Buffer.from(signatureHeader.trim(), "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  folder: string;
}

export function getCloudinaryConfig(): CloudinaryConfig | null {
  const folder =
    process.env.CLOUDINARY_UPLOAD_FOLDER?.trim() || "inventoven/payment_receipts";

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  if (
    cloudName &&
    apiKey &&
    apiSecret &&
    cloudName.length >= 2 &&
    apiKey.length >= 4 &&
    apiSecret.length >= 4
  ) {
    return { cloudName, apiKey, apiSecret, folder };
  }

  const rawUrl = process.env.CLOUDINARY_URL?.trim();
  if (rawUrl && rawUrl.startsWith("cloudinary://")) {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.hostname && parsed.username && parsed.password) {
        return {
          cloudName: parsed.hostname,
          apiKey: decodeURIComponent(parsed.username),
          apiSecret: decodeURIComponent(parsed.password),
          folder,
        };
      }
    } catch {
      return null;
    }
  }

  return null;
}

export function isCloudinaryConfigured(): boolean {
  return Boolean(getCloudinaryConfig());
}

export type CloudinaryFolderSuffix =
  | "payment_receipts"
  | "product_images"
  | "business_logos"
  | "expense_receipts";

export async function uploadMediaToCloudinary(params: {
  businessId: string;
  folderSuffix: CloudinaryFolderSuffix;
  originalName: string;
  mimeType: string;
  buffer: Buffer;
}): Promise<{ secureUrl: string; sanitizedOriginalName: string; publicId: string }> {
  const cfg = getCloudinaryConfig();
  if (!cfg) {
    throw new Error(
      "Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET."
    );
  }

  const baseFolder =
    process.env.CLOUDINARY_UPLOAD_FOLDER?.trim().replace(/\/payment_receipts$/, "") ||
    "inventoven";
  const targetFolder =
    params.folderSuffix === "payment_receipts" &&
    process.env.CLOUDINARY_UPLOAD_FOLDER?.trim()
      ? process.env.CLOUDINARY_UPLOAD_FOLDER.trim()
      : `${baseFolder}/${params.folderSuffix}`;

  const safeBusinessId = params.businessId.replace(/[^a-zA-Z0-9_-]/g, "");
  const publicId = `${safeBusinessId}-${Date.now()}-${crypto
    .randomBytes(6)
    .toString("hex")}`;
  const timestamp = Math.floor(Date.now() / 1000);

  const signPayload = `folder=${targetFolder}&public_id=${publicId}&timestamp=${timestamp}${cfg.apiSecret}`;
  const signature = crypto.createHash("sha1").update(signPayload).digest("hex");

  const formData = new FormData();
  const fileBlob = new Blob([new Uint8Array(params.buffer)], {
    type: params.mimeType || "application/octet-stream",
  });
  formData.append(
    "file",
    fileBlob,
    path.basename(params.originalName).slice(0, 120) || "upload"
  );
  formData.append("api_key", cfg.apiKey);
  formData.append("timestamp", String(timestamp));
  formData.append("signature", signature);
  formData.append("folder", targetFolder);
  formData.append("public_id", publicId);

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
    cfg.cloudName
  )}/auto/upload`;

  const response = await fetch(endpoint, {
    method: "POST",
    body: formData,
  });

  const data = (await response.json()) as {
    secure_url?: string;
    public_id?: string;
    error?: { message?: string };
  };

  if (!response.ok || !data.secure_url) {
    throw new Error(data.error?.message || "Cloudinary upload failed.");
  }

  return {
    secureUrl: data.secure_url,
    publicId: data.public_id || publicId,
    sanitizedOriginalName: path.basename(params.originalName).slice(0, 120),
  };
}

export async function uploadReceiptToCloudinary(params: {
  businessId: string;
  originalName: string;
  mimeType: string;
  buffer: Buffer;
}): Promise<{ secureUrl: string; sanitizedOriginalName: string }> {
  const uploaded = await uploadMediaToCloudinary({
    ...params,
    folderSuffix: "payment_receipts",
  });
  return {
    secureUrl: uploaded.secureUrl,
    sanitizedOriginalName: uploaded.sanitizedOriginalName,
  };
}
