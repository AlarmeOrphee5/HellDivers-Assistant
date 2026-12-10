const fs = require('fs');
const path = require('path');
const pino = require('pino');

// Configuration depuis config.json
const config = require('./config.json');
const logFilePath = config.chemins?.logs || './logs/logs.txt';
const logDir = path.dirname(logFilePath);

// Assurer que le dossier de logs existe
if (!fs.existsSync(logDir)) {
    fs.mkdirSync(logDir, { recursive: true });
}

// Configuration du transport fichier (JSON lines)
const fileTransport = pino.transport({
    target: 'pino/file',
    options: {
        destination: logFilePath,
        mkdir: true,
        append: true
    }
});

// Configuration du transport console (pretty en dev, JSON en prod)
const isDev = process.env.NODE_ENV !== 'production';
const consoleTransport = isDev 
    ? pino.transport({
        target: 'pino-pretty',
        options: {
            colorize: true,
            translateTime: 'HH:MM:ss Z',
            ignore: 'pid,hostname',
            singleLine: false
        }
    })
    : pino.transport({
        target: 'pino/file',
        options: { destination: 1 } // stdout
    });

// Créer le logger principal
const logger = pino({
    level: config.logLevel || (isDev ? 'debug' : 'info'),
    base: {
        service: 'helldivers-bot',
        version: require('./package.json').version || '1.0.0'
    },
    timestamp: () => `,"time":"${new Date().toISOString()}"`,
    formatters: {
        level: (label) => {
            return { level: label.toUpperCase() };
        }
    }
}, pino.multistream([
    { stream: fileTransport },
    { stream: consoleTransport }
]));

// Niveaux personnalisés pour Discord
const discordLevels = {
    trace: 10,
    debug: 20,
    info: 30,
    warn: 40,
    error: 50,
    fatal: 60
};

// Créer des loggers enfants pour chaque module
function createChildLogger(moduleName, meta = {}) {
    return logger.child({ module: moduleName, ...meta });
}

// Fonction de compatibilité avec l'ancien API
function creerLogs(chemins, texte) {
    // Ancien format : simple append vers fichier
    const temp = new Date();
    const date = temp.getFullYear()+"-"+(temp.getMonth()+1)+"-"+temp.getDate();
    const heure = (temp.getHours()<10?'0':'') + temp.getHours()+":"+(temp.getMinutes()<10?'0':'') + temp.getMinutes()+":"+(temp.getSeconds()<10?'0':'') + temp.getSeconds();
    fs.appendFile(chemins.logs, "\n"+date+" "+heure+" : "+texte, function (err) { if (err) console.error(err); });
}

// Logger spécialisé pour les erreurs Discord (avec contexte)
function createDiscordLogger() {
    return createChildLogger('discord');
}

function createApiLogger() {
    return createChildLogger('api');
}

function createCronLogger() {
    return createChildLogger('cron');
}

function createCommandLogger(commandName) {
    return createChildLogger('command', { command: commandName });
}

// Helper pour logger les erreurs avec stack trace
function logError(logger, error, context = {}) {
    const err = error instanceof Error ? error : new Error(String(error));
    logger.error({ 
        err: {
            message: err.message,
            stack: err.stack,
            name: err.name
        },
        ...context
    }, err.message);
}

// Helper pour logger les requêtes API
function logApiRequest(logger, endpoint, durationMs, status, fromCache = false) {
    logger.info({
        endpoint,
        duration_ms: durationMs,
        status,
        from_cache: fromCache,
        type: 'api_request'
    }, `API ${endpoint} ${status} ${durationMs}ms${fromCache ? ' (cached)' : ''}`);
}

// Helper pour logger les commandes slash
function logCommand(logger, commandName, userId, guildId, durationMs, success, error = null) {
    const level = success ? 'info' : 'error';
    logger[level]({
        command: commandName,
        user_id: userId,
        guild_id: guildId,
        duration_ms: durationMs,
        success,
        error: error?.message,
        type: 'slash_command'
    }, `Command /${commandName} ${success ? 'succeeded' : 'failed'} ${durationMs}ms`);
}

// Helper pour logger les cron jobs
function logCron(logger, jobName, durationMs, success, error = null) {
    const level = success ? 'info' : 'warn';
    logger[level]({
        job: jobName,
        duration_ms: durationMs,
        success,
        error: error?.message,
        type: 'cron_job'
    }, `Cron ${jobName} ${success ? 'completed' : 'failed'} ${durationMs}ms`);
}

module.exports = {
    // Logger principal
    logger,
    
    // Compatibilité ancienne API
    creerLogs,
    
    // Loggers enfants par module
    createChildLogger,
    createDiscordLogger,
    createApiLogger,
    createCronLogger,
    createCommandLogger,
    
    // Helpers spécialisés
    logError,
    logApiRequest,
    logCommand,
    logCron,
    
    // Niveaux
    levels: discordLevels
};