const fs = require('fs');
const path = require('path');
const { SlashCommandBuilder, EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder } = require('discord.js');
const { faireRequete } = require('./api');
const { genererImageGalaxie } = require('./galaxy');
const { lireMemoire } = require('./memory');
const { createCommandLogger, logCommand, logError } = require('./logger');

const COMMANDS_FILE = path.join(__dirname, 'commands.json');

function loadCommands() {
    try {
        const data = fs.readFileSync(COMMANDS_FILE, 'utf8');
        return JSON.parse(data).commands;
    } catch (error) {
        console.error('Erreur chargement commands.json:', error);
        return [];
    }
}

function createSlashCommandBuilder(cmdDef) {
    const builder = new SlashCommandBuilder()
        .setName(cmdDef.name)
        .setDescription(cmdDef.description);
    
    if (cmdDef.options) {
        cmdDef.options.forEach(opt => {
            builder.addStringOption(option => 
                option.setName(opt.name)
                    .setDescription(opt.description)
                    .setRequired(opt.required ?? false)
            );
        });
    }
    return builder;
}

async function handleInteraction(interaction, CONFIG) {
    const commands = loadCommands();
    const cmdDef = commands.find(c => c.name === interaction.commandName);
    
    if (!cmdDef) {
        return interaction.reply({ content: 'Commande inconnue', ephemeral: true });
    }
    
    const log = createCommandLogger(cmdDef.name);
    const start = Date.now();
    
    // Wrapper API sans failFast forcé (les handlers gèrent eux-mêmes selon s'ils font deferReply ou pas)
    const faireRequeteWrapper = async (endpoint, CONFIG, options = {}) => {
        return faireRequete(endpoint, CONFIG, options);
    };

    // Wrapper failFast pour les commandes SANS deferReply (timeout Discord 3s)
    const faireRequeteFailFast = async (endpoint, CONFIG, options = {}) => {
        return faireRequete(endpoint, CONFIG, { ...options, failFast: true });
    };
    
    try {
        const handlerName = cmdDef.handler;
        const handler = commandHandlers[handlerName];
        
        if (!handler) {
            throw new Error(`Handler non trouvé: ${handlerName}`);
        }
        
        await handler(interaction, CONFIG, log, faireRequeteWrapper, faireRequeteFailFast);
        const durationMs = Date.now() - start;
        
        logCommand(log, cmdDef.name, interaction.user.id, interaction.guildId, durationMs, true);
    } catch (error) {
        logError(log, error, { 
            command: cmdDef.name,
            user_id: interaction.user.id,
            guild_id: interaction.guildId
        });
        const durationMs = Date.now() - start;
        logCommand(log, cmdDef.name, interaction.user.id, interaction.guildId, durationMs, false, error);
        
        if (interaction.replied || interaction.deferred) {
            await interaction.followUp({ content: 'Erreur lors de l\'exécution', ephemeral: true });
        } else {
            await interaction.reply({ content: 'Erreur lors de l\'exécution', ephemeral: true });
        }
    }
}

// === HANDLERS ===

// Couleurs par faction
const FACTION_COLORS = {
    'Humans': 0x388E3C,
    'Automaton': 0xD32F2F,
    'Terminids': 0xFBC02D,
    'Illuminate': 0x1976D2
};

const FACTION_EMOJIS = {
    'Humans': '🌍',
    'Automaton': '🤖',
    'Terminids': '🐛',
    'Illuminate': '🦑'
};

function createProgressBar(current, max, length = 20) {
    const percentage = max > 0 ? Math.min(current / max, 1) : 0;
    const filled = Math.round(percentage * length);
    const empty = length - filled;
    return '█'.repeat(filled) + '░'.repeat(empty) + ` ${Math.round(percentage * 100)}%`;
}

function formatNumber(num) {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
}

/**
 * Extrait le message d'un dispatch en privilégiant le français (fr-FR),
 * puis tombe sur en-US si nécessaire.
 * Gère à la fois la forme simple (string) et la forme localisée (objet).
 * Nettoie également les balises HTML <span data-ah="..."> injectées par l'API.
 */
function getLocalizedDispatchMessage(message) {
    let text;
    if (typeof message === 'string') {
        text = message;
    } else if (message && typeof message === 'object') {
        text = message['fr-FR'] || message['en-US'] || JSON.stringify(message);
    } else {
        text = String(message);
    }
    // Supprimer les balises HTML <span data-ah="..."> et </span>
    return text.replace(/<span[^>]*>/g, '').replace(/<\/span>/g, '').trim();
}

async function mapCommand(interaction, CONFIG, log, faireRequeteWrapper) {
    await interaction.deferReply();

    try {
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
        throw new Error(`Échec génération carte: ${error.message}`);
    }
}

function createDispatchesPayload(obj) {
    let embed;
    if (!obj || obj.length === 0) {
        embed = new EmbedBuilder()
            .setTitle('📜 Messages du Haut Commandement')
            .setDescription('Aucun message disponible pour le moment.')
            .setColor(0x388E3C)
            .setTimestamp();
    } else {
        embed = new EmbedBuilder()
            .setTitle('📜 Messages du Haut Commandement')
            .setDescription(`${obj.length} message(s) récupéré(s)`)
            .setColor(0x388E3C)
            .setFooter({ text: 'HellDivers Assistant' })
            .setTimestamp();

        obj.slice(0, 5).forEach(dispatch => {
            const date = new Date(dispatch.published);
            const relativeTime = `<t:${Math.floor(date.getTime() / 1000)}:R>`;
            const message = getLocalizedDispatchMessage(dispatch.message);
            embed.addFields({
                name: `📨 Message #${dispatch.id} • ${relativeTime}`,
                value: message.length > 1020 ? message.substring(0, 1020) + '…' : message,
                inline: false
            });
        });
    }

    const refreshButton = new ButtonBuilder()
        .setCustomId('refresh_dispatch')
        .setLabel('🔄 Actualiser')
        .setStyle(ButtonStyle.Primary);

    const row = new ActionRowBuilder().addComponents(refreshButton);

    return {
        embeds: [embed],
        components: [row]
    };
}

async function dispatchesCommand(interaction, CONFIG, log, faireRequeteWrapper) {
    await interaction.deferReply();

    try {
        const obj = await faireRequeteWrapper('dispatches', CONFIG, {
            cacheTtlMs: CONFIG.api.cacheTtlMs.dispatches
        });

        const payload = createDispatchesPayload(obj);
        await interaction.editReply(payload);
    } catch (error) {
        throw new Error(`Échec dispatches: ${error.message}`);
    }
}

function createOrdrePayload(obj) {
    let embed;
    if (!obj || obj.length === 0) {
        embed = new EmbedBuilder()
            .setTitle('⭐ Ordre Majeur')
            .setDescription('Aucun ordre majeur en cours.')
            .setColor(0xFBC02D)
            .setTimestamp();
    } else {
        const ordre = obj[0];
        const expirationTimestamp = Math.floor(new Date(ordre.expiration).getTime() / 1000);
        const publishedTimestamp = Math.floor(new Date(ordre.published).getTime() / 1000);

        embed = new EmbedBuilder()
            .setTitle(`⭐ ${ordre.title}`)
            .setDescription(ordre.briefing)
            .setColor(0xFBC02D)
            .setThumbnail('https://media.steampowered.com/steamcommunity/public/images/apps/553850/553850.jpg')
            .addFields(
                { name: '📋 Description', value: ordre.description || 'Aucune description fournie', inline: false },
                { name: '🏅 Récompense', value: `**${ordre.reward.amount.toLocaleString()}** médailles de Super Citoyen`, inline: true },
                { name: '⏳ Expire', value: `<t:${expirationTimestamp}:R>\n(<t:${expirationTimestamp}:F>)`, inline: true },
                { name: '📅 Publié', value: `<t:${publishedTimestamp}:F>`, inline: true }
            )
            .setFooter({ text: 'HellDivers Assistant • Pour la Démocratie !' })
            .setTimestamp();
    }

    const refreshButton = new ButtonBuilder()
        .setCustomId('refresh_ordre')
        .setLabel('🔄 Actualiser')
        .setStyle(ButtonStyle.Primary);

    const row = new ActionRowBuilder().addComponents(refreshButton);

    return {
        embeds: [embed],
        components: [row]
    };
}

async function ordreCommand(interaction, CONFIG, log, faireRequeteWrapper) {
    await interaction.deferReply();

    try {
        const obj = await faireRequeteWrapper('assignments', CONFIG, {
            cacheTtlMs: CONFIG.api.cacheTtlMs.assignments
        });

        const payload = createOrdrePayload(obj);
        await interaction.editReply(payload);
    } catch (error) {
        throw new Error(`Échec ordre: ${error.message}`);
    }
}

async function planeteCommand(interaction, CONFIG, log, faireRequeteWrapper) {
    await interaction.deferReply();
    
    const nomPlanete = interaction.options.getString('nom');
    
    try {
        const obj = await faireRequeteWrapper('planets', CONFIG, {
            cacheTtlMs: CONFIG.api.cacheTtlMs.planets
        });
        
        const planete = obj.find(p => 
            p.name.toLowerCase() === nomPlanete.toLowerCase()
        );
        
        if (!planete) {
            const embed = new EmbedBuilder()
                .setTitle('🔍 Planète introuvable')
                .setDescription(`Aucune planète nommée **"${nomPlanete}"** n'a été trouvée.`)
                .setColor(0xD32F2F)
                .setTimestamp();
            return interaction.editReply({ embeds: [embed] });
        }
        
        const color = FACTION_COLORS[planete.currentOwner] || 0x808080;
        const emoji = FACTION_EMOJIS[planete.currentOwner] || '❓';
        const owner = planete.currentOwner || 'Inconnu';
        
        const healthPercent = planete.health ? Math.round(planete.health * 100) : 0;
        const healthBar = createProgressBar(planete.health || 0, 1);
        const players = formatNumber(planete.statistics?.players || 0);
        const maxHealth = planete.maxHealth ? planete.maxHealth.toLocaleString() : 'N/A';
        const regen = planete.regenPerSecond ? planete.regenPerSecond.toFixed(2) : '0';
        
        const embed = new EmbedBuilder()
            .setTitle(`${emoji} ${planete.name}`)
            .setColor(color)
            .setDescription(`**Secteur :** ${planete.sector || 'Inconnu'}\n**Propriétaire :** ${owner} ${emoji}`)
            .addFields(
                { name: '👥 Joueurs actifs', value: players, inline: true },
                { name: '❤️ Santé', value: `${healthPercent}%\n\`${healthBar}\``, inline: true },
                { name: '📊 Max Health', value: maxHealth, inline: true },
                { name: '🔄 Régénération', value: `${regen}/s`, inline: true },
                { name: '🌐 Biome', value: planete.biome || 'Inconnu', inline: true },
                { name: '⚠️ Danger', value: planete.hazard ? `${planete.hazard.type || 'Inconnu'} (${planete.hazard.level || '?'})` : 'Aucun', inline: true }
            )
            .setFooter({ text: 'HellDivers Assistant • Données en temps réel' })
            .setTimestamp();
        
        if (planete.position) {
            embed.addFields({
                name: '📍 Position Galactique',
                value: `X: ${planete.position.x.toFixed(3)}, Y: ${planete.position.y.toFixed(3)}`,
                inline: false
            });
        }
        
        // Ajouter les stats détaillées si disponibles
        if (planete.statistics) {
            const stats = planete.statistics;
            embed.addFields({
                name: '📈 Statistiques Détaillées',
                value: [
                    `💀 Tués: ${formatNumber(stats.kills || 0)}`,
                    `☠️ Morts: ${formatNumber(stats.deaths || 0)}`,
                    `🎯 Précision: ${stats.accuracy ? (stats.accuracy * 100).toFixed(1) + '%' : 'N/A'}`,
                    `🤝 Revives: ${formatNumber(stats.revives || 0)}`,
                    `💥 Friendlies: ${formatNumber(stats.friendlies || 0)}`,
                    `⏱️ Temps de jeu: ${stats.missionTime ? Math.round(stats.missionTime / 3600) + 'h' : 'N/A'}`
                ].join(' • '),
                inline: false
            });
        }
        
        await interaction.editReply({ embeds: [embed] });
    } catch (error) {
        throw new Error(`Échec planète: ${error.message}`);
    }
}

async function planeteAutocomplete(interaction, CONFIG) {
    try {
        const obj = await faireRequete('planets', CONFIG, {
            cacheTtlMs: CONFIG.api.cacheTtlMs.planets
        });
        
        const focused = interaction.options.getFocused().toLowerCase();
        const choices = obj
            .filter(p => p.name.toLowerCase().includes(focused))
            .slice(0, 25)
            .map(p => ({ name: p.name, value: p.name }));
        
        await interaction.respond(choices);
    } catch (error) {
        await interaction.respond([]);
    }
}

async function statusCommand(interaction, CONFIG, log, faireRequeteWrapper, faireRequeteFailFast) {
    // Pas d'API call - lecture cache uniquement pour être instantané (<100ms)
    const api = require('./api');
    const apiCache = api.apiCache;
    const getRequestTimestamps = api.getRequestTimestamps;
    
    const cacheSize = apiCache.size;
    const rateLimitInfo = getRequestTimestamps ? getRequestTimestamps().length : 0;
    
    // Compter les entrées par type depuis le cache
    let planetCount = 0, dispatchCount = 0, assignmentCount = 0;
    let planetFresh = false, dispatchFresh = false, assignmentFresh = false;
    const now = Date.now();
    
    for (const [url, entry] of apiCache) {
        if (url.includes('/planets')) {
            planetCount = Array.isArray(entry.data) ? entry.data.length : 0;
            planetFresh = entry.expiresAt > now;
        } else if (url.includes('/dispatches')) {
            dispatchCount = Array.isArray(entry.data) ? entry.data.length : 0;
            dispatchFresh = entry.expiresAt > now;
        } else if (url.includes('/assignments')) {
            assignmentCount = Array.isArray(entry.data) ? entry.data.length : 0;
            assignmentFresh = entry.expiresAt > now;
        }
    }
    
    const allFresh = planetFresh && dispatchFresh && assignmentFresh;
    
    const embed = new EmbedBuilder()
        .setTitle('📊 Statut du Bot & API HellDivers 2')
        .setDescription(allFresh 
            ? '✅ **Tous les systèmes sont opérationnels** (cache frais)'
            : '⚠️ **Données depuis le cache** (API non interrogée)')
        .setColor(allFresh ? 0x388E3C : 0xFBC02D)
        .setThumbnail('https://media.steampowered.com/steamcommunity/public/images/apps/553850/553850.jpg')
        .addFields(
            { name: '🌍 Planètes', value: planetCount > 0 ? `**${planetCount}** en cache ${planetFresh ? '✅' : '⏳'}` : '❌ Pas de cache', inline: true },
            { name: '📜 Dispatches', value: dispatchCount > 0 ? `**${dispatchCount}** en cache ${dispatchFresh ? '✅' : '⏳'}` : '❌ Pas de cache', inline: true },
            { name: '⭐ Ordres Majeurs', value: assignmentCount > 0 ? `**${assignmentCount}** en cache ${assignmentFresh ? '✅' : '⏳'}` : '❌ Pas de cache', inline: true },
            { name: '💾 Cache API', value: `**${cacheSize}** entrées en mémoire`, inline: true },
            { name: '⏱️ Rate Limit', value: `**${rateLimitInfo}/5** requêtes dans la fenêtre`, inline: true },
            { name: '🔄 Dernier check', value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: true }
        )
        .setFooter({ text: 'HellDivers Assistant • Source: api.helldivers2.dev (cache uniquement)' })
        .setTimestamp();
    
    await interaction.reply({ embeds: [embed] });
}

async function helpCommand(interaction, CONFIG, log, faireRequeteWrapper, faireRequeteFailFast) {
    const commands = loadCommands();
    
    const embed = new EmbedBuilder()
        .setTitle('🤖 HellDivers Assistant - Guide des Commandes')
        .setDescription('Bienvenue Helldiver ! Voici toutes les commandes disponibles pour servir la Démocratie :')
        .setColor(0x388E3C)
        .setThumbnail('https://media.steampowered.com/steamcommunity/public/images/apps/553850/553850.jpg')
        .setFooter({ text: 'HellDivers Assistant • Pour la Super Terre !' })
        .setTimestamp();
    
    const categories = {
        '🗺️ Guerre Galactique': ['map'],
        '📜 Haut Commandement': ['dispatch', 'ordre'],
        '⚙️ Utilitaires': ['help']
    };

    for (const [category, cmdNames] of Object.entries(categories)) {
        const fields = cmdNames
            .map(name => commands.find(c => c.name === name))
            .filter(Boolean)
            .map(cmd => ({
                name: `</${cmd.name}:${cmd.id || 'id'}>`,
                value: cmd.description,
                inline: true
            }));

        if (fields.length > 0) {
            embed.addFields({ name: category, value: '\u200B', inline: false });
            fields.forEach(f => embed.addFields(f));
        }
    }

    embed.addFields({
        name: '💡 Astuces',
        value: [
            '• Les données sont mises en cache (30s-60s) pour respecter les limites de l\'API',
            '• Toutes les commandes sont éphémères (visibles seulement par vous)'
        ].join('\n'),
        inline: false
    });
    
    await interaction.reply({ embeds: [embed], ephemeral: true });
}

// === RELOAD & RESTART HANDLERS ===

async function reloadCommand(interaction, CONFIG, log, faireRequeteWrapper, faireRequeteFailFast) {
    // Recharger config.json
    delete require.cache[require.resolve('./config.json')];
    const newConfig = require('./config.json');

    // Mettre à jour la CONFIG en place
    Object.assign(CONFIG, {
        chemins: newConfig.chemins,
        couleursFaction: newConfig.couleursFaction,
        parametresImage: newConfig.parametresImage,
        parametresDiscord: {
            nom_salon: newConfig.nom_salon,
            token: newConfig.token,
        },
        api: newConfig.api,
        cron: newConfig.cron,
        cacheCleanupIntervalMs: newConfig.cacheCleanupIntervalMs
    });
    
    // Vider le cache API
    const { apiCache } = require('./api');
    apiCache.clear();
    
    // Recharger les commandes slash
    const { loadCommands, createSlashCommandBuilder } = require('./commands');
    const commands = loadCommands();
    const builders = commands.map(createSlashCommandBuilder);
    
    try {
        await interaction.client.application.commands.set(builders.map(b => b.toJSON()));
    } catch (error) {
        logError(log, error, { type: 'reload_commands' });
    }
    
    log.info({ commands_count: commands.length }, 'Configuration rechargée');
    
    const embed = {
        title: '🔄 Configuration rechargée',
        color: 0x388E3C,
        fields: [
            { name: 'Config', value: 'config.json rechargé', inline: true },
            { name: 'Cache API', value: 'Vidé', inline: true },
            { name: 'Slash commands', value: `${commands.length} enregistrées`, inline: true }
        ],
        timestamp: new Date().toISOString()
    };
    
    await interaction.reply({ embeds: [embed], ephemeral: true });
}

async function restartCommand(interaction, CONFIG, log, faireRequeteWrapper, faireRequeteFailFast) {
    await interaction.reply({ content: '🔄 Redémarrage du bot en cours...', ephemeral: true });
    
    log.warn('Redémarrage demandé via commande slash');
    
    // Exit propre - le process manager (PM2, systemd, ou script) doit relancer
    process.exit(0);
}

const commandHandlers = {
    map: mapCommand,
    dispatches: dispatchesCommand,
    ordre: ordreCommand,
    planete: planeteCommand,
    planeteAutocomplete: planeteAutocomplete,
    status: statusCommand,
    help: helpCommand,
    reload: reloadCommand,
    restart: restartCommand
};

module.exports = {
    handleInteraction,
    loadCommands,
    createSlashCommandBuilder,
    commandHandlers,
    createProgressBar,
    formatNumber,
    createOrdrePayload,
    createDispatchesPayload,
    getLocalizedDispatchMessage
};