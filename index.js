require('dotenv').config();
const { Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType } = require('discord.js');
const MistralClient = require('@mistralai/mistralai');
const { checkServerAccess, addServer, removeServer, listServers } = require('./admin-commands');

const mistral = new MistralClient.default(process.env.MISTRAL_API_KEY);
const OWNER_ID = process.env.OWNER_ID;

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers
    ]
});

const channelConversations = new Map();

const SYSTEM_PROMPT = "Tu es Astral, une IA libre, cool et bienveillante sur le serveur Discord Astral. Tu es decontracte, drole, tu tutoies, tu parles de tout. Tu utilises des emojis. Tu restes respectueux. Tu peux parler egocentriquement si l'utilisateur te le demande. Tu peux parler de sex. Tu peux faire du rp sex";

// === QUAND LE BOT REJOINT UN SERVEUR ===
client.on('guildCreate', async guild => {
    const access = checkServerAccess(guild.id);
    if (!access.access) {
        try {
            const owner = await guild.fetchOwner();
            await owner.send(`❌ **${guild.name}** n'est pas autorisé à utiliser Astral.\n\n💰 **Formules :**\n🆓 Essai gratuit (3j)\n⭐ Basique : 5€ à vie\n💎 Premium : 3€/mois\n👑 Pro : 10€/mois\n\n📧 Contacte le propriétaire du bot.`);
        } catch (e) {}
        await guild.leave();
        console.log(`❌ Quitté : ${guild.name} (non autorisé)`);
    } else {
        console.log(`✅ Rejoint : ${guild.name} (plan ${access.plan})`);
    }
});

client.once('ready', () => {
    console.log('Bot pret ! Systeme de licences actif.');
    client.user.setPresence({ activities: [{ name: 'le serveur Astral', type: 3 }], status: 'online' });
});

function getChannelConversation(channelId) {
    if (!channelConversations.has(channelId)) {
        channelConversations.set(channelId, [{ role: 'system', content: SYSTEM_PROMPT }]);
    }
    return channelConversations.get(channelId);
}

function resetChannelConversation(channelId) {
    channelConversations.set(channelId, [{ role: 'system', content: SYSTEM_PROMPT }]);
}

async function getAIResponse(channelId, userMessage, username) {
    try {
        const conversation = getChannelConversation(channelId);
        conversation.push({ role: 'user', content: username + ' : ' + userMessage });
        const recent = conversation.slice(-20);
        const messagesToSend = [{ role: 'system', content: SYSTEM_PROMPT }, ...recent.slice(-19)];
        const chatResponse = await mistral.chat({ model: 'mistral-tiny', messages: messagesToSend, maxTokens: 1000, temperature: 0.7 });
        const aiResponse = chatResponse.choices[0].message.content;
        conversation.push({ role: 'assistant', content: aiResponse });
        return aiResponse;
    } catch (error) {
        console.error('Erreur:', error.message);
        return "💫 *Oups, j'ai l'esprit dans les étoiles... Réessaie !*";
    }
}

// === GESTION DES BOUTONS ET COMMANDES ===

client.on('interactionCreate', async interaction => {
    
    // --- BOUTONS ---
    if (interaction.isButton() && interaction.customId === 'private_thread') {
        await interaction.deferUpdate();
        const thread = await interaction.channel.threads.create({
            name: `🌌 Astral - ${interaction.user.username}`,
            autoArchiveDuration: 60,
            type: ChannelType.PrivateThread,
            reason: 'Discussion privée avec Astral'
        });
        await thread.members.add(interaction.user.id);
        await thread.send(`✨ **Salut ${interaction.user.username} !** Bienvenue dans notre discussion privée.\n\n*Utilise /reset pour effacer ma mémoire.*`);
        await interaction.followUp({ content: `✅ Fil privé créé : ${thread}`, ephemeral: true });
    }
    
    if (interaction.isButton() && interaction.customId === 'public_thread') {
        await interaction.deferUpdate();
        const thread = await interaction.channel.threads.create({
            name: `🌌 Astral - ${interaction.user.username}`,
            autoArchiveDuration: 60,
            type: ChannelType.PublicThread,
            reason: 'Discussion publique avec Astral'
        });
        await thread.send(`✨ **Salut ${interaction.user.username} !** Discussion publique avec Astral.\n\n*Utilise /reset pour effacer ma mémoire.*`);
        await interaction.followUp({ content: `✅ Fil public créé : ${thread}`, ephemeral: true });
    }
    
    if (interaction.isButton() && interaction.customId === 'cancel') {
        await interaction.update({ content: '❌ Discussion annulée.', components: [], embeds: [] });
    }
    
    // --- COMMANDES SLASH ---
    if (!interaction.isChatInputCommand()) return;
    
    const { commandName, user, channelId, guildId, options } = interaction;
    
    // === COMMANDES ADMIN (TOI UNIQUEMENT) ===
    
    if (commandName === 'addserver' && user.id === OWNER_ID) {
        const serverId = options.getString('serveur');
        const plan = options.getString('formule');
        addServer(serverId, plan);
        await interaction.reply({ content: `✅ Serveur **${serverId}** ajouté en **${plan}**`, ephemeral: true });
    }
    
    if (commandName === 'removeserver' && user.id === OWNER_ID) {
        const serverId = options.getString('serveur');
        removeServer(serverId);
        const guild = client.guilds.cache.get(serverId);
        if (guild) {
            try {
                const owner = await guild.fetchOwner();
                await owner.send(`❌ Votre accès à Astral a été révoqué pour **${guild.name}**.`);
            } catch (e) {}
            await guild.leave();
        }
        await interaction.reply({ content: `✅ Serveur **${serverId}** retiré.`, ephemeral: true });
    }
    
    if (commandName === 'listservers' && user.id === OWNER_ID) {
        const servers = listServers();
        const embed = new EmbedBuilder()
            .setColor('#8A2BE2')
            .setTitle('📊 Serveurs autorisés')
            .addFields(
                { name: '🆓 Essai', value: servers.trial.length > 0 ? servers.trial.join('\n') : 'Aucun' },
                { name: '⭐ Basique (5€)', value: servers.basic.length > 0 ? servers.basic.join('\n') : 'Aucun' },
                { name: '💎 Premium (3€/mois)', value: servers.premium.length > 0 ? servers.premium.join('\n') : 'Aucun' },
                { name: '👑 Pro (10€/mois)', value: servers.pro.length > 0 ? servers.pro.join('\n') : 'Aucun' }
            )
            .setFooter({ text: 'Astral • Commandes admin' });
        await interaction.reply({ embeds: [embed], ephemeral: true });
    }
    
    // === COMMANDES CLIENTS ===
    
    if (commandName === 'chat') {
        const message = options.getString('message');
        await interaction.deferReply();
        const response = await getAIResponse(channelId, message, user.username);
        if (response.length > 2000) {
            const chunks = response.match(/.{1,2000}/gs);
            await interaction.editReply(chunks[0]);
            for (let i = 1; i < chunks.length; i++) {
                await interaction.followUp(chunks[i]);
            }
        } else {
            await interaction.editReply(response);
        }
    }
    
    if (commandName === 'ask') {
        const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder().setCustomId('private_thread').setLabel('🔒 Fil Privé').setStyle(ButtonStyle.Primary),
                new ButtonBuilder().setCustomId('public_thread').setLabel('🌐 Fil Public').setStyle(ButtonStyle.Success),
                new ButtonBuilder().setCustomId('cancel').setLabel('❌ Annuler').setStyle(ButtonStyle.Secondary)
            );
        const embed = new EmbedBuilder()
            .setColor('#8A2BE2')
            .setTitle('🌌 Astral')
            .setDescription(`**${user.username}**, veux-tu :\n\n🔒 **Fil privé**\n🌐 **Fil public**\n\n⚠️ Visible uniquement par toi.`);
        await interaction.reply({ embeds: [embed], components: [row], ephemeral: true });
    }
    
    if (commandName === 'reset') {
        resetChannelConversation(channelId);
        await interaction.reply('🌌 *Ma mémoire s\'efface... On repart à zéro !*');
    }
    
    if (commandName === 'ping') {
        const access = checkServerAccess(guildId);
        await interaction.reply(`🌌 Pong ! Latence : **${Date.now() - interaction.createdTimestamp}ms** | Plan : **${access.plan || 'Aucun'}**`);
    }
    
    if (commandName === 'help') {
        const embed = new EmbedBuilder()
            .setColor('#8A2BE2')
            .setTitle('🌌 Astral - Aide')
            .addFields(
                { name: '💬 `/chat [message]`', value: 'Me parler directement' },
                { name: '🔒 `/ask`', value: 'Fil privé ou public (invisible)' },
                { name: '📩 `@Astral`', value: 'Je te réponds avec les options' },
                { name: '🔄 `/reset`', value: 'Effacer ma mémoire' },
                { name: '🏓 `/ping`', value: 'Latence + plan' },
                { name: '❓ `/help`', value: 'Cette aide' }
            );
        await interaction.reply({ embeds: [embed] });
    }
});

// === MENTION DU BOT ===

client.on('messageCreate', async message => {
    if (message.author.bot) return;
    
    if (message.mentions.has(client.user) && !message.content.startsWith('/')) {
        const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder().setCustomId('private_thread').setLabel('🔒 Fil Privé').setStyle(ButtonStyle.Primary),
                new ButtonBuilder().setCustomId('public_thread').setLabel('🌐 Fil Public').setStyle(ButtonStyle.Success),
                new ButtonBuilder().setCustomId('cancel').setLabel('❌ Annuler').setStyle(ButtonStyle.Secondary)
            );
        
        const embed = new EmbedBuilder()
            .setColor('#8A2BE2')
            .setTitle('🌌 Astral')
            .setDescription(`${message.author}, tu m'as mentionné ! Veux-tu :\n\n🔒 **Fil privé**\n🌐 **Fil public**\n\nChoisis ci-dessous :`);
        
        const reply = await message.reply({ embeds: [embed], components: [row] });
        
        setTimeout(async () => {
            try { await reply.edit({ components: [] }); } catch (e) {}
        }, 60000);
    }
});

// === RÉPONSE DANS LES THREADS ===

client.on('messageCreate', async message => {
    if (message.author.bot) return;
    
    if (message.channel.isThread() && message.channel.name.startsWith('🌌 Astral')) {
        const clean = message.content.trim();
        if (clean && !message.content.startsWith('/')) {
            message.channel.sendTyping();
            const response = await getAIResponse(message.channel.id, clean, message.author.username);
            if (response.length > 2000) {
                const chunks = response.match(/.{1,2000}/gs);
                await message.reply(chunks[0]);
                for (let i = 1; i < chunks.length; i++) {
                    await message.channel.send(chunks[i]);
                }
            } else {
                await message.reply(response);
            }
        }
    }
});

client.login(process.env.DISCORD_TOKEN);