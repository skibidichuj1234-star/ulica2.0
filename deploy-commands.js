import { REST, Routes, SlashCommandBuilder } from "discord.js";
import dotenv from "dotenv";
dotenv.config();

const commands = [
  new SlashCommandBuilder()
    .setName("embed")
    .setDescription("Tworzy własny embed")
    .addStringOption(option =>
      option.setName("tytul").setDescription("Tytuł embeda").setRequired(true))
    .addStringOption(option =>
      option.setName("opis").setDescription("Opis embeda").setRequired(true))
    .addStringOption(option =>
      option.setName("kolor").setDescription("Kolor HEX (np. #ff0000)").setRequired(false)),

  new SlashCommandBuilder()
    .setName("giveaway")
    .setDescription("System giveawayów")
    .addSubcommand(sub =>
      sub.setName("start")
        .setDescription("Rozpocznij giveaway")
        .addStringOption(opt =>
          opt.setName("czas").setDescription("Czas trwania (np. 10m, 2h, 1d)").setRequired(true))
        .addStringOption(opt =>
          opt.setName("nagroda").setDescription("Nagroda").setRequired(true))
        .addStringOption(opt =>
          opt.setName("opis").setDescription("Dodatkowy opis giveawayu").setRequired(false)))
    .addSubcommand(sub =>
      sub.setName("list").setDescription("Lista uczestników giveawayu")),
].map(c => c.toJSON());

const rest = new REST({ version: "10" }).setToken(process.env.DISCORD_TOKEN);

try {
  console.log("🔄 Odświeżanie komend aplikacji...");
  await rest.put(
    Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID),
    { body: commands },
  );
  console.log("✅ Pomyślnie załadowano komendy!");
} catch (error) {
  console.error(error);
}
