import { Telegraf } from "telegraf";

const BOT_TOKEN = process.env.BOT_TOKEN;
const bot = new Telegraf(BOT_TOKEN!);

async function getPhoto(fileId: string) {
  try {
    const fileLink = await bot.telegram.getFileLink(fileId);

    console.log("Image URL:", fileLink.href);

    return Promise.resolve(fileLink.href);
  } catch (error) {
    console.error("Error getting file link:", error);
    return Promise.resolve("");
  }
}

function main() {
  try {
    bot.start((ctx) => {
      return ctx.reply(`Hello, ${ctx.update.message.from.first_name}`);
    });

    // other methods
    bot.on("text", (ctx) => {
      // getting message
      if ("text" in ctx.message) {
        console.log(ctx.message.text);
      } else {
        console.log("Not a text message:", ctx.message);
      }
    });

    bot.on("photo", async (ctx) => {
      const photos = ctx.message.photo;

      // getting photos
      const highResPhoto = photos[photos.length - 1];
      console.log("High resolution photo size:", highResPhoto!.file_size);

      const fileLink = await getPhoto(highResPhoto!.file_id);

      ctx.sendMessage(fileLink);
    });

    // launch bot
    console.log("Bot started");
    bot.launch();
  } catch (error) {
    console.error("Error starting bot:", error);
  }
}

main();
