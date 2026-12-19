// scripts/fix-modules.ts
// Enable all modules for all organizations with active subscriptions

import { prisma } from "@/lib/prisma";

async function main() {
  console.log("🔧 Fixing module entitlements for all organizations...");

  // Get all organizations with active subscriptions
  const subscriptions = await prisma.subscription.findMany({
    where: {
      status: { in: ["trialing", "active"] },
    },
    include: {
      items: { include: { module: true } },
      organization: true,
    },
  });

  console.log(`Found ${subscriptions.length} active subscriptions`);

  // Get all modules
  const allModules = await prisma.module.findMany();
  console.log(`Found ${allModules.length} modules: ${allModules.map(m => m.key).join(", ")}`);

  for (const sub of subscriptions) {
    const org = sub.organization;
    const enabledModuleKeys = sub.items.map(i => i.module.key);
    const missingModules = allModules.filter(m => !enabledModuleKeys.includes(m.key));

    console.log(`\n📋 Org: ${org.name} (${org.slug})`);
    console.log(`   Current modules: ${enabledModuleKeys.join(", ") || "NONE"}`);

    if (missingModules.length > 0) {
      console.log(`   Adding missing modules: ${missingModules.map(m => m.key).join(", ")}`);

      for (const mod of missingModules) {
        await prisma.subscriptionItem.create({
          data: {
            subscriptionId: sub.id,
            moduleId: mod.id,
            quantity: 1,
          },
        });
      }

      console.log(`   ✅ Added ${missingModules.length} modules`);
    } else {
      console.log(`   ✅ All modules already enabled`);
    }
  }

  console.log("\n✅ Module entitlement fix complete!");
}

main()
  .catch((e) => {
    console.error("❌ Error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
