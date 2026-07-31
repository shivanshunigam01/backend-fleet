import { connectDatabase, disconnectDatabase } from "../src/database/connection.js";
import { env } from "../src/config/env.js";
import { logger } from "../src/config/logger.js";
import { Organization } from "../src/models/organization.model.js";
import { Branch } from "../src/models/branch.model.js";
import { Permission } from "../src/models/permission.model.js";
import { Role } from "../src/models/role.model.js";
import { User } from "../src/models/user.model.js";
import { hashPassword } from "../src/helpers/password.helper.js";
import { PERMISSION_CATALOG, ROLE_PERMISSION_MAP, SYSTEM_ROLES } from "../src/constants/index.js";
import { slugify } from "../src/helpers/slug.helper.js";

async function seed() {
  await connectDatabase();

  // Drop legacy indexes from prior schema (companyId → organizationId)
  for (const col of [Role, User, Branch]) {
    try {
      const indexes = await col.collection.indexes();
      for (const idx of indexes) {
        if (idx.name && idx.name.includes("companyId")) {
          await col.collection.dropIndex(idx.name).catch(() => undefined);
        }
      }
    } catch {
      /* ignore */
    }
  }

  // Permissions catalog
  for (const key of PERMISSION_CATALOG) {
    const [module, action] = key.split(".");
    await Permission.updateOne(
      { key },
      { $set: { key, module, action, description: `${action} on ${module}`, isSystem: true } },
      { upsert: true },
    );
  }
  logger.info(`Seeded ${PERMISSION_CATALOG.length} permissions`);

  // System roles (global templates, organizationId null)
  for (const name of SYSTEM_ROLES) {
    const slug = slugify(name);
    await Role.updateOne(
      { organizationId: null, slug },
      {
        $set: {
          name,
          slug,
          description: `${name} system role`,
          permissions: ROLE_PERMISSION_MAP[name],
          isSystem: true,
          status: "active",
        },
      },
      { upsert: true },
    );
  }
  logger.info(`Seeded ${SYSTEM_ROLES.length} system roles`);

  let org = await Organization.findOne({ code: "NORTHLINE" });
  if (!org) {
    org = await Organization.create({
      name: "Northline Logistics",
      code: "NORTHLINE",
      legalName: "Northline Logistics Pvt Ltd",
      email: "admin@northline.co",
      phone: "+260900000000",
      gstNumber: "GST-DEMO-001",
      panNumber: "PANDEMO01",
      currency: "ZMW",
      timezone: "Africa/Lusaka",
      status: "active",
      address: { city: "Lusaka", country: "ZM", line1: "Industrial Area" },
    });
    logger.info("Created organization Northline Logistics");
  }

  // Clone system roles into org
  for (const name of SYSTEM_ROLES) {
    if (name === "Super Admin" || name === "Platform Admin") continue;
    const slug = slugify(name);
    await Role.updateOne(
      { organizationId: org._id, slug },
      {
        $set: {
          name,
          slug,
          permissions: ROLE_PERMISSION_MAP[name],
          isSystem: true,
          status: "active",
          organizationId: org._id,
        },
      },
      { upsert: true },
    );
  }

  let branch = await Branch.findOne({ organizationId: org._id, code: "LUN-HQ" });
  if (!branch) {
    branch = await Branch.create({
      organizationId: org._id,
      name: "Lusaka HQ",
      code: "LUN-HQ",
      type: "head_office",
      status: "active",
      address: { city: "Lusaka", country: "ZM", line1: "HQ Campus" },
      geo: { type: "Point", coordinates: [28.3228, -15.3875] },
    });
    await Branch.create({
      organizationId: org._id,
      name: "Ndola Depot",
      code: "NDO-DEP",
      type: "depot",
      status: "active",
      address: { city: "Ndola", country: "ZM" },
    });
    logger.info("Created branches");
  }

  // Reload HQ branch if seed partially ran
  if (!branch) {
    branch = await Branch.findOne({ organizationId: org._id, code: "LUN-HQ" });
  }

  const ownerRole = await Role.findOne({ organizationId: org._id, slug: "company-owner" });

  const email = "nikhil@northline.co";
  let user = await User.findOne({ email });
  if (!user) {
    user = await User.create({
      organizationId: org._id,
      email,
      name: "N. Deshpande",
      phone: "+260900000001",
      passwordHash: await hashPassword("fleetflow"),
      roleIds: ownerRole ? [ownerRole._id] : [],
      branchIds: branch ? [branch._id] : [],
      status: "active",
      emailVerified: true,
      emailVerifiedAt: new Date(),
      department: "Management",
      designation: "Company Owner",
    });
    logger.info(`Created user ${email} / fleetflow`);
  } else {
    // Upgrade legacy demo user onto new org + Company Owner role
    user.organizationId = org._id;
    user.roleIds = ownerRole ? [ownerRole._id] : user.roleIds;
    if (branch) user.branchIds = [branch._id];
    user.emailVerified = true;
    user.status = "active";
    user.permissionsVersion = (user.permissionsVersion || 1) + 1;
    await user.save();
    logger.info(`Upgraded demo user ${email} to Company Owner`);
  }

  const superEmail = "admin@zentroverse.com";
  if (!(await User.findOne({ email: superEmail }))) {
    await User.create({
      organizationId: null,
      email: superEmail,
      name: "Zentro Super Admin",
      passwordHash: await hashPassword("SuperAdmin@123"),
      roleIds: [],
      branchIds: [],
      status: "active",
      emailVerified: true,
      isSuperAdmin: true,
    });
    logger.info(`Created super admin ${superEmail}`);
  }

  logger.info("Auth seed complete");
  await disconnectDatabase();
}

seed().catch(async (err) => {
  console.error(err);
  await disconnectDatabase();
  process.exit(1);
});
