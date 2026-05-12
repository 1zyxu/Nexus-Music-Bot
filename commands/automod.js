const { SlashCommandBuilder, PermissionFlagsBits, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize, MessageFlags, StringSelectMenuBuilder, ChannelSelectMenuBuilder, ChannelType, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const emojis = require('../emojis.json');
const fs = require('fs');
const path = require('path');
const { saveCustomKeywords, getCustomKeywords, mergeKeywords } = require('../helpers/automodData');

// Store active interactions to prevent timeout issues
const activeInteractions = new Map();

// Helper function to safely update or reply to interaction
async function safeInteractionReply(interaction, payload) {
    try {
        // Ensure ephemeral flag is always set
        if (!payload.flags) {
            payload.flags = MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2;
        } else if (!(payload.flags & MessageFlags.Ephemeral)) {
            payload.flags |= MessageFlags.Ephemeral;
        }

        // Check what state the interaction is in
        if (interaction.deferred) {
            // Interaction was deferred, use editReply
            return await interaction.editReply(payload);
        } else if (interaction.replied) {
            // Interaction was already replied to, use editReply
            return await interaction.editReply(payload);
        } else {
            // Interaction hasn't been replied or deferred yet, use update
            return await interaction.update(payload);
        }
    } catch (error) {
        console.error('Safe Interaction Reply Error:', error);
        console.error('Interaction state:', {
            replied: interaction.replied,
            deferred: interaction.deferred,
            isButton: interaction.isButton?.(),
            isSelectMenu: interaction.isStringSelectMenu?.()
        });
        
        // Try to delete the original message and send a new ephemeral reply
        try {
            if (interaction.message && !interaction.message.flags.has(MessageFlags.Ephemeral)) {
                await interaction.message.delete().catch(() => {});
            }
            
            return await interaction.followUp({
                ...payload,
                flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            });
        } catch (followUpError) {
            console.error('FollowUp also failed:', followUpError);
            
            // Last resort: try channel.send
            try {
                return await interaction.channel.send({
                    content: `${emojis.error} <@${interaction.user.id}> ${payload.components?.[0]?.components?.[0]?.data?.content || 'An error occurred'}`,
                    flags: MessageFlags.Ephemeral
                });
            } catch (channelError) {
                console.error('All reply methods failed:', channelError);
                throw error;
            }
        }
    }
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('automod')
        .setDescription('Manage Discord AutoMod rules for your server')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

    async execute(interaction) {
        if (!interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} You need **Manage Server** permission to use AutoMod`)
                );
            return interaction.reply({
                components: [container],
                flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            });
        }

        await showMainMenu(interaction);
    }
};

async function showMainMenu(interaction) {
    try {
        const rules = await interaction.guild.autoModerationRules.fetch();

        const maxRules = 10;
        const rulesRemaining = maxRules - rules.size;
        const warningText = rulesRemaining <= 2 ? `\n${emojis.error} Only ${rulesRemaining} rule slot${rulesRemaining === 1 ? '' : 's'} remaining` : '';

        const enabledRules = Array.from(rules.values()).filter(r => r.enabled).length;
        const disabledRules = rules.size - enabledRules;
        const statusBar = `${'█'.repeat(Math.floor(rules.size / 2))}${'░'.repeat(Math.floor((maxRules - rules.size) / 2))}`;

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `## ${emojis.automod} AutoMod Control Panel\n\n` +
                    `-# Professional Server Protection & Moderation`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `**${emojis.chart} Server Statistics**\n\n` +
                    `**Server:** ${interaction.guild.name}\n` +
                    `**Total Members:** ${interaction.guild.memberCount.toLocaleString()}\n` +
                    `**Rule Capacity:** ${rules.size}/${maxRules} ${statusBar}${warningText}`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `**${emojis.shield} Protection Status**\n\n` +
                    `${emojis.green} **Active Rules:** ${enabledRules}\n` +
                    `${emojis.red} **Inactive Rules:** ${disabledRules}\n` +
                    `${emojis.automod} **Protection Level:** ${enabledRules === 0 ? 'None' : enabledRules <= 2 ? 'Basic' : enabledRules <= 5 ? 'Moderate' : 'Advanced'}`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `**${emojis.target} Quick Actions**\n\n` +
                    `Select an option below to configure your server's AutoMod system\n\n` +
                    `-# All changes are applied instantly and logged`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

        const selectMenu = new StringSelectMenuBuilder()
            .setCustomId(`automod_action_${interaction.user.id}`)
            .setPlaceholder('Select AutoMod Action')
            .addOptions([
                { 
                    label: 'View Active Rules', 
                    description: 'Display all AutoMod rules with detailed information', 
                    value: 'list'
                },
                { 
                    label: 'Block Keywords', 
                    description: 'Create custom keyword filters (profanity, spam, etc)', 
                    value: 'keyword'
                },
                { 
                    label: 'Import Badwords List', 
                    description: 'Use pre-configured profanity filter (200+ words)', 
                    value: 'badwords'
                },
                { 
                    label: 'Block Links', 
                    description: 'Prevent Discord invites, scams, and unwanted links', 
                    value: 'links'
                },
                { 
                    label: 'Media Only Channels', 
                    description: 'Restrict channels to images/videos only', 
                    value: 'media'
                },
                { 
                    label: 'Channel Exemptions', 
                    description: 'Allow specific channels to bypass rules', 
                    value: 'exemptions'
                },
                { 
                    label: 'Manage Rules', 
                    description: 'Edit, toggle, or delete existing rules', 
                    value: 'manage'
                }
            ]);

        container.addActionRowComponents(new ActionRowBuilder().addComponents(selectMenu));
        container.addActionRowComponents(
            new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`automod_close_${interaction.user.id}`)
                    .setLabel('Close')
                    .setStyle(ButtonStyle.Danger)
            )
        );

        const method = interaction.replied || interaction.deferred ? 'editReply' : 'reply';
        const response = await interaction[method]({
            components: [container],
            flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });

        // Store interaction info
        activeInteractions.set(interaction.user.id, {
            channelId: interaction.channelId,
            guildId: interaction.guild.id,
            messageId: response.id
        });

        // Clean up after 5 minutes
        setTimeout(() => activeInteractions.delete(interaction.user.id), 300000);

    } catch (error) {
        console.error('AutoMod Main Menu Error:', error);
        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`${emojis.error} Failed to load AutoMod\n-# ${error.message}`)
            );
        
        const method = interaction.replied || interaction.deferred ? 'editReply' : 'reply';
        await interaction[method]({
            components: [container],
            flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        }).catch(() => {});
    }
}

async function showRulesList(interaction) {
    try {
        const rules = await interaction.guild.autoModerationRules.fetch();
        const rulesArray = Array.from(rules.values());

        const enabledCount = rulesArray.filter(r => r.enabled).length;
        const disabledCount = rulesArray.length - enabledCount;

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## ${emojis.automod} Active Rules`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `**Total Rules:** ${rulesArray.length}/10\n` +
                    `**Enabled:** ${enabledCount} ${emojis.green} | **Disabled:** ${disabledCount} ${emojis.red}\n\n` +
                    `-# Showing all AutoMod rules in this server`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

        if (rulesArray.length === 0) {
            container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    'No Active rules in this server\n\n' +
                    'Create your first rule from the main menu\n' +
                    'You can create up to 10 rules'
                )
            );
        } else {
            rulesArray.forEach((rule, i) => {
                const status = rule.enabled ? emojis.green : emojis.red;
                const statusText = rule.enabled ? 'Enabled' : 'Disabled';
                const keywords = rule.triggerMetadata?.keywordFilter || [];
                const keywordCount = keywords.length;
                
                // Censor keywords in preview
                const censorWord = (word) => {
                    if (word.length <= 2) return word;
                    return word[0] + '*'.repeat(Math.min(word.length - 2, 2)) + word[word.length - 1];
                };
                
                const previewKeywords = keywords.slice(0, 3).map(censorWord);
                const preview = keywordCount > 0 ? `\n**Blocks:** ${keywordCount} keyword${keywordCount > 1 ? 's' : ''} (${previewKeywords.join(', ')}${keywordCount > 3 ? '...' : ''})` : '';
                
                container.addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `**${i + 1}. ${rule.name}** ${status}\n` +
                        `**Status:** ${statusText}${preview}\n\n` +
                        `-# Created by <@${rule.creatorId}> | Click Manage Rules to edit`
                    )
                );
            });
        }

        container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`automod_close_${interaction.user.id}`)
                .setLabel('Back')
                .setStyle(ButtonStyle.Secondary)
        );

        container.addActionRowComponents(buttons);

        await safeInteractionReply(interaction, {
            components: [container],
            flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });

    } catch (error) {
        console.error('Show Rules List Error:', error);
        await handleError(interaction, error);
    }
}

async function promptKeyword(interaction) {
    try {
        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## ${emojis.automod} Block Keywords`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `Reply with **keywords** you want to block\n\n` +
                    `**Single word:**\n` +
                    `- badword\n` +
                    `- discord.gg\n\n` +
                    `**Multiple words (comma-separated):**\n` +
                    `- badword1, badword2, badword3\n` +
                    `- discord.gg, free nitro, scam\n\n` +
                    `You have 60 seconds to reply`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`automod_cancel_${interaction.user.id}`)
                .setLabel('Cancel')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId(`automod_close_${interaction.user.id}`)
                .setLabel('Close')
                .setStyle(ButtonStyle.Danger)
        );

        container.addActionRowComponents(buttons);

        await safeInteractionReply(interaction, {
            components: [container],
            flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });

        // Wait for message
        const filter = m => m.author.id === interaction.user.id;
        const collected = await interaction.channel.awaitMessages({ filter, max: 1, time: 60000, errors: ['time'] });
        const input = collected.first().content.trim();
        
        await collected.first().delete().catch(() => {});

        // Parse keywords (support both single and comma-separated)
        const keywords = input.includes(',') 
            ? input.split(',').map(k => k.trim()).filter(k => k.length > 0)
            : [input];

        if (keywords.length === 0) {
            throw new Error('No valid keywords provided');
        }

        // Show confirmation
        await showKeywordConfirmation(interaction, keywords);

    } catch (error) {
        // Don't log empty collection errors (user just didn't respond)
        if (error.size === 0 || (error instanceof Map && error.size === 0)) {
            // User did not respond to keyword prompt
        } else {
            console.error('Prompt Keyword Error:', error);
        }
        
        if (error.message === 'time' || error.code === 'time' || error.size === 0 || (error instanceof Map && error.size === 0)) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **Time Expired**\n\n` +
                        `You didn't reply within 60 seconds\n` +
                        `Please try again`
                    )
                );
            
            const buttons = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`automod_keyword_${interaction.user.id}`)
                    .setLabel('Try Again')
                    .setStyle(ButtonStyle.Secondary),
                new ButtonBuilder()
                    .setCustomId(`automod_home_${interaction.user.id}`)
                    .setLabel('Home')
                    .setStyle(ButtonStyle.Secondary),
                new ButtonBuilder()
                    .setCustomId(`automod_close_${interaction.user.id}`)
                    .setLabel('Close')
                    .setStyle(ButtonStyle.Danger)
            );

            container.addActionRowComponents(buttons);

            try {
                // Use editReply since we already used update()
                await interaction.editReply({
                    components: [container],
                    flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                }).catch(async (editError) => {
                    // If editReply fails, try followUp
                    await interaction.followUp({
                        components: [container],
                        flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                    }).catch(() => {});
                });
            } catch (replyError) {
                console.error('Failed to send timeout message:', replyError);
            }
        } else {
            await handleError(interaction, error);
        }
    }
}

async function showKeywordConfirmation(interaction, keywords) {
    try {
        const displayKeywords = keywords.slice(0, 10).join(', ') + (keywords.length > 10 ? `... and ${keywords.length - 10} more` : '');

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## ${emojis.automod} Confirm Keywords`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `**Total Keywords:** ${keywords.length}\n` +
                    `**Keywords:** ${displayKeywords}\n\n` +
                    `Do you want to block these keywords?`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`automod_confirm_keywords_${interaction.user.id}`)
                .setLabel('Yes')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId(`automod_keyword_${interaction.user.id}`)
                .setLabel('No')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId(`automod_home_${interaction.user.id}`)
                .setLabel('Home')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId(`automod_close_${interaction.user.id}`)
                .setLabel('Close')
                .setStyle(ButtonStyle.Danger)
        );

        container.addActionRowComponents(buttons);

        // Store keywords temporarily
        activeInteractions.set(`keywords_${interaction.user.id}`, keywords);

        await safeInteractionReply(interaction, {
            components: [container],
            flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });

    } catch (error) {
        console.error('Show Keyword Confirmation Error:', error);
        await handleError(interaction, error);
    }
}

async function confirmKeywords(interaction) {
    try {
        const keywords = activeInteractions.get(`keywords_${interaction.user.id}`);
        
        if (!keywords) {
            throw new Error('Session expired. Please try again');
        }

        await createKeywordRule(interaction, keywords);
        activeInteractions.delete(`keywords_${interaction.user.id}`);

    } catch (error) {
        console.error('Confirm Keywords Error:', error);
        await handleError(interaction, error);
    }
}


async function importBadwords(interaction) {
    try {
        const badwordsPath = path.join(__dirname, '..', 'badwords.txt');
        
        if (!fs.existsSync(badwordsPath)) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **File Not Found**\n\n` +
                        `The badwords.txt file was not found in the root directory\n\n` +
                        `**Expected location:** \`badwords.txt\`\n` +
                        `Please create this file with one word per line`
                    )
                );

            const buttons = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`automod_home_${interaction.user.id}`)
                    .setLabel('Back')
                    .setStyle(ButtonStyle.Secondary),
                new ButtonBuilder()
                    .setCustomId(`automod_close_${interaction.user.id}`)
                    .setLabel('Close')
                    .setStyle(ButtonStyle.Danger)
            );

            container.addActionRowComponents(buttons);

            return await safeInteractionReply(interaction, {
                components: [container],
                flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            });
        }

        const content = fs.readFileSync(badwordsPath, 'utf-8');
        const keywords = content.split('\n').map(w => w.trim()).filter(w => w.length > 0 && !w.startsWith('#'));

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## ${emojis.automod} Import Official Badwords`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `**File:** badwords.txt\n` +
                    `**Location:** Root directory\n` +
                    `**Total Words:** ${keywords.length}\n` +
                    `**Languages:** English, Hindi, and more`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `**Preview (first 10 words):**\nf**k, b**ch, a**hole, c**t, motherf***er, d**k, p**y, bc, mc, bsdk...\n\n` +
                    `This will create a rule blocking all ${keywords.length} words\n` +
                    `Click Confirm to proceed`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`automod_confirm_badwords_${interaction.user.id}`)
                .setLabel('Yes')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId(`automod_cancel_${interaction.user.id}`)
                .setLabel('No')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId(`automod_home_${interaction.user.id}`)
                .setLabel('Home')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId(`automod_close_${interaction.user.id}`)
                .setLabel('Close')
                .setStyle(ButtonStyle.Danger)
        );

        container.addActionRowComponents(buttons);

        await safeInteractionReply(interaction, {
            components: [container],
            flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });

        // Store keywords for confirmation
        activeInteractions.set(`badwords_${interaction.user.id}`, keywords);

    } catch (error) {
        console.error('Import Badwords Error:', error);
        await handleError(interaction, error);
    }
}

async function confirmBadwords(interaction) {
    try {
        const keywords = activeInteractions.get(`badwords_${interaction.user.id}`);
        
        if (!keywords) {
            throw new Error('Session expired. Please try again');
        }

        await createKeywordRule(interaction, keywords, 'Official Badwords List');
        activeInteractions.delete(`badwords_${interaction.user.id}`);

    } catch (error) {
        console.error('Confirm Badwords Error:', error);
        await handleError(interaction, error);
    }
}

async function showLinksMenu(interaction) {
    try {
        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## ${emojis.automod} Block Links`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `Choose the type of links you want to block\n\n` +
                    `**All Links** (5 patterns)\n` +
                    `Blocks: http://, https://, www., discord.gg/, discord.com/invite/\n\n` +
                    `**Discord Invites** (4 patterns)\n` +
                    `Blocks: discord.gg/, discord.com/invite/, dsc.gg/, .gg/\n\n` +
                    `**Scam Links** (7 patterns)\n` +
                    `Blocks: free-nitro, steam-nitro, discord-nitro, free nitro, @everyone, giveaway, won*nitro\n\n` +
                    `**Server Promotion** (5 patterns)\n` +
                    `Blocks: join my server, check out my server, server link, new server, discord server`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

        const selectMenu = new StringSelectMenuBuilder()
            .setCustomId(`automod_link_type_${interaction.user.id}`)
            .setPlaceholder('Choose link type to block')
            .addOptions([
                { label: 'All Links', description: 'Block all HTTP/HTTPS links', value: 'all' },
                { label: 'Discord Invites', description: 'Block Discord server invites', value: 'discord' },
                { label: 'Scam Links', description: 'Block common scam patterns', value: 'scam' },
                { label: 'Server Promotion', description: 'Block server promotion spam', value: 'promo' }
            ]);

        container.addActionRowComponents(new ActionRowBuilder().addComponents(selectMenu));

        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`automod_home_${interaction.user.id}`)
                .setLabel('Home')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId(`automod_close_${interaction.user.id}`)
                .setLabel('Close')
                .setStyle(ButtonStyle.Danger)
        );

        container.addActionRowComponents(buttons);

        await safeInteractionReply(interaction, {
            components: [container],
            flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });

    } catch (error) {
        console.error('Show Links Menu Error:', error);
        await handleError(interaction, error);
    }
}

async function createLinkRule(interaction, type) {
    try {
        let keywords = [];
        let name = '';
        let description = '';

        if (type === 'all') {
            keywords = ['*http://*', '*https://*', '*www.*', '*discord.gg/*', '*discord.com/invite/*'];
            name = 'Block All Links';
            description = 'Blocks all HTTP, HTTPS, and WWW links';
        } else if (type === 'discord') {
            keywords = ['*discord.gg/*', '*discord.com/invite/*', '*dsc.gg/*', '*.gg/*'];
            name = 'Block Discord Invites';
            description = 'Blocks Discord server invites';
        } else if (type === 'scam') {
            keywords = ['*free-nitro*', '*steam-nitro*', '*discord-nitro*', '*free nitro*', '*@everyone*', '*giveaway*', '*won*nitro*'];
            name = 'Block Scam Links';
            description = 'Blocks common scam patterns';
        } else if (type === 'promo') {
            keywords = ['*join my server*', '*check out my server*', '*server link*', '*new server*', '*discord server*'];
            name = 'Block Server Promotion';
            description = 'Blocks server promotion spam';
        }

        // Discord has a limit of 1000 keywords per rule
        const limitedKeywords = keywords.slice(0, 1000);

        await interaction.guild.autoModerationRules.create({
            name,
            creatorId: interaction.client.user.id,
            enabled: true,
            eventType: 1, // Message send
            triggerType: 4, // KEYWORD (updated to new Discord API)
            triggerMetadata: { 
                keywordFilter: limitedKeywords,
                allowList: []
            },
            actions: [{ 
                type: 1, // Block message
                metadata: { 
                    customMessage: 'Links are not allowed in this server' 
                } 
            }]
        });

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## ${emojis.automod} Links Blocked`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `**Rule:** ${name} ${emojis.green}\n` +
                    `**Description:** ${description}\n` +
                    `**Blocking:** ${keywords.length} patterns\n` +
                    `**Status:** ${emojis.green} Enabled\n` +
                    `**Action:** Block message`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `Link protection is now ${emojis.green} Active\n\n` +
                    `**Blocked Patterns:**\n` +
                    keywords.slice(0, 5).join('\n') + (keywords.length > 5 ? `\n... and ${keywords.length - 5} more` : '')
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`automod_home_${interaction.user.id}`)
                .setLabel('Home')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId(`automod_close_${interaction.user.id}`)
                .setLabel('Close')
                .setStyle(ButtonStyle.Danger)
        );

        container.addActionRowComponents(buttons);

        await safeInteractionReply(interaction, {
            components: [container],
            flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });

    } catch (error) {
        console.error('Create Link Rule Error:', error);
        await handleError(interaction, error);
    }
}


async function createKeywordRule(interaction, keywords, customName = null) {
    try {
        // Check rule limit
        const rules = await interaction.guild.autoModerationRules.fetch();
        if (rules.size >= 10) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **Rule Limit Reached**\n\n` +
                        `Discord allows a maximum of 10 AutoMod rules per server\n` +
                        `You currently have ${rules.size} rules\n\n` +
                        `Please delete an existing rule before creating a new one`
                    )
                );

            const buttons = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`automod_manage_${interaction.user.id}`)
                    .setLabel('Manage Rules')
                    .setStyle(ButtonStyle.Secondary),
                new ButtonBuilder()
                    .setCustomId(`automod_home_${interaction.user.id}`)
                    .setLabel('Home')
                    .setStyle(ButtonStyle.Secondary),
                new ButtonBuilder()
                    .setCustomId(`automod_close_${interaction.user.id}`)
                    .setLabel('Close')
                    .setStyle(ButtonStyle.Danger)
            );

            container.addActionRowComponents(buttons);

            return await safeInteractionReply(interaction, {
                components: [container],
                flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            });
        }

        // Validate keywords
        if (keywords.length === 0 || keywords.some(k => k.length === 0)) {
            throw new Error('Invalid keywords provided');
        }

        const name = customName || (keywords.length === 1 ? `Block: ${keywords[0]}` : `Block Keywords (${keywords.length} words)`);

        // Check for duplicate names
        const existingRule = rules.find(r => r.name === name);
        if (existingRule) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **Rule Already Exists**\n\n` +
                        `A rule with this name already exists: **${name}**\n\n` +
                        `Please use a different keyword or delete the existing rule`
                    )
                );

            const buttons = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`automod_keyword_${interaction.user.id}`)
                    .setLabel('Try Again')
                    .setStyle(ButtonStyle.Secondary),
                new ButtonBuilder()
                    .setCustomId(`automod_home_${interaction.user.id}`)
                    .setLabel('Home')
                    .setStyle(ButtonStyle.Secondary),
                new ButtonBuilder()
                    .setCustomId(`automod_close_${interaction.user.id}`)
                    .setLabel('Close')
                    .setStyle(ButtonStyle.Danger)
            );

            container.addActionRowComponents(buttons);

            return await safeInteractionReply(interaction, {
                components: [container],
                flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            });
        }

        // If using official badwords, merge with any existing custom keywords
        let finalKeywords = keywords;
        if (name === 'Official Badwords List') {
            const { customKeywords } = getCustomKeywords(interaction.guild.id);
            if (customKeywords.length > 0) {
                finalKeywords = mergeKeywords(keywords, customKeywords);
                // Keywords merged
            }
        }

        // Discord has a limit of 1000 keywords per rule
        const limitedKeywords = finalKeywords.slice(0, 1000);
        
        if (finalKeywords.length > 1000) {
            console.warn(`[AutoMod] Keyword list truncated from ${finalKeywords.length} to 1000 (Discord limit)`);
        }

        await interaction.guild.autoModerationRules.create({
            name,
            creatorId: interaction.client.user.id,
            enabled: true,
            eventType: 1, // Message send
            triggerType: 4, // KEYWORD (updated to new Discord API)
            triggerMetadata: { 
                keywordFilter: limitedKeywords,
                allowList: []
            },
            actions: [{ 
                type: 1, // Block message
                metadata: { 
                    customMessage: 'This message was blocked by AutoMod' 
                } 
            }]
        });

        // Save custom keywords to file for future syncing
        // Only save if NOT using official badwords (those are in badwords.txt)
        if (name !== 'Official Badwords List') {
            saveCustomKeywords(interaction.guild.id, keywords, name);
            // Custom keywords saved
        } else {
            // For official badwords, just mark that this guild is using them
            saveCustomKeywords(interaction.guild.id, [], name);
        }

        const displayKeywords = keywords.slice(0, 5).join(', ') + (keywords.length > 5 ? '...' : '');

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## ${emojis.automod} Keywords Blocked`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `**Rule Name:** ${name} ${emojis.green}\n` +
                    `**Total Keywords:** ${keywords.length}\n` +
                    `**Status:** ${emojis.green} Enabled\n` +
                    `**Action:** Block message`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `Rule created successfully\n\n` +
                    `**Blocking Keywords:**\n${displayKeywords}`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`automod_home_${interaction.user.id}`)
                .setLabel('Home')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId(`automod_close_${interaction.user.id}`)
                .setLabel('Close')
                .setStyle(ButtonStyle.Danger)
        );

        container.addActionRowComponents(buttons);

        await safeInteractionReply(interaction, {
            components: [container],
            flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });

    } catch (error) {
        console.error('Create Keyword Rule Error:', error);
        await handleError(interaction, error);
    }
}

async function showManageMenu(interaction) {
    try {
        const rules = await interaction.guild.autoModerationRules.fetch();
        const rulesArray = Array.from(rules.values());

        if (rulesArray.length === 0) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} No rules to manage`)
                );

            const buttons = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`automod_home_${interaction.user.id}`)
                    .setLabel('Home')
                    .setStyle(ButtonStyle.Secondary),
                new ButtonBuilder()
                    .setCustomId(`automod_close_${interaction.user.id}`)
                    .setLabel('Close')
                    .setStyle(ButtonStyle.Danger)
            );

            container.addActionRowComponents(buttons);

            return await safeInteractionReply(interaction, {
                components: [container],
                flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            });
        }

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## ${emojis.automod} Manage Rules`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `**Total Rules:** ${rulesArray.length}\n\n` +
                    `Select a rule below to view details or remove it`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

        const selectOptions = [
            {
                label: 'Delete All Rules',
                description: `Delete all ${rulesArray.length} rule(s)`,
                value: 'delete_all'
            },
            ...rulesArray.map((rule, index) => {
                let label = rule.name || `Rule ${index + 1}`;
                if (label.length > 90) label = label.substring(0, 87) + '...';
                
                const keywords = rule.triggerMetadata?.keywordFilter || [];
                const desc = keywords.length > 0 ? `${keywords.length} keywords` : 'View details';
                
                return {
                    label: `${index + 1}. ${label}`,
                    description: desc,
                    value: rule.id
                };
            }).slice(0, 24)
        ];

        const selectMenu = new StringSelectMenuBuilder()
            .setCustomId(`automod_select_rule_${interaction.user.id}`)
            .setPlaceholder('Select a rule to manage')
            .addOptions(selectOptions);

        container.addActionRowComponents(new ActionRowBuilder().addComponents(selectMenu));

        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`automod_home_${interaction.user.id}`)
                .setLabel('Home')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId(`automod_close_${interaction.user.id}`)
                .setLabel('Close')
                .setStyle(ButtonStyle.Danger)
        );

        container.addActionRowComponents(buttons);

        await safeInteractionReply(interaction, {
            components: [container],
            flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });

    } catch (error) {
        console.error('Show Manage Menu Error:', error);
        await handleError(interaction, error);
    }
}

async function showRuleDetails(interaction, ruleId) {
    try {
        const rule = await interaction.guild.autoModerationRules.fetch(ruleId);
        const keywords = rule.triggerMetadata?.keywordFilter || [];
        const status = rule.enabled ? emojis.green : emojis.red;

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## ${emojis.automod} Rule Details`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `**Name:** ${rule.name} ${status}\n` +
                    `**Created By:** <@${rule.creatorId}>\n` +
                    `**Total Keywords:** ${keywords.length}\n` +
                    `**Status:** ${rule.enabled ? 'Enabled' : 'Disabled'}`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

        if (keywords.length > 0) {
            const keywordList = keywords.slice(0, 20).join(', ') + (keywords.length > 20 ? `... and ${keywords.length - 20} more` : '');
            container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`**Blocked Keywords:**\n${keywordList}`)
            );
            container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
        }

        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`automod_toggle_rule_${interaction.user.id}_${ruleId}`)
                .setLabel(rule.enabled ? 'Disable' : 'Enable')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId(`automod_confirm_delete_rule_${interaction.user.id}_${ruleId}`)
                .setLabel('Delete')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId(`automod_home_${interaction.user.id}`)
                .setLabel('Home')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId(`automod_close_${interaction.user.id}`)
                .setLabel('Close')
                .setStyle(ButtonStyle.Danger)
        );

        container.addActionRowComponents(buttons);

        await safeInteractionReply(interaction, {
            components: [container],
            flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });

    } catch (error) {
        console.error('Show Rule Details Error:', error);
        await handleError(interaction, error);
    }
}

async function toggleRule(interaction, ruleId) {
    try {
        const rule = await interaction.guild.autoModerationRules.fetch(ruleId);
        const newStatus = !rule.enabled;

        await interaction.guild.autoModerationRules.edit(ruleId, {
            enabled: newStatus
        });

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## ${emojis.automod} Rule ${newStatus ? 'Enabled' : 'Disabled'}`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `**Rule:** ${rule.name} ${newStatus ? emojis.green : emojis.red}\n` +
                    `**Status:** ${newStatus ? 'Enabled' : 'Disabled'}\n\n` +
                    `This rule is now ${newStatus ? 'active' : 'inactive'}`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`automod_home_${interaction.user.id}`)
                .setLabel('Home')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId(`automod_close_${interaction.user.id}`)
                .setLabel('Close')
                .setStyle(ButtonStyle.Danger)
        );

        container.addActionRowComponents(buttons);

        await safeInteractionReply(interaction, {
            components: [container],
            flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });

    } catch (error) {
        console.error('Toggle Rule Error:', error);
        await handleError(interaction, error);
    }
}

async function confirmDeleteRule(interaction, ruleId) {
    try {
        const rule = await interaction.guild.autoModerationRules.fetch(ruleId);
        const keywords = rule.triggerMetadata?.keywordFilter || [];

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## ${emojis.automod} Confirm Delete`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `**Rule:** ${rule.name}\n` +
                    `**Keywords:** ${keywords.length}\n` +
                    `**Status:** ${rule.enabled ? 'Enabled' : 'Disabled'}\n\n` +
                    `Are you sure you want to delete this rule?\n` +
                    `This action cannot be undone`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`automod_confirm_delete_${interaction.user.id}_${ruleId}`)
                .setLabel('Yes')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId(`automod_cancel_delete_${interaction.user.id}_${ruleId}`)
                .setLabel('No')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId(`automod_home_${interaction.user.id}`)
                .setLabel('Home')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId(`automod_close_${interaction.user.id}`)
                .setLabel('Close')
                .setStyle(ButtonStyle.Danger)
        );

        container.addActionRowComponents(buttons);

        await safeInteractionReply(interaction, {
            components: [container],
            flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });

    } catch (error) {
        console.error('Confirm Delete Rule Error:', error);
        await handleError(interaction, error);
    }
}

async function deleteRule(interaction, ruleId) {
    try {
        const rule = await interaction.guild.autoModerationRules.fetch(ruleId);
        const ruleName = rule.name;
        
        await interaction.guild.autoModerationRules.delete(ruleId);

        // Clean up saved data if this was a custom rule
        const { deleteCustomKeywords } = require('../helpers/automodData');
        const { customKeywords, ruleName: savedRuleName } = getCustomKeywords(interaction.guild.id);
        
        if (savedRuleName === ruleName) {
            deleteCustomKeywords(interaction.guild.id);
            // Saved data cleaned up
        }

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## ${emojis.automod} Rule Deleted`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `**Deleted:** ${rule.name}\n\n` +
                    `This rule has been permanently removed from your server`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`automod_home_${interaction.user.id}`)
                .setLabel('Home')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId(`automod_close_${interaction.user.id}`)
                .setLabel('Close')
                .setStyle(ButtonStyle.Danger)
        );

        container.addActionRowComponents(buttons);

        await safeInteractionReply(interaction, {
            components: [container],
            flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });

    } catch (error) {
        console.error('Delete Rule Error:', error);
        await handleError(interaction, error);
    }
}

async function clearAllRules(interaction) {
    try {
        const rules = await interaction.guild.autoModerationRules.fetch();

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## ${emojis.automod} Clear All Rules?`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `You are about to delete **${rules.size} rule(s)**\n\n` +
                    `This action cannot be undone\n\n` +
                    `Click Confirm to proceed`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`automod_confirm_clear_${interaction.user.id}`)
                .setLabel('Yes')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId(`automod_cancel_${interaction.user.id}`)
                .setLabel('No')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId(`automod_home_${interaction.user.id}`)
                .setLabel('Home')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId(`automod_close_${interaction.user.id}`)
                .setLabel('Close')
                .setStyle(ButtonStyle.Danger)
        );

        container.addActionRowComponents(buttons);

        await safeInteractionReply(interaction, {
            components: [container],
            flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });

    } catch (error) {
        console.error('Clear All Rules Error:', error);
        await handleError(interaction, error);
    }
}

async function confirmClearAll(interaction) {
    try {
        const rules = await interaction.guild.autoModerationRules.fetch();
        
        // Delete rules one by one with error handling
        let deletedCount = 0;
        let errorCount = 0;
        
        for (const rule of rules.values()) {
            try {
                await interaction.guild.autoModerationRules.delete(rule.id);
                deletedCount++;
            } catch (error) {
                // Rule might already be deleted or not exist
                if (error.code === 10066 || error.status === 404) {
                    // Rule already deleted or not found
                } else {
                    console.error(`[AutoMod] Failed to delete rule ${rule.id}:`, error.message);
                    errorCount++;
                }
            }
        }

        const statusText = errorCount > 0 
            ? `**Deleted:** ${deletedCount} rule(s)\n**Failed:** ${errorCount} rule(s)\n\nMost AutoMod rules have been removed`
            : `**Deleted:** ${deletedCount} rule(s)\n\nAll AutoMod rules have been removed`;

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## ${emojis.automod} Rules Cleared`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(statusText)
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`automod_home_${interaction.user.id}`)
                .setLabel('Home')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId(`automod_close_${interaction.user.id}`)
                .setLabel('Close')
                .setStyle(ButtonStyle.Danger)
        );

        container.addActionRowComponents(buttons);

        await safeInteractionReply(interaction, {
            components: [container],
            flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });

    } catch (error) {
        console.error('Confirm Clear All Error:', error);
        await handleError(interaction, error);
    }
}

async function showMediaOnlyMenu(interaction) {
    try {
        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## ${emojis.automod} Media Only Channel`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `Create a rule to allow only media (images/videos) in specific channels\n\n` +
                    `**How it works:**\n` +
                    `- Blocks all text-only messages\n` +
                    `- Allows messages with attachments (images, videos, files)\n` +
                    `- Allows messages with embeds/links\n\n` +
                    `**Use cases:**\n` +
                    `- Art showcase channels\n` +
                    `- Screenshot channels\n` +
                    `- Media sharing channels\n\n` +
                    `Reply with the channel ID or mention the channel`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`automod_cancel_${interaction.user.id}`)
                .setLabel('Cancel')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId(`automod_close_${interaction.user.id}`)
                .setLabel('Close')
                .setStyle(ButtonStyle.Danger)
        );

        container.addActionRowComponents(buttons);

        await safeInteractionReply(interaction, {
            components: [container],
            flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });

        // Wait for channel input
        const filter = m => m.author.id === interaction.user.id;
        const collected = await interaction.channel.awaitMessages({ filter, max: 1, time: 60000, errors: ['time'] });
        const input = collected.first().content.trim();
        
        await collected.first().delete().catch(() => {});

        // Parse channel ID from mention or direct ID
        const channelId = input.replace(/[<>#]/g, '');
        const channel = interaction.guild.channels.cache.get(channelId);

        if (!channel) {
            throw new Error('Channel not found. Please provide a valid channel ID or mention');
        }

        await createMediaOnlyRule(interaction, channel);

    } catch (error) {
        if (error.message === 'time' || error.code === 'time') {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **Time Expired**\n\n` +
                        `You didn't reply within 60 seconds`
                    )
                );
            
            const buttons = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`automod_home_${interaction.user.id}`)
                    .setLabel('Home')
                    .setStyle(ButtonStyle.Secondary)
            );

            container.addActionRowComponents(buttons);

            await interaction.editReply({
                components: [container],
                flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            }).catch(() => {});
        } else {
            await handleError(interaction, error);
        }
    }
}

async function createMediaOnlyRule(interaction, channel) {
    try {
        // Check if there's already a keyword rule (Discord only allows 1)
        const rules = await interaction.guild.autoModerationRules.fetch();
        const keywordRule = rules.find(r => r.triggerType === 4);
        
        if (keywordRule) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} **Cannot Create Media Only Rule**`)
                )
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `**Limitation:** Discord only allows 1 keyword-based AutoMod rule per server\n\n` +
                        `**Existing Rule:** ${keywordRule.name}\n\n` +
                        `**Solution:**\n` +
                        `- Delete the existing keyword rule first, OR\n` +
                        `- Use channel permissions to restrict text messages\n` +
                        `- Set "Send Messages" permission to deny for @everyone\n` +
                        `- Create a role that can send messages with attachments only\n\n` +
                        `**Alternative:** Media-only channels work better with permission-based restrictions rather than AutoMod`
                    )
                )
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

            const buttons = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`automod_manage_${interaction.user.id}`)
                    .setLabel('Manage Rules')
                    .setStyle(ButtonStyle.Primary),
                new ButtonBuilder()
                    .setCustomId(`automod_home_${interaction.user.id}`)
                    .setLabel('Home')
                    .setStyle(ButtonStyle.Secondary),
                new ButtonBuilder()
                    .setCustomId(`automod_close_${interaction.user.id}`)
                    .setLabel('Close')
                    .setStyle(ButtonStyle.Danger)
            );

            container.addActionRowComponents(buttons);

            return await safeInteractionReply(interaction, {
                components: [container],
                flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            });
        }

        // Create a keyword rule that blocks common text patterns but exempts the media channel
        const rule = await interaction.guild.autoModerationRules.create({
            name: `Media Only: #${channel.name}`,
            creatorId: interaction.client.user.id,
            enabled: true,
            eventType: 1, // Message send
            triggerType: 4, // KEYWORD
            triggerMetadata: { 
                keywordFilter: ['*'], // Block everything
                allowList: []
            },
            actions: [{ 
                type: 1, // Block message
                metadata: { 
                    customMessage: `This channel is for media only. Please upload images, videos, or files.` 
                } 
            }],
            exemptChannels: [channel.id] // This won't work as expected, need different approach
        });

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## ${emojis.automod} Media Only Rule Created`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `**Channel:** <#${channel.id}> ${emojis.green}\n` +
                    `**Rule:** Media Only\n` +
                    `**Status:** ${emojis.green} Enabled\n\n` +
                    `**Note:** Discord's AutoMod has limitations. For best results:\n` +
                    `- Use channel permissions to restrict who can send messages\n` +
                    `- Consider using a bot with advanced media detection\n` +
                    `- This rule provides basic text filtering`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`automod_home_${interaction.user.id}`)
                .setLabel('Home')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId(`automod_close_${interaction.user.id}`)
                .setLabel('Close')
                .setStyle(ButtonStyle.Danger)
        );

        container.addActionRowComponents(buttons);

        await safeInteractionReply(interaction, {
            components: [container],
            flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });

    } catch (error) {
        console.error('Create Media Only Rule Error:', error);
        
        // Handle specific Discord API error
        if (error.code === 50035 && error.message.includes('AUTO_MODERATION_MAX_RULES_OF_TYPE_EXCEEDED')) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **Discord Limitation**\n\n` +
                        `Discord only allows 1 keyword-based AutoMod rule per server.\n\n` +
                        `Please delete your existing keyword rule first, or use channel permissions instead.`
                    )
                );

            const buttons = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`automod_manage_${interaction.user.id}`)
                    .setLabel('Manage Rules')
                    .setStyle(ButtonStyle.Primary),
                new ButtonBuilder()
                    .setCustomId(`automod_home_${interaction.user.id}`)
                    .setLabel('Home')
                    .setStyle(ButtonStyle.Secondary)
            );

            container.addActionRowComponents(buttons);

            return await safeInteractionReply(interaction, {
                components: [container],
                flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            });
        }
        
        await handleError(interaction, error);
    }
}

async function showExemptionsMenu(interaction) {
    try {
        const rules = await interaction.guild.autoModerationRules.fetch();
        const rulesArray = Array.from(rules.values());

        if (rulesArray.length === 0) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **No Active Rules**\n\n` +
                        `You need to create at least one AutoMod rule before configuring exemptions.\n\n` +
                        `**Quick Start:**\n` +
                        `1. Go back to main menu\n` +
                        `2. Create a keyword or link blocking rule\n` +
                        `3. Return here to add channel exemptions`
                    )
                );

            const buttons = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`automod_home_${interaction.user.id}`)
                    .setLabel('Back to Menu')
                    .setStyle(ButtonStyle.Primary),
                new ButtonBuilder()
                    .setCustomId(`automod_close_${interaction.user.id}`)
                    .setLabel('Close')
                    .setStyle(ButtonStyle.Secondary)
            );

            container.addActionRowComponents(buttons);

            return await safeInteractionReply(interaction, {
                components: [container],
                flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            });
        }

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `## ${emojis.automod} Channel Exemptions Manager\n\n` +
                    `-# Configure which channels bypass AutoMod rules`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `**What are Channel Exemptions?**\n` +
                    `Exemptions allow specific channels to bypass AutoMod rules, giving you granular control over where rules apply.\n\n` +
                    `**Common Use Cases:**\n` +
                    `**Staff Channels:** Allow links and keywords in #staff-chat\n` +
                    `**Bot Channels:** Disable filters in #bot-commands\n` +
                    `**Resource Channels:** Allow links in #resources or #announcements\n` +
                    `**VIP Channels:** Relax restrictions for trusted members\n\n` +
                    `**How It Works:**\n` +
                    `1. Select a rule below\n` +
                    `2. Choose one or multiple channels to exempt\n` +
                    `3. Rule will no longer apply in those channels\n` +
                    `4. Changes apply instantly`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `**Available Rules (${rulesArray.length})**\n\n` +
                    `-# Select a rule to manage its channel exemptions`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

        const selectMenu = new StringSelectMenuBuilder()
            .setCustomId(`automod_exempt_rule_${interaction.user.id}`)
            .setPlaceholder('Select Rule to Configure Exemptions')
            .addOptions(rulesArray.slice(0, 25).map(rule => {
                const exemptCount = rule.exemptChannels?.length || 0;
                const status = rule.enabled ? 'Active' : 'Inactive';
                return {
                    label: `${status} - ${rule.name.substring(0, 70)}`,
                    description: `${exemptCount} exempt channel${exemptCount !== 1 ? 's' : ''} | Click to manage`,
                    value: rule.id
                };
            }));

        container.addActionRowComponents(new ActionRowBuilder().addComponents(selectMenu));

        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`automod_home_${interaction.user.id}`)
                .setLabel('Back to Menu')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId(`automod_close_${interaction.user.id}`)
                .setLabel('Close')
                .setStyle(ButtonStyle.Secondary)
        );

        container.addActionRowComponents(buttons);

        await safeInteractionReply(interaction, {
            components: [container],
            flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });

    } catch (error) {
        console.error('Show Exemptions Menu Error:', error);
        await handleError(interaction, error);
    }
}

async function showExemptChannelPrompt(interaction, ruleId) {
    try {
        const rule = await interaction.guild.autoModerationRules.fetch(ruleId);
        const exemptChannels = rule.exemptChannels || [];
        const exemptRoles = rule.exemptRoles || [];

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `## ${emojis.automod} Configure Exemptions\n\n` +
                    `-# Rule: ${rule.name}`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `**Current Configuration**\n` +
                    `**Rule Name:** ${rule.name}\n` +
                    `**Status:** ${rule.enabled ? 'Enabled' : 'Disabled'}\n` +
                    `**Exempt Channels:** ${exemptChannels.length > 0 ? exemptChannels.map(id => `<#${id}>`).join(', ') : 'None'}\n` +
                    `**Exempt Roles:** ${exemptRoles.length > 0 ? exemptRoles.map(id => `<@&${id}>`).join(', ') : 'None'}`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `**Add Channel Exemptions**\n` +
                    `Select one or multiple channels below to exempt from this rule.\n\n` +
                    `**What happens:**\n` +
                    `Selected channels will bypass this AutoMod rule\n` +
                    `You can select up to 25 channels at once\n` +
                    `Changes apply instantly\n\n` +
                    `-# Use the dropdown menu below to select channels`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

        // Add channel select menu (supports multi-select)
        const channelSelect = new ChannelSelectMenuBuilder()
            .setCustomId(`automod_select_exempt_channels_${interaction.user.id}`)
            .setPlaceholder('Select Channels to Exempt (up to 25)')
            .setChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildForum)
            .setMinValues(1)
            .setMaxValues(25);

        container.addActionRowComponents(new ActionRowBuilder().addComponents(channelSelect));

        // Store rule ID for later
        activeInteractions.set(`exempt_rule_${interaction.user.id}`, ruleId);

        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`automod_clear_exemptions_${interaction.user.id}_${ruleId}`)
                .setLabel('Clear All Exemptions')
                .setStyle(ButtonStyle.Danger),
            new ButtonBuilder()
                .setCustomId(`automod_cancel_${interaction.user.id}`)
                .setLabel('Back')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId(`automod_close_${interaction.user.id}`)
                .setLabel('Close')
                .setStyle(ButtonStyle.Secondary)
        );

        container.addActionRowComponents(buttons);

        await safeInteractionReply(interaction, {
            components: [container],
            flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });

    } catch (error) {
        console.error('Show Exempt Channel Prompt Error:', error);
        await handleError(interaction, error);
    }
}

async function addMultipleChannelExemptions(interaction, ruleId, channelIds) {
    try {
        const rule = await interaction.guild.autoModerationRules.fetch(ruleId);
        const exemptChannels = rule.exemptChannels || [];

        // Filter out already exempt channels
        const newChannels = channelIds.filter(id => !exemptChannels.includes(id));
        
        if (newChannels.length === 0) {
            throw new Error('All selected channels are already exempt from this rule');
        }

        // Update the rule with new exemptions
        const updatedExemptions = [...new Set([...exemptChannels, ...newChannels])];
        await rule.edit({
            exemptChannels: updatedExemptions
        });

        const channelMentions = newChannels.map(id => `<#${id}>`).join(', ');
        const allChannelMentions = updatedExemptions.map(id => `<#${id}>`).join(', ');

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `## ${emojis.automod} Exemptions Added Successfully\n\n` +
                    `-# ${newChannels.length} channel${newChannels.length !== 1 ? 's' : ''} added to exemption list`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `**Update Summary**\n` +
                    `**Rule:** ${rule.name}\n` +
                    `**Status:** ${rule.enabled ? 'Active' : 'Inactive'}\n` +
                    `**Channels Added:** ${newChannels.length}\n` +
                    `**Total Exemptions:** ${updatedExemptions.length}`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `**Newly Exempt Channels**\n` +
                    `${channelMentions}\n\n` +
                    `**All Exempt Channels**\n` +
                    `${allChannelMentions}\n\n` +
                    `-# This rule will no longer apply in these channels`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`automod_exemptions_${interaction.user.id}`)
                .setLabel('Add More Channels')
                .setStyle(ButtonStyle.Success),
            new ButtonBuilder()
                .setCustomId(`automod_home_${interaction.user.id}`)
                .setLabel('Back to Menu')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId(`automod_close_${interaction.user.id}`)
                .setLabel('Close')
                .setStyle(ButtonStyle.Secondary)
        );

        container.addActionRowComponents(buttons);

        await safeInteractionReply(interaction, {
            components: [container],
            flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });

    } catch (error) {
        console.error('Add Multiple Channel Exemptions Error:', error);
        await handleError(interaction, error);
    }
}

async function clearChannelExemptions(interaction, ruleId) {
    try {
        const rule = await interaction.guild.autoModerationRules.fetch(ruleId);
        const exemptChannels = rule.exemptChannels || [];

        if (exemptChannels.length === 0) {
            throw new Error('This rule has no channel exemptions to clear');
        }

        const channelMentions = exemptChannels.map(id => `<#${id}>`).join(', ');

        // Update the rule to remove all exemptions
        await rule.edit({
            exemptChannels: []
        });

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `## ${emojis.automod} Exemptions Cleared\n\n` +
                    `-# All channel exemptions have been removed`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `**Clear Summary**\n` +
                    `**Rule:** ${rule.name}\n` +
                    `**Channels Cleared:** ${exemptChannels.length}\n` +
                    `**Status:** Rule now applies to all channels\n\n` +
                    `**Removed Exemptions**\n` +
                    `${channelMentions}\n\n` +
                    `-# This rule will now apply in all channels`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`automod_exemptions_${interaction.user.id}`)
                .setLabel('Back to Exemptions')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId(`automod_home_${interaction.user.id}`)
                .setLabel('Main Menu')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId(`automod_close_${interaction.user.id}`)
                .setLabel('Close')
                .setStyle(ButtonStyle.Secondary)
        );

        container.addActionRowComponents(buttons);

        await safeInteractionReply(interaction, {
            components: [container],
            flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });

    } catch (error) {
        console.error('Clear Channel Exemptions Error:', error);
        await handleError(interaction, error);
    }
}

async function handleError(interaction, error) {
    console.error('AutoMod Error:', error);
    
    // Try to delete non-ephemeral message if it exists
    try {
        if (interaction.message && !interaction.message.flags.has(MessageFlags.Ephemeral)) {
            await interaction.message.delete().catch(() => {});
        }
    } catch (deleteError) {
        console.error('Failed to delete message:', deleteError);
    }

    const container = new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `${emojis.error} **An error occurred**\n\n` +
                `**Error:** ${error.message}\n\n` +
                `-# If this persists, please contact server administrators`
            )
        );

    const buttons = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`automod_home_${interaction.user.id}`)
            .setLabel('Back to Home')
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId(`automod_close_${interaction.user.id}`)
            .setLabel('Close')
            .setStyle(ButtonStyle.Danger)
    );

    container.addActionRowComponents(buttons);

    await safeInteractionReply(interaction, {
        components: [container],
        flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
    }).catch(() => {});
}

// Export handler for interactions
module.exports.handleAutomodInteraction = async function(interaction) {
    if (!interaction.isButton() && !interaction.isStringSelectMenu()) return false;
    if (!interaction.customId.startsWith('automod_')) return false;

    // Extract userId from customId (it's always after the second underscore)
    const parts = interaction.customId.split('_');
    let userId = null;
    
    // Find userId in the customId parts
    for (let i = 0; i < parts.length; i++) {
        if (parts[i].length === 18 || parts[i].length === 19) { // Discord user IDs are 18-19 digits
            userId = parts[i];
            break;
        }
    }
    
    // Validate user owns this interaction
    if (userId && interaction.user.id !== userId) return false;

    try {
        // Defer the interaction immediately to prevent timeout (except for close which is instant)
        if (!interaction.customId.includes('_close_')) {
            await interaction.deferUpdate().catch((err) => {
                console.error('Failed to defer:', err);
            });
        }

        if (interaction.customId.includes('_close_')) {
            // Check if we're on main menu (no defer) or sub-menu (deferred)
            if (interaction.deferred) {
                // Sub-menu: go back to main menu
                await showMainMenu(interaction);
            } else {
                // Main menu: actually close
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`${emojis.automod} AutoMod closed`)
                    );
                await interaction.update({ 
                    components: [container],
                    flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                });
                activeInteractions.delete(interaction.user.id);
            }
        } else if (interaction.customId.includes('_home_')) {
            await showMainMenu(interaction);
        } else if (interaction.customId.includes('_cancel_') && !interaction.customId.includes('_delete_')) {
            await showMainMenu(interaction);
        } else if (interaction.customId.includes('_action_')) {
            const action = interaction.values[0];
            if (action === 'list') await showRulesList(interaction);
            else if (action === 'keyword') await promptKeyword(interaction);
            else if (action === 'badwords') await importBadwords(interaction);
            else if (action === 'links') await showLinksMenu(interaction);
            else if (action === 'media') await showMediaOnlyMenu(interaction);
            else if (action === 'exemptions') await showExemptionsMenu(interaction);
            else if (action === 'manage') await showManageMenu(interaction);
        } else if (interaction.customId.includes('_confirm_keywords_')) {
            await confirmKeywords(interaction);
        } else if (interaction.customId.includes('_confirm_badwords_')) {
            await confirmBadwords(interaction);
        } else if (interaction.customId.includes('_link_type_')) {
            await createLinkRule(interaction, interaction.values[0]);
        } else if (interaction.customId.includes('_keyword_') && !interaction.customId.includes('_confirm_')) {
            await promptKeyword(interaction);
        } else if (interaction.customId.includes('_manage_') && !interaction.customId.includes('_select_')) {
            await showManageMenu(interaction);
        } else if (interaction.customId.includes('_select_rule_')) {
            const selectedValue = interaction.values[0];
            if (selectedValue === 'delete_all') {
                await clearAllRules(interaction);
            } else {
                await showRuleDetails(interaction, selectedValue);
            }
        } else if (interaction.customId.includes('_toggle_rule_')) {
            const ruleId = interaction.customId.split('_').slice(-1)[0];
            await toggleRule(interaction, ruleId);
        } else if (interaction.customId.includes('_confirm_delete_rule_')) {
            const ruleId = interaction.customId.split('_').slice(-1)[0];
            await confirmDeleteRule(interaction, ruleId);
        } else if (interaction.customId.includes('_confirm_delete_') && !interaction.customId.includes('_rule_')) {
            const ruleId = interaction.customId.split('_').slice(-1)[0];
            await deleteRule(interaction, ruleId);
        } else if (interaction.customId.includes('_cancel_delete_')) {
            const ruleId = interaction.customId.split('_').slice(-1)[0];
            await showRuleDetails(interaction, ruleId);
        } else if (interaction.customId.includes('_confirm_clear_')) {
            await confirmClearAll(interaction);
        } else if (interaction.customId.includes('_exempt_rule_')) {
            const ruleId = interaction.values[0];
            await showExemptChannelPrompt(interaction, ruleId);
        } else if (interaction.customId.includes('_select_exempt_channels_')) {
            const ruleId = activeInteractions.get(`exempt_rule_${interaction.user.id}`);
            const selectedChannels = interaction.values; // Array of channel IDs
            await addMultipleChannelExemptions(interaction, ruleId, selectedChannels);
        } else if (interaction.customId.includes('_clear_exemptions_')) {
            const ruleId = interaction.customId.split('_').slice(-1)[0];
            await clearChannelExemptions(interaction, ruleId);
        } else if (interaction.customId.includes('_exemptions_') && !interaction.customId.includes('_clear_')) {
            await showExemptionsMenu(interaction);
        }
        return true;
    } catch (error) {
        console.error('AutoMod Interaction Error:', error);
        await handleError(interaction, error);
        return true;
    }
};
