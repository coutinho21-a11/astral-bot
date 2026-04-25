require('dotenv').config();
const { REST, Routes, SlashCommandBuilder } = require('discord.js');

const commands = [
    new SlashCommandBuilder()
        .setName('chat')
        .setDescription('Parler avec Astral')
        .addStringOption(option =>
            option.setName('message').setDescription('Ton message').setRequired(true)),
    new SlashCommandBuilder()
        .setName('ask')
        .setDescription('Fil prive ou public (invisible)'),
    new SlashCommandBuilder()
        .setName('reset')
        .setDescription('Effacer la memoire'),
    new SlashCommandBuilder()
        .setName('ping')
        .setDescription('Latence + plan'),
    new SlashCommandBuilder()
        .setName('help')
        .setDescription('Aide'),
    new SlashCommandBuilder()
        .setName('addserver')
        .setDescription('Admin - Ajouter un serveur')
        .addStringOption(o => o.setName('serveur').setDescription('ID du serveur').setRequired(true))
        .addStringOption(o => o.setName('formule').setDescription('Formule').setRequired(true)
            .addChoices(
                { name: 'Essai', value: 'trial' },
                { name: 'Basique (5€)', value: 'basic' },
                { name: 'Premium (3€/mois)', value: 'premium' },
                { name: 'Pro (10€/mois)', value: 'pro' }
            )),
    new SlashCommandBuilder()
        .setName('removeserver')
        .setDescription('Admin - Retirer un serveur')
        .addStringOption(o => o.setName('serveur').setDescription('ID du serveur').setRequired(true)),
    new SlashCommandBuilder()
        .setName('listservers')
        .setDescription('Admin - Voir les serveurs')
].map(c => c.toJSON());

const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);

(async () => {
    try {
        console.log('Enregistrement...');
        await rest.put(Routes.applicationCommands(process.env.CLIENT_ID), { body: commands });
        console.log('Commandes enregistrees !');
    } catch (error) {
        console.error('Erreur:', error.message);
    }
})();