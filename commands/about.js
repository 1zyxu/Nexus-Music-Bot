const { 
  SlashCommandBuilder, 
  ContainerBuilder, 
  TextDisplayBuilder,
  SeparatorBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
  MessageFlags,
  SeparatorSpacingSize
} = require("discord.js");

const emojis = require('../emojis.json');

module.exports = {
  data: new SlashCommandBuilder()
    .setName("about")
    .setDescription("Shows information about Nexus Music"),
  
  async execute(interaction) {
    const client = interaction.client;
    const container = new ContainerBuilder();

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# <:music:1440604945270177906> Nexus!`
      )
    );

    container.addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
    );

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `**Nexus Music** - A powerful Discord music bot designed to bring high-quality music streaming to your server. Enjoy seamless playback, custom playlists, and a rich set of features to enhance your listening experience.`
      )
    );

    container.addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
    );

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `**Key Features**\n> ${emojis.dots} High-quality music streaming\n> ${emojis.dots} Custom playlists & favorites\n> ${emojis.dots} ~~Advanced audio filters~~\n> ${emojis.dots} Queue management\n> ${emojis.dots} Lyrics support\n> ${emojis.dots} Spotify integration`
      )
    );

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `**Built With**\n> ${emojis.dots} Without brains`
      )
    );

    container.addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
    );

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `**Join Our Community**\n<a:wave:1440605137952444426> https://discord.gg/atomicindia`
      )
    );

    container.addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
    );

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `### ${emojis.connection} Extra Voice Quality\n\n` +
        `Nexus streams at maximum Lavalink quality. For **extra stereo clarity on your end**, patch your Discord client:\n\n` +
        `> ${emojis.dots} **Windows** — [LOOF-sys Voice Patcher](https://github.com/LOOF-sys/Discord-Voice-Patcher)\n` +
        `> ${emojis.dots} **Win / macOS / Linux** — [ProdHallow Stereo Patcher](https://github.com/ProdHallow/Discord-Stereo-Windows-MacOS-Linux)\n` +
        `> ${emojis.dots} **Vencord mod** — [Stereo Plugin](https://github.com/1luvkeezy/stereo-vencord)\n` +
        `> ${emojis.dots} **macOS** — [Swift App](https://codeberg.org/DiscordStereoPatcher/DiscordStereoPatcher-macOS-SwiftApp)\n\n` +
        `-# Client-side patches — each listener installs on their own machine.`
      )
    );

    container.addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
    );

    container.addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setURL(`https://discord.com/api/oauth2/authorize?client_id=${client.user.id}&permissions=303600576574&scope=bot%20applications.commands`)
          .setLabel(`Invite Bot`)
          .setStyle(ButtonStyle.Link),
        new ButtonBuilder()
          .setURL(`https://discord.gg/atomicindia`)
          .setLabel(`Support Server`)
          .setStyle(ButtonStyle.Link),
        new ButtonBuilder()
          .setURL('https://www.youtube.com/watch?v=0UJ0Gn4EtRo')
          .setLabel('Voice Tutorial')
          .setStyle(ButtonStyle.Link)
      )
    );

    await interaction.reply({
      components: [container],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
    });
  }
};

