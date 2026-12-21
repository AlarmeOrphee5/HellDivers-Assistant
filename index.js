// Point d'entrée - Architecture modulaire
const { Client, GatewayIntentBits, time, TimestampStyles, EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder } = require('discord.js');
const config = require('./config.json');

// Modules
const { startCacheCleanup, faireRequete } = require('./api');
const { creerBot, MessageMapComflit, MessageDispatchesST, OrdrePrioritaireST } = require('./discord');
const { creerLogs, logger, logError } = require('./logger');
const { lireMemoire, ecrireMemoire } = require('./memory');
const { genererImageGalaxie } = require('./galaxy');
const { planifierMessage } = require('./cron');
const { validateConfig } = require('./config-schema');

// Logger principal pour index.js
const log = logger.child({ module: 'index' });

// Valider la config au démarrage
const CONFIG = validateConfig(config);

console.log("[index.js] Fichier config résolu :", require.resolve('./config.json'));
console.log("[index.js] ENDPOINTS après validation :", JSON.stringify(CONFIG.api.endpoints));

log.info({ 
    node_version: process.version,
    platform: process.platform,
    pid: process.pid
}, 'Bot démarré');

// Gestionnaires d'erreurs globaux simples
process.on('unhandledRejection', (reason) => {
    logError(log, reason, { type: 'unhandled_rejection' });
});

process.on('uncaughtException', (err) => {
    logError(log, err, { type: 'uncaught_exception' });
    setTimeout(() => process.exit(1), 1000);
});

process.on('SIGINT', () => {
    log.info('SIGINT reçu - arrêt');
    process.exit(0);
});

process.on('SIGTERM', () => {
    log.info('SIGTERM reçu - arrêt');
    process.exit(0);
});

// Démarrer le nettoyage du cache
startCacheCleanup(CONFIG.cacheCleanupIntervalMs);

// Fonction de conversion texte Discord
function convertirTexteDiscord(texte) {
    return texte
        .replace(/<i(?:=[^>]*)?>/g, '*')
        .replace(/<\/i>/g, '*')
        .replace(/<b>/g, '**')
        .replace(/<\/b>/g, '**');
}

// Créer et démarrer le bot
const bot = creerBot(CONFIG, { 
    lireMemoire, 
    ecrireMemoire, 
    creerLogs, 
    convertirTexteDiscord,
    genererImageGalaxie
});

// Gérer les interactions slash
bot.on('interactionCreate', async (interaction) => {
    const { handleInteraction } = require('./commands');

    if (interaction.isChatInputCommand()) {
        await handleInteraction(interaction, CONFIG, creerLogs);
    } else if (interaction.isAutocomplete()) {
        const { loadCommands } = require('./commands');
        const commands = loadCommands();
        const cmdDef = commands.find(c => c.name === interaction.commandName);

        if (cmdDef && cmdDef.handler === 'planete') {
            const { commandHandlers } = require('./commands');
            const handler = commandHandlers.planeteAutocomplete;
            if (handler) {
                try {
                    await handler(interaction, CONFIG);
                } catch (error) {
                    logError(log, error, { type: 'autocomplete', command: interaction.commandName });
                    await interaction.respond([]);
                }
            }
        } else {
            await interaction.respond([]);
        }
    } else if (interaction.isButton()) {
        if (interaction.customId === 'refresh_map') {
            await handleRefreshMap(interaction, CONFIG);
        } else if (interaction.customId === 'refresh_ordre') {
            await handleRefreshOrdre(interaction, CONFIG);
        } else if (interaction.customId === 'refresh_dispatch') {
            await handleRefreshDispatch(interaction, CONFIG);
        }
    }
});

async function handleRefreshDispatch(interaction, CONFIG) {
    const { createChildLogger, logError } = require('./logger');
    const log = createChildLogger('refresh_dispatch');
    const { faireRequete } = require('./api');
    const { createDispatchesPayload } = require('./commands');

    await interaction.deferUpdate();

    try {
        const obj = await faireRequete('dispatches', CONFIG, {
            cacheTtlMs: CONFIG.api.cacheTtlMs.dispatches
        });

        const payload = createDispatchesPayload(obj);
        await interaction.editReply(payload);
    } catch (error) {
        logError(log, error, { type: 'refresh_dispatch' });
        await interaction.followUp({ content: 'Erreur lors de l\'actualisation des messages', ephemeral: true });
    }
}

async function handleRefreshOrdre(interaction, CONFIG) {
    const { createChildLogger, logError } = require('./logger');
    const log = createChildLogger('refresh_ordre');
    const { faireRequete } = require('./api');
    const { createOrdrePayload } = require('./commands');

    await interaction.deferUpdate();

    try {
        const obj = await faireRequete('assignments', CONFIG, {
            cacheTtlMs: CONFIG.api.cacheTtlMs.assignments
        });

        const payload = createOrdrePayload(obj);
        await interaction.editReply(payload);
    } catch (error) {
        logError(log, error, { type: 'refresh_ordre' });
        await interaction.followUp({ content: 'Erreur lors de l\'actualisation de l\'ordre majeur', ephemeral: true });
    }
}

async function handleRefreshMap(interaction, CONFIG) {
    const { createChildLogger, logError } = require('./logger');
    const log = createChildLogger('refresh_map');
    const { faireRequete } = require('./api');
    const { genererImageGalaxie } = require('./galaxy');

    await interaction.deferUpdate();

    try {
        const faireRequeteWrapper = async (endpoint, CONFIG, options = {}) => {
            return faireRequete(endpoint, CONFIG, options);
        };

        const imagePath = await genererImageGalaxie(CONFIG, faireRequeteWrapper);

        const embed = new EmbedBuilder()
            .setTitle('🗺️ Carte du Conflit Galactique')
            .setDescription('Positions actuelles des planètes par faction')
            .setColor(0x1A1A2E)
            .setImage('attachment://galaxyMap.png')
            .setFooter({ text: 'HellDivers Assistant' })
            .setTimestamp();

        const refreshButton = new ButtonBuilder()
            .setCustomId('refresh_map')
            .setLabel('🔄 Actualiser')
            .setStyle(ButtonStyle.Primary);

        const row = new ActionRowBuilder().addComponents(refreshButton);

        await interaction.editReply({
            embeds: [embed],
            files: [{ attachment: imagePath, name: 'galaxyMap.png' }],
            components: [row]
        });
    } catch (error) {
        logError(log, error, { type: 'refresh_map' });
        await interaction.followUp({ content: 'Erreur lors de la régénération de la carte', ephemeral: true });
    }
}

bot.login(CONFIG.parametresDiscord.token).catch(err => {
    logError(log, err, { type: 'discord_login' });
    process.exit(1);
});