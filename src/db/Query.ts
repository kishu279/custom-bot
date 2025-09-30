import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const signInUser = async (
  userId: bigint | number,
  name: string,
  email?: string
) => {
  try {
    let user = await prisma.user.findUnique({
      where: { telegramUserId: userId },
    });

    if (!user) {
      user = await prisma.user.create({
        data: {
          telegramUserId: userId,
          name: name,
          email: email,
        },
      });
    }

    return user;
  } catch (error) {
    console.error("Error signing in user:", error);
    throw error;
  }
};

const insertUserExpense = async (
  userId: bigint,
  amount: number,
  commodity: string,
  date: Date
) => {
  try {
    const user = await prisma.user.findUnique({
      where: { telegramUserId: userId },
    });

    if (!user) {
      throw new Error("User not found");
    }

    const expense = await prisma.expense.create({
      data: {
        commodity,
        amount,
        date,
        userId: userId,
      },
    });

    return expense;
  } catch (error) {
    console.error("Error inserting expense:", error);
    throw error;
  }
};

const getUserExpense = async (userId: bigint | number) => {
  try {
    const expenses = await prisma.expense.findMany({
      where: { userId: userId },
    });

    return expenses;
  } catch (error) {
    console.error("Error fetching expenses:", error);
    throw error;
  }
};

const checkUserExists = async (userId: bigint | number) => {
  try {
    const user = await prisma.user.findUnique({
      where: { telegramUserId: userId },
    });

    return !!user;
  } catch (error) {
    console.error("Error checking user:", error);
    throw error;
  }
};

export { signInUser, insertUserExpense, getUserExpense, checkUserExists };
