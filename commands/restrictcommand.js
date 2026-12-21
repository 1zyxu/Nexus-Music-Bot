const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags, ChannelType } = require('discord.js');
const { getCommandRestrictions, saveCommandRestrictions } = require('../helpers/djSettings');
module.exports = {
    data: new SlashCommandBuilder().setName('restrictcommand')
        .setDescription('Toggle an allowed channel for a command. Removing the last channel restores access everywhere.')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addStringOption(o => o.setName('command').setDescription('Command name').setRequired(true).setAutocomplete(true))
        .addChannelOption(o => o.setName('channel').setDescription('Text or voice channel').setRequired(true)
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildVoice)),
    autocomplete(i) {
        const query = i.options.getFocused().replace(/^\//,'').toLowerCase();
        return i.respond([...i.client.commands.keys()].filter(n => n !== 'restrictcommand' && n.startsWith(query))
            .slice(0,25).map(value => ({name:value,value})));
    },
    async execute(i) {
        const reply = content => i.reply({content, flags: MessageFlags.Ephemeral});
        if (!i.member.permissions.has(PermissionFlagsBits.ManageGuild)) return reply('Manage Server is required.');
        const name = i.options.getString('command').trim().replace(/^\//,'').toLowerCase();
        if (!i.client.commands.has(name) || name === 'restrictcommand') return reply('Select another command from the suggestions.');
        const channel = i.options.getChannel('channel');
        const rules = getCommandRestrictions(i.guild.id);
        const ids = new Set(rules[name] || []);
        if (ids.has(channel.id)) ids.delete(channel.id);
        else ids.add(channel.id);
        if (ids.size) rules[name] = [...ids];
        else delete rules[name];
        if (!saveCommandRestrictions(i.guild.id, rules)) return reply('Could not save channel settings.');
        return reply(ids.size ? `**/${name}** is available in ${ids.size} channel(s). ${channel} is now ${ids.has(channel.id) ? 'allowed' : 'excluded'}.`
            : `**/${name}** is available in all channels again.`);
    }
};
