import { AUTOMOD_DEFAULTS } from "@eternal-forest/shared";
import { prisma } from "./lib/prisma.js";

async function seed() {
  await prisma.setting.upsert({
    where: { key: "automod" },
    update: {},
    create: { key: "automod", value: AUTOMOD_DEFAULTS }
  });
  await prisma.setting.upsert({
    where: { key: "discord" },
    update: {},
    create: {
      key: "discord",
      value: {
        ticketsCategory: "",
        logsChannel: "",
        giveawaysChannel: "",
        eventsChannel: "",
        statusChannel: "",
        chatChannel: "",
        welcomeChannel: "",
        welcomeMessage: "Witaj {user} na Eternal Forest."
      }
    }
  });

  const ranks = [
    { mcRank: "GRACZ", discordRole: "Gracz", color: "#7d9b84", priority: 0 },
    { mcRank: "VIP", discordRole: "VIP", color: "#c9a227", priority: 10 },
    { mcRank: "SVIP", discordRole: "SVIP", color: "#58b46f", priority: 20 },
    { mcRank: "MVP", discordRole: "MVP", color: "#7ea8ff", priority: 30 },
    { mcRank: "HELPER", discordRole: "Helper", color: "#8fd19f", priority: 60 },
    { mcRank: "MOD", discordRole: "Moderator", color: "#e6d48a", priority: 70 },
    { mcRank: "ADMIN", discordRole: "Admin", color: "#e0a0a0", priority: 80 },
    { mcRank: "TECHNIK", discordRole: "Technik", color: "#6ec6d9", priority: 90 },
    { mcRank: "OWNER", discordRole: "Właściciel", color: "#ffc14a", priority: 100 }
  ];
  for (const rank of ranks) {
    await prisma.rankMapping.upsert({
      where: { mcRank: rank.mcRank },
      update: rank,
      create: rank
    });
  }

  const products = [
    {
      slug: "vip",
      name: "VIP",
      description: "Ranga VIP na 30 dni",
      price: 19.99,
      category: "VIP",
      mcCommand: "lp user {player} parent addtemp vip 30d"
    },
    {
      slug: "svip",
      name: "SVIP",
      description: "Ranga SVIP na 30 dni",
      price: 34.99,
      category: "SVIP",
      mcCommand: "lp user {player} parent addtemp svip 30d"
    },
    {
      slug: "mvp",
      name: "MVP",
      description: "Ranga MVP na 30 dni",
      price: 49.99,
      category: "MVP",
      mcCommand: "lp user {player} parent addtemp mvp 30d"
    },
    {
      slug: "keys",
      name: "Klucze",
      description: "3 klucze do skrzynek",
      price: 9.99,
      category: "Klucze",
      mcCommand: "crates give {player} vote 3"
    },
    {
      slug: "coins",
      name: "Monety",
      description: "5000 monet na serwerze",
      price: 14.99,
      category: "Monety",
      mcCommand: "eco give {player} 5000"
    }
  ];
  for (const product of products) {
    await prisma.product.upsert({
      where: { slug: product.slug },
      update: product,
      create: product
    });
  }

  await prisma.reward.upsert({
    where: { id: "welcome-link" },
    update: {},
    create: {
      id: "welcome-link",
      name: "Powitanie za połączenie",
      description: "Nagroda za pierwsze połączenie Discord ↔ Minecraft",
      requirement: "link",
      mcCommand: "give {player} diamond 8",
      active: true
    }
  });

  console.log("Seed zakończony.");
}

seed()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
