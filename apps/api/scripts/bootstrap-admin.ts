/**
 * One-time creation of the first super admin from environment variables. There is no default password:
 * the command refuses to run if any admin already exists, and rejects weak passwords.
 *   BOOTSTRAP_ADMIN_EMAIL=... BOOTSTRAP_ADMIN_PASSWORD=... pnpm --filter @albayan/api bootstrap-admin
 */
import { eq, sql } from "drizzle-orm";
import { adminUserRoles, adminUsers, createDatabase, roles } from "@albayan/database";
import { PasswordService, passwordPolicyError } from "../src/auth/password.service";

async function main(): Promise<void> {
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  const url = process.env.DATABASE_URL;
  if (!url || !email || !password) {
    console.error("DATABASE_URL, BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD are required.");
    process.exit(1);
  }
  const problem = passwordPolicyError(password);
  if (problem) {
    console.error(problem);
    process.exit(1);
  }
  
  const { db, close } = createDatabase(url, { max: 1 });
  try {
    const [{ n } = { n: 0 }] = await db.select({ n: sql<number>`count(*)::int` }).from(adminUsers);
    if (n > 0) {
      console.error("An admin user already exists. Create further users from the admin app.");
      process.exit(1);
    }
    const [role] = await db.select({ id: roles.id }).from(roles).where(eq(roles.key, "super_admin"));
    if (!role) {
      console.error("Run `pnpm db:seed` first so roles exist.");
      process.exit(1);
    }
    const hash = await new PasswordService().hash(password);
    await db.transaction(async (tx) => {
      const [user] = await tx.insert(adminUsers).values({ email, name: "Administrator", passwordHash: hash }).returning({ id: adminUsers.id });
      if (!user) throw new Error("user not created");
      await tx.insert(adminUserRoles).values({ userId: user.id, roleId: role.id });
    });
    console.log(`Super admin ${email} created. Remove BOOTSTRAP_ADMIN_PASSWORD from your environment now.`);
  } finally {
    await close();
  }
  
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
