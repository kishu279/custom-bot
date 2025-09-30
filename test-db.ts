import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function testConnection() {
  try {
    console.log("Testing database connection...");

    // Test connection
    await prisma.$connect();
    console.log("✅ Database connected successfully!");

    // Test if we can query the database
    const userCount = await prisma.user.count();
    console.log(`📊 Current user count: ${userCount}`);

    await prisma.$disconnect();
    console.log("✅ Database disconnected successfully!");
  } catch (error) {
    console.error("❌ Database connection failed:", error);

    if (error instanceof Error) {
      if (
        error.message.includes("connect") ||
        error.message.includes("ECONNREFUSED")
      ) {
        console.error("💡 Please check your DATABASE_URL in the .env file");
      } else if (error.message.includes("authentication")) {
        console.error(
          "💡 Database authentication failed. Check your credentials."
        );
      } else {
        console.error("💡 Full error:", error.message);
      }
    }

    process.exit(1);
  }
}

testConnection();
