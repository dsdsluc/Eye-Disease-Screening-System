// One-off account provisioning -- for roles (doctor, admin) that aren't
// meant to be self-serve through the public /register form, which always
// creates role "patient".
//
// Usage: node scripts/create-user.mjs <email> <password> <fullName> [role] [licenseNumber]
//   role = doctor also requires licenseNumber (Doctor.licenseNumber is
//   required + unique) and upserts the matching Doctor profile row.
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const [email, password, fullName, role = "patient", licenseNumber] = process.argv.slice(2);

if (!email || !password || !fullName) {
  console.error("Usage: node scripts/create-user.mjs <email> <password> <fullName> [role]");
  process.exit(1);
}

// Mirrors the Role enum in prisma/schema.prisma -- fail with a readable
// message here instead of a raw Prisma validation error.
const ROLES = ["patient", "doctor", "admin"];
if (!ROLES.includes(role)) {
  console.error(`Invalid role "${role}" -- expected one of: ${ROLES.join(", ")}`);
  process.exit(1);
}
if (role === "doctor" && !licenseNumber) {
  console.error("role doctor needs a licenseNumber: ... <fullName> doctor <licenseNumber>");
  process.exit(1);
}

const prisma = new PrismaClient();

const passwordHash = await bcrypt.hash(password, 10);

const user = await prisma.user.upsert({
  where: { email },
  create: { email, passwordHash, fullName, role },
  update: { passwordHash, fullName, role },
});

if (role === "doctor") {
  await prisma.doctor.upsert({
    where: { userId: user.id },
    create: { userId: user.id, fullName, licenseNumber },
    update: { fullName, licenseNumber },
  });
}

console.log(`OK: ${user.email} (role=${user.role}, id=${user.id})`);
await prisma.$disconnect();
