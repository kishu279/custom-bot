import { Telegraf } from "telegraf";


// Check for required environment variables
const BOT_TOKEN = process.env.BOT_TOKEN;
if (!BOT_TOKEN) {
  console.error("❌ BOT_TOKEN is not set in environment variables");
  console.error("Please create a .env file with BOT_TOKEN=your_bot_token");
  process.exit(1);
}

if (!process.env.DATABASE_URL) {
  console.error("❌ DATABASE_URL is not set in environment variables");
  console.error(
    "Please create a .env file with DATABASE_URL=your_database_url"
  );
  process.exit(1);
}

const bot = new Telegraf(BOT_TOKEN);

// type for user expense state
type userExpenseStateType = {
  step: "awaiting_commodity" | "awaiting_amount" | "awaiting_date" | "done";
  data: {
    name?: string;
    amount?: number;
    date?: Date;
  };
};

// get the user expense states
const userExpenseStates = new Map<number | bigint, userExpenseStateType>();

function main() {
  try {
    bot.start((ctx) => {
      return ctx.reply(`Hello, ${ctx.update.message.from.first_name}`);
    });

    // command handlers
    bot.command("help", (ctx) => {
      ctx.reply(
        "📝 Available commands:\n" +
          "/start - Register and start using the bot\n" +
          "/help - Show this help message\n" +
          "/set - Add a new expense\n" +
          "/get - View all your expenses\n\n" +
          "💡 Tip: Use /start first if you're new, then /set to add expenses!"
      );
    });

    bot.command("start", async (ctx) => {
      try {
        const userId = ctx.from.id;
        const name = ctx.from.first_name;
        const email = ctx.from.username
          ? `${ctx.from.username}@telegram.local`
          : undefined;

        console.log(
          `Attempting to register user: ${userId}, name: ${name}, email: ${email}`
        );

        await ctx.reply(`Welcome, ${name}!`);
        await ctx.reply(`Your user ID is ${userId}`);

        const user = await signInUser(userId, name, email);

        if (user) {
          await ctx.reply(
            "✅ You've been registered successfully! You can now use /set to add expenses and /get to view them."
          );
        } else {
          await ctx.reply(
            "❌ Registration failed. Please try again or contact support."
          );
        }
      } catch (error) {
        console.error("Error during user registration:", error);

        // Provide more specific error messages
        let errorMessage = "❌ There was an error registering your account.";

        if (error instanceof Error) {
          if (
            error.message.includes("connect") ||
            error.message.includes("ECONNREFUSED")
          ) {
            errorMessage +=
              " Database connection failed. Please try again later.";
          } else if (error.message.includes("unique constraint")) {
            errorMessage += " Account already exists.";
          } else {
            errorMessage += ` Error: ${error.message}`;
          }
        }

        await ctx.reply(errorMessage);
      }
    });

    bot.command("set", async (ctx) => {
      try {
        // get the user id
        const userId = ctx.from.id;

        // Check if user exists in database
        const userExists = await checkUserExists(userId);
        if (!userExists) {
          ctx.reply(
            "❌ You need to register first! Please use /start command to register."
          );
          return;
        }

        userExpenseStates.set(userId, {
          step: "awaiting_commodity",
          data: {},
        });

        ctx.reply("Please enter the commodity name:");
        ctx.reply("Example: apple");
      } catch (error) {
        console.error("Error in set command:", error);
        ctx.reply("❌ There was an error. Please try again later.");
      }
    });

    bot.command("get", async (ctx) => {
      try {
        const userId = ctx.from.id;

        // Check if user exists in database
        const userExists = await checkUserExists(userId);
        if (!userExists) {
          ctx.reply(
            "❌ You need to register first! Please use /start command to register."
          );
          return;
        }

        const expenses = await getUserExpense(userId);

        if (expenses.length === 0) {
          ctx.reply("No expenses found. Use /set to add your first expense!");
          return;
        }

        let message = "📊 Your Expenses:\n\n";
        expenses.forEach((expense, index) => {
          const date = new Date(expense.date).toLocaleDateString();
          message += `${index + 1}. 🛒 ${expense.commodity}\n`;
          message += `   💰 Amount: $${expense.amount}\n`;
          message += `   📅 Date: ${date}\n\n`;
        });

        // Calculate total
        const total = expenses.reduce(
          (sum, expense) => sum + expense.amount,
          0
        );
        message += `💵 Total Expenses: $${total.toFixed(2)}`;

        ctx.reply(message);
      } catch (error) {
        console.error("Error fetching expenses:", error);
        ctx.reply(
          "Sorry, there was an error retrieving your expenses. Please try again later."
        );
      }
    });

    // other methods
    bot.on("message", async (ctx) => {
      if (ctx.text) {
        const userId = ctx.from.id;
        let userState: userExpenseStateType;

        if (!userExpenseStates.has(userId) || ctx.text.startsWith("/")) {
          return;
        } else {
          userState = userExpenseStates.get(userId)!;
        }

        if (userState.step === "awaiting_commodity") {
          const text = ctx.text.toLowerCase();
          userExpenseStates.set(userId, {
            data: { ...userState.data, name: text },
            step: "awaiting_amount",
          });

          console.log(userExpenseStates.get(userId));

          ctx.reply("Please enter the amount spent:");
          ctx.reply("Example: 100.50");
        } else if (userState.step === "awaiting_amount") {
          const amount = parseFloat(ctx.text);

          if (isNaN(amount) || amount <= 0) {
            ctx.reply(
              "❌ Please enter a valid positive number for the amount."
            );
            return;
          }

          userExpenseStates.set(userId, {
            data: { ...userState.data, amount: amount },
            step: "awaiting_date",
          });

          console.log(userExpenseStates.get(userId));

          ctx.reply("Please enter the date (YYYY-MM-DD format):");
          ctx.reply(
            "Example: 2024-01-15 or just press any key to use today's date"
          );
        } else if (userState.step === "awaiting_date") {
          let date: Date;

          if (isNaN(Date.parse(ctx.text))) {
            date = new Date(); // use current date
            ctx.reply("⚠️ Invalid date format, using current date instead.");
          } else {
            date = new Date(ctx.text);
          }

          userExpenseStates.set(userId, {
            data: { ...userState.data, date: date },
            step: "done",
          });
          console.log(userExpenseStates.get(userId));

          // save to db
          const expense = await insertUserExpense(
            userId,
            userState.data.amount!,
            userState.data.name!,
            date
          );

          userExpenseStates.delete(userId); // clear the state

          if (expense) {
            ctx.reply(
              "✅ Expense recorded successfully! Use /get to view all your expenses."
            );
          } else {
            ctx.reply("❌ Failed to record expense. Please try again.");
          }
        }
      }
    });

    // bot.on("photo", async (ctx) => {
    //   const photos = ctx.message.photo;

    //   // getting photos
    //   const highResPhoto = photos[photos.length - 1];
    //   console.log("High resolution photo size:", highResPhoto!.file_size);

    //   const fileLink = await getPhoto(highResPhoto!.file_id);

    //   ctx.sendMessage(fileLink);
    // });

    // launch bot

    console.log("Bot started");
    bot.launch();
  } catch (error) {
    console.error("Error starting bot:", error);
  }
}

main();

// async function getPhoto(fileId: string) {
//   try {
//     const fileLink = await bot.telegram.getFileLink(fileId);

//     console.log("Image URL:", fileLink.href);

//     return Promise.resolve(fileLink.href);
//   } catch (error) {
//     console.error("Error getting file link:", error);
//     return Promise.resolve("");
//   }
// }
