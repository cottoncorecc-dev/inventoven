import "dotenv/config";
import { connectDB, isDatabaseConfigured } from "../lib/db/mongodb";
import { ensureBaseCatalogSeeded } from "../lib/db/seed";
import { User } from "../models/User";

async function main() {
  if (!isDatabaseConfigured()) {
    console.error(
      "MONGODB_URI is not set. Configure MONGODB_URI in your environment or .env.local before running the seed script."
    );
    process.exit(1);
  }

  await connectDB();
  await ensureBaseCatalogSeeded();

  const adminEmail = process.env.SAAS_ADMIN_EMAIL?.trim().toLowerCase();
  const productEmail = process.env.DEMO_PRODUCT_EMAIL?.trim().toLowerCase();

  const [adminCount, productUser] = await Promise.all([
    User.countDocuments({ systemRole: "saas_admin" }),
    productEmail
      ? User.findOne({ email: productEmail, systemRole: "customer" }).lean()
      : Promise.resolve(null),
  ]);

  console.log("Seed completed:", {
    catalogSeeded: true,
    saasAdminCount: adminCount,
    saasAdminConfiguredViaEnv: Boolean(adminEmail && process.env.SAAS_ADMIN_PASSWORD?.trim()),
    firstRunBootstrapAvailable: adminCount === 0,
    demoCustomerSeeded: Boolean(productUser),
  });

  process.exit(0);
}

main().catch((err) => {
  console.error("Failed to seed initial users:", err);
  process.exit(1);
});
