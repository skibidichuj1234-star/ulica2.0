import {
  Client,
  GatewayIntentBits,
  Collection,
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType
} from "discord.js";
import dotenv from "dotenv";
dotenv.config();

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMessageReactions
  ]
});

client.commands = new Collection();

// ===== Komenda embed =====
client.commands.set("embed", {
  data: new SlashCommandBuilder()
    .setName("embed")
    .setDescription("Tworzy własny embed")
    .addStringOption(option =>
      option.setName("tytul").setDescription("Tytuł embeda").setRequired(true))
    .addStringOption(option =>
      option.setName("opis").setDescription("Opis embeda").setRequired(true))
    .addStringOption(option =>
      option.setName("kolor").setDescription("Kolor HEX (np. #ff0000)").setRequired(false)),
  async execute(interaction) {
    const tytul = interaction.options.getString("tytul");
    const opis = interaction.options.getString("opis");
    const kolor = interaction.options.getString("kolor") || "#00ffcc";

    const embed = new EmbedBuilder()
      .setAuthor({ name: "Ulica 2.0" })
      .setTitle(tytul)
      .setDescription(opis)
      .setColor(kolor)
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  }
});

// ===== Komenda giveaway =====
const giveaways = new Map();

function parseTime(input) {
  const match = input.match(/(\d+)([dhm])/);
  if (!match) return null;
  const value = parseInt(match[1]);
  const unit = match[2];
  switch (unit) {
    case "d": return value * 24 * 60 * 60 * 1000;
    case "h": return value * 60 * 60 * 1000;
    case "m": return value * 60 * 1000;
    default: return null;
  }
}

function formatRemaining(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const d = Math.floor(totalSeconds / 86400);
  const h = Math.floor((totalSeconds % 86400) / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return `${d > 0 ? `${d}d ` : ""}${h > 0 ? `${h}h ` : ""}${m > 0 ? `${m}m ` : ""}${s}s`;
}

client.commands.set("giveaway", {
  data: new SlashCommandBuilder()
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
  async execute(interaction) {
    if (interaction.options.getSubcommand() === "start") {
      const czasInput = interaction.options.getString("czas");
      const nagroda = interaction.options.getString("nagroda");
      const opis = interaction.options.getString("opis") || "Brak dodatkowych informacji.";
      const czas = parseTime(czasInput);

      if (!czas) {
        await interaction.reply({ content: "❌ Podaj poprawny czas (np. 10m, 2h, 1d).", ephemeral: true });
        return;
      }

      const endTime = Date.now() + czas;
      const embed = new EmbedBuilder()
        .setTitle("🎉 Giveaway!")
        .setDescription(`**Nagroda:** ${nagroda}\n\n${opis}`)
        .setColor("#FFD700")
        .setFooter({ text: "Ulica 2.0" })
        .addFields({ name: "⏳ Pozostały czas", value: formatRemaining(czas), inline: true })
        .setTimestamp();

      const joinButton = new ButtonBuilder()
        .setCustomId("join_giveaway")
        .setLabel("🎉 Dołącz")
        .setStyle(ButtonStyle.Success);

      const row = new ActionRowBuilder().addComponents(joinButton);
      const msg = await interaction.reply({ embeds: [embed], components: [row], fetchReply: true });
      giveaways.set(msg.id, { nagroda, opis, uczestnicy: [], endTime });

      const collector = msg.createMessageComponentCollector({
        componentType: ComponentType.Button,
        time: czas
      });

      collector.on("collect", async btnInteraction => {
        if (btnInteraction.customId === "join_giveaway") {
          const gw = giveaways.get(msg.id);
          if (!gw.uczestnicy.includes(btnInteraction.user.id)) {
            gw.uczestnicy.push(btnInteraction.user.id);
            await btnInteraction.reply({ content: `✅ Dołączyłeś do giveawayu o **${nagroda}**!`, ephemeral: true });
          } else {
            await btnInteraction.reply({ content: "⚠️ Już dołączyłeś do tego giveawayu.", ephemeral: true });
          }
        }
      });

      const interval = setInterval(async () => {
        const gw = giveaways.get(msg.id);
        if (!gw) return clearInterval(interval);
        const remaining = gw.endTime - Date.now();
        if (remaining <= 0) return;
        const updatedEmbed = new EmbedBuilder()
          .setTitle("🎉 Giveaway!")
          .setDescription(`**Nagroda:** ${nagroda}\n\n${opis}`)
          .setColor("#FFD700")
          .setFooter({ text: "Ulica 2.0" })
          .addFields({ name: "⏳ Pozostały czas", value: formatRemaining(remaining), inline: true })
          .setTimestamp();
        await msg.edit({ embeds: [updatedEmbed], components: [row] });
      }, 30 * 1000);

      collector.on("end", async () => {
        clearInterval(interval);
        const gw = giveaways.get(msg.id);
        if (!gw || gw.uczestnicy.length === 0) {
          await interaction.followUp("❌ Nikt nie wziął udziału w giveawayu.");
          return;
        }
        const winner = gw.uczestnicy[Math.floor(Math.random() * gw.uczestnicy.length)];
        await interaction.followUp(`🎉 Gratulacje <@${winner}>! Wygrałeś **${nagroda}**`);
        giveaways.delete(msg.id);
      });
    }

    if (interaction.options.getSubcommand() === "list") {
      let uczestnicyText = "";
      giveaways.forEach(gw => {
        uczestnicyText += `🎁 **${gw.nagroda}**\n👥 ${gw.uczestnicy.map(u => `<@${u}>`).join(", ") || "Brak uczestników"}\n\n`;
      });
      await interaction.reply(uczestnicyText || "Nie ma aktywnych giveawayów.");
    }
  }
});

client.on("ready", () => {
  console.log(`✅ Zalogowano jako ${client.user.tag}`);
});

client.on("interactionCreate", async interaction => {
  if (!interaction.isChatInputCommand()) return;
  const command = client.commands.get(interaction.commandName);
  if (!command) return;
  try {
    await command.execute(interaction, client);
  } catch (error) {
    console.error(error);
    await interaction.reply({ content: "❌ Wystąpił błąd podczas wykonywania komendy.", ephemeral: true });
  }
});

client.login(process.env.DISCORD_TOKEN);
