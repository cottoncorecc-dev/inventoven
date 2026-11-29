import "dotenv/config";
import { connectDB, isDatabaseConfigured } from "../lib/db/mongodb";
import {
  DEFAULT_DEMO_PRODUCT_EMAIL,
  DEFAULT_SAAS_ADMIN_EMAIL,
  ensureBaseCatalogSeeded,
} from "../lib/db/seed";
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

  const adminEmail =
    process.env.SAAS_ADMIN_EMAIL?.trim().toLowerCase() || DEFAULT_SAAS_ADMIN_EMAIL;
  const productEmail =
    process.env.DEMO_PRODUCT_EMAIL?.trim().toLowerCase() || DEFAULT_DEMO_PRODUCT_EMAIL;

  const [adminUser, productUser] = await Promise.all([
    User.findOne({ email: adminEmail, systemRole: "saas_admin" }).lean(),
    User.findOne({ email: productEmail, systemRole: "customer" }).lean(),
  ]);

  console.log("Seed completed:", {
    saasAdminReady: Boolean(adminUser),
    saasAdminEmail: adminUser?.email ?? adminEmail,
    productUserReady: Boolean(productUser),
    productUserEmail: productUser?.email ?? productEmail,
  });

  process.exit(0);
}

main().catch((err) => {
  console.error("Failed to seed initial users:", err);
  process.exit(1);
});
