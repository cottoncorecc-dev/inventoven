import crypto from "crypto";
import path from "path";
import { PROVIDER_SETTLEMENT_CURRENCIES, convertFromPKR } from "@/config/constants";
import type { CurrencyCode, CurrencyConfig, PaymentProvider } from "@/types";

export interface ProviderSettlementQuote {
  provider: PaymentProvider;
  providerLabel: string;
  displayCurrency: CurrencyCode;
  displayAmount: number;
  paymentCurrency: CurrencyCode;
  paymentAmount: number;
  isConfigured: boolean;
  notes: string;
}

export function resolveProviderSettlementQuote(params: {
  basePricePKR: number;
  displayCurrency: CurrencyCode;
  provider: PaymentProvider;
  currencies?: CurrencyConfig[];
}): ProviderSettlementQuote {
  const { basePricePKR, displayCurrency, provider, currencies } = params;
  const displayAmount = convertFromPKR(basePricePKR, displayCurrency, currencies);
  const providerInfo = PROVIDER_SETTLEMENT_CURRENCIES[provider];

  const paymentCurrency = providerInfo.settlementCurrency;
  const paymentAmount = convertFromPKR(basePricePKR, paymentCurrency, currencies);

  let isConfigured = true;
  if (provider === "stripe") {
    isConfigured = Boolean(process.env.STRIPE_SECRET_KEY?.trim());
  } else if (provider === "gopayfast") {
    isConfigured = Boolean(
      process.env.GOPAYFAST_MERCHANT_ID?.trim() &&
        process.env.GOPAYFAST_SECURED_KEY?.trim()
    );
  }

  return {
    provider,
    providerLabel: providerInfo.label,
    displayCurrency,
    displayAmount,
    paymentCurrency,
    paymentAmount,
    isConfigured,
    notes: providerInfo.notes,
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

  if (cloudName && apiKey && apiSecret) {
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

  // Cloudinary signed upload string (alphabetical parameter order)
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
