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

const DEPRECATED_PLAN_CODES = [
  "lifetime_40000",
  "lifetime_70000",
  "lifetime_120000",
];

export async function ensureBaseCatalogSeeded(): Promise<void> {
  if (!isDatabaseConfigured()) return;
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    await connectDB();

    // 1. Seed & sync all 6 supported currencies (PKR, USD, EUR, GBP, AED, SAR)
    for (const c of DEFAULT_CURRENCIES) {
      const existingCurrency = await Currency.findOne({ code: c.code }).lean();
      if (!existingCurrency) {
        await Currency.create({
          code: c.code,
          name: c.name,
          symbol: c.symbol,
          exchangeRateFromPKR: c.exchangeRateFromPKR,
          isDefault: c.isDefault,
          isActive: c.isActive,
          supportedProviders: c.supportedProviders,
        });
      } else {
        // Ensure gateway currency support matches configured settlement rules
        const currProviders = (existingCurrency.supportedProviders || []).join(",");
        const targetProviders = c.supportedProviders.join(",");
        if (currProviders !== targetProviders) {
          await Currency.updateOne(
            { _id: existingCurrency._id },
            { $set: { supportedProviders: c.supportedProviders } }
          );
        }
      }
    }

    // 2. Seed & synchronize the 4 canonical plans (Monthly, Yearly, Lifetime Standard, Lifetime Premium)
    for (const p of DEFAULT_PLANS) {
      const existing = await Plan.findOne({ code: p.code }).lean();
      if (!existing) {
        await Plan.create({
          code: p.code,
          name: p.name,
          billingType: p.billingType,
          baseCurrency: p.baseCurrency,
          basePrice: p.basePrice,
          discountPercent: p.discountPercent ?? 0,
          discountLabel: p.discountLabel ?? "",
          description: p.description,
          features: p.features,
          limits: p.limits,
          sortOrder: p.sortOrder,
          isActive: p.isActive,
        });
      } else if (
        p.code === "monthly_5000" &&
        (existing.description?.includes("Standard monthly subscription") ||
          existing.name === "Monthly Subscription")
      ) {
        await Plan.updateOne(
          { _id: existing._id },
          {
            $set: {
              name: p.name,
              billingType: p.billingType,
              basePrice: p.basePrice,
              description: p.description,
              features: p.features,
              limits: p.limits,
              sortOrder: p.sortOrder,
              isActive: true,
            },
          }
        );
      }
    }

    // Hide legacy 3-tier seed codes from public pricing once migrated cleanly
    await Plan.updateMany(
      { code: { $in: DEPRECATED_PLAN_CODES }, isActive: true },
      { $set: { isActive: false } }
    );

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
        description: "Verify manual bank/wallet transfers, payments, and subscription states.",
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
          salesEmail: "sales@devntomsolutions.com",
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

    // 5. Initial SaaS Super Admin (only when configured via environment variables; otherwise first-run setup is unlocked at /saas-admin/login)
    const envAdminEmail = process.env.SAAS_ADMIN_EMAIL?.trim().toLowerCase();
    const envAdminPass = process.env.SAAS_ADMIN_PASSWORD?.trim();

    if (envAdminEmail && envAdminPass) {
      const superRole = await AdminRole.findOne({ slug: "super_admin" }).lean();
      const existingAdmin = await User.findOne({ email: envAdminEmail }).lean();
      if (!existingAdmin) {
        const passwordHash = await hashPassword(envAdminPass);
        await User.create({
          fullName: "Devntom Super Admin",
          email: envAdminEmail,
          passwordHash,
          authProvider: "credentials",
          emailVerified: true,
          systemRole: "saas_admin",
          adminRoleId: superRole?._id,
          isActive: true,
        });
      }
    }

    // 6. Optional Demo Product Login User (only when explicitly configured via environment variables)
    const envCustomerEmail = process.env.DEMO_PRODUCT_EMAIL?.trim().toLowerCase();
    const envCustomerPass = process.env.DEMO_PRODUCT_PASSWORD?.trim();

    if (envCustomerEmail && envCustomerPass) {
      const existingCustomer = await User.findOne({ email: envCustomerEmail }).lean();
      if (!existingCustomer) {
        const passwordHash = await hashPassword(envCustomerPass);
        const ownerUser = await User.create({
          fullName: "Tariq Mahmood",
          email: envCustomerEmail,
          phone: "+92 300 1234567",
          passwordHash,
          authProvider: "credentials",
          emailVerified: true,
          systemRole: "customer",
          isActive: true,
        });

        const { business } = await provisionBusinessWorkspaceWithTrial({
          userId: ownerUser._id,
          email: envCustomerEmail,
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
