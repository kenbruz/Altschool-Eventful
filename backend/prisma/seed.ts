import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

async function main() {
  const names = ["Concerts", "Sports", "Theatre", "Cultural", "Conferences", "Other"];
  for (const name of names) {
    await prisma.category.upsert({
      where: { slug: name.toLowerCase() },
      update: {},
      create: { name, slug: name.toLowerCase() },
    });
  }
  console.log("Categories seeded");
}

main().finally(() => prisma.$disconnect());
