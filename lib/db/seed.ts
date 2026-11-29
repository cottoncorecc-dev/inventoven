import {
  DEFAULT_BANK_DETAILS,
  DEFAULT_CURRENCIES,
  DEFAULT_PLANS,
  TRIAL_DURATION_DAYS,
} from "@/config/constants";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { hashPassword } from "@/lib/auth/password";
import { ensureDefaultBusinessCatalog } from "@/lib/services/rbac";
import { provisionBusinessWorkspaceWithTrial } from "@/lib/subscriptions/trial";
import { AdminRole } from "@/models/AdminRole";
import { Currency } from "@/models/Currency";
import { Plan } from "@/models/Plan";
import { SystemSetting } from "@/models/SystemSetting";
import { User } from "@/models/User";

let seedPromise: Promise<void> | null = null;

export const DEFAULT_SAAS_ADMIN_EMAIL = "admin@devntomsolutions.com";
export const DEFAULT_DEMO_PRODUCT_EMAIL = "owner@inventoven-demo.com";

export async function ensureBaseCatalogSeeded(): Promise<void> {
  if (!isDatabaseConfigured()) return;
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    await connectDB();

    // 1. Seed supported currencies idempotently
    for (const c of DEFAULT_CURRENCIES) {
      await Currency.updateOne(
        { code: c.code },
        {
          $setOnInsert: {
            code: c.code,
            name: c.name,
            symbol: c.symbol,
            exchangeRateFromPKR: c.exchangeRateFromPKR,
            isDefault: c.isDefault,
            isActive: c.isActive,
            supportedProviders: c.supportedProviders,
          },
        },
        { upsert: true }
      );
    }

    // 2. Seed & synchronize the 4 canonical plans idempotently
    const LEGACY_PLACEHOLDER_PREFIXES = [
      "Standard monthly subscription managed via SaaS Admin.",
      "One-time lifetime plan option",
    ];

    for (const p of DEFAULT_PLANS) {
      const existing = await Plan.findOne({ code: p.code }).lean();
      if (!existing) {
        await Plan.create({
          code: p.code,
          name: p.name,
          billingType: p.billingType,
          baseCurrency: p.baseCurrency,
          basePrice: p.basePrice,
          description: p.description,
          features: p.features,
          limits: p.limits,
          sortOrder: p.sortOrder,
          isActive: p.isActive,
        });
      } else {
        const isLegacyPlaceholder = LEGACY_PLACEHOLDER_PREFIXES.some((prefix) =>
          (existing.description || "").startsWith(prefix)
        );
        const missingNumericLimits = existing.limits?.maxUsers === undefined;
        if (isLegacyPlaceholder || missingNumericLimits) {
          await Plan.updateOne(
            { _id: existing._id },
            {
              $set: isLegacyPlaceholder
                ? {
                    name: p.name,
                    billingType: p.billingType,
                    baseCurrency: p.baseCurrency,
                    basePrice: p.basePrice,
                    description: p.description,
                    features: p.features,
                    limits: p.limits,
                    sortOrder: p.sortOrder,
                  }
                : {
                    limits: { ...p.limits, ...(existing.limits || {}) },
                    sortOrder: existing.sortOrder || p.sortOrder,
                  },
            }
          );
        }
      }
    }

    // 3. Seed SaaS Admin Roles idempotently
    const defaultRoles = [
      {
        name: "Super Admin",
        slug: "super_admin",
        description: "Full administrative access across INVENTOVEN SaaS platform.",
        permissions: ["*"],
        isSystem: true,
      },
      {
        name: "Billing Reviewer",
        slug: "billing_reviewer",
        description: "Verify manual bank transfers, payments, and subscription states.",
        permissions: ["payments:read", "payments:review", "subscriptions:read"],
        isSystem: true,
      },
      {
        name: "Support Admin",
        slug: "support_admin",
        description: "Assist businesses with trials, website inquiries, and account status.",
        permissions: ["businesses:read", "trials:read", "inquiries:read"],
        isSystem: true,
      },
    ];

    for (const role of defaultRoles) {
      await AdminRole.updateOne(
        { slug: role.slug },
        { $setOnInsert: role },
        { upsert: true }
      );
    }

    // 4. Seed System Settings idempotently
    const defaultSettings = [
      {
        key: "trial_settings",
        value: {
          trialDurationDays: TRIAL_DURATION_DAYS,
          autoActivateOnRegistration: true,
          preventRepeatTrials: true,
        },
      },
      {
        key: "bank_details",
        value: DEFAULT_BANK_DETAILS,
      },
      {
        key: "company_info",
        value: {
          productName: "INVENTOVEN",
          companyName: "Devntom Solutions",
          supportEmail: "support@devntomsolutions.com",
          websiteUrl: "https://inventoven.devntomsolutions.com",
        },
      },
    ];

    for (const setting of defaultSettings) {
      await SystemSetting.updateOne(
        { key: setting.key },
        { $setOnInsert: setting },
        { upsert: true }
      );
    }

    // 5. Initial SaaS Super Admin (env override or first-run default when no SaaS admin exists)
    const envAdminEmail = process.env.SAAS_ADMIN_EMAIL?.trim().toLowerCase();
    const envAdminPass = process.env.SAAS_ADMIN_PASSWORD?.trim();
    const adminEmail = envAdminEmail || DEFAULT_SAAS_ADMIN_EMAIL;
    const adminPass = envAdminPass || "Admin@Inventoven2026!";

    const saasAdminCount = await User.countDocuments({ systemRole: "saas_admin" });
    if (saasAdminCount === 0 || (envAdminEmail && envAdminPass)) {
      const superRole = await AdminRole.findOne({ slug: "super_admin" }).lean();
      const existingAdmin = await User.findOne({ email: adminEmail }).lean();
      if (!existingAdmin) {
        const passwordHash = await hashPassword(adminPass);
        await User.create({
          fullName: "Devntom Super Admin",
          email: adminEmail,
          passwordHash,
          authProvider: "credentials",
          emailVerified: true,
          systemRole: "saas_admin",
          adminRoleId: superRole?._id,
          isActive: true,
        });
      }
    }

    // 6. Initial Product Login User (Business Owner + Active 7-day Trial Workspace)
    const envCustomerEmail = process.env.DEMO_PRODUCT_EMAIL?.trim().toLowerCase();
    const envCustomerPass = process.env.DEMO_PRODUCT_PASSWORD?.trim();
    const customerEmail = envCustomerEmail || DEFAULT_DEMO_PRODUCT_EMAIL;
    const customerPass = envCustomerPass || "Owner@Inventoven2026!";

    const customerCount = await User.countDocuments({ systemRole: "customer" });
    if (customerCount === 0 || (envCustomerEmail && envCustomerPass)) {
      const existingCustomer = await User.findOne({ email: customerEmail }).lean();
      if (!existingCustomer) {
        const passwordHash = await hashPassword(customerPass);
        const ownerUser = await User.create({
          fullName: "Tariq Mahmood",
          email: customerEmail,
          phone: "+92 300 1234567",
          passwordHash,
          authProvider: "credentials",
          emailVerified: true,
          systemRole: "customer",
          isActive: true,
        });

        const { business } = await provisionBusinessWorkspaceWithTrial({
          userId: ownerUser._id,
          email: customerEmail,
          businessName: "Al-Noor Wholesale Traders",
          phone: "+92 300 1234567",
        });

        await ensureDefaultBusinessCatalog(business._id);
      }
    }
  })().catch((err) => {
    seedPromise = null;
    throw err;
  });

  return seedPromise;
}
