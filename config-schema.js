const { z } = require('zod');

// Schéma de validation pour config.json
const ConfigSchema = z.object({
    nom_salon: z.string().min(1).default('helldivers-2'),
    token: z.string().min(1),
    chemins: z.object({
        memoire: z.string().default('./data/memoire.json'),
        logs: z.string().default('./logs/logs.txt'),
        fondImage: z.string().default('./image/base.png'),
        imageGeneree: z.string().default('./image/mapconflit.png')
    }),
    couleursFaction: z.object({
        Humans: z.string().regex(/^0x[0-9A-Fa-f]{6,8}$/).default('0x388E3CFF'),
        Automaton: z.string().regex(/^0x[0-9A-Fa-f]{6,8}$/).default('0xD32F2FFF'),
        Terminids: z.string().regex(/^0x[0-9A-Fa-f]{6,8}$/).default('0xFBC02DFF'),
        Illuminate: z.string().regex(/^0x[0-9A-Fa-f]{6,8}$/).default('0x1976D2FF')
    }),
    parametresImage: z.object({
        rayon: z.number().int().positive().default(10),
        tailleImage: z.number().int().positive().max(2000).default(1400),
        bordure: z.number().int().nonnegative().default(10),
        couleurBordure: z.string().regex(/^0x[0-9A-Fa-f]{6,8}$/).default('0x1A1A2EFF'),
        couleurStationSpatiale: z.string().regex(/^0x[0-9A-Fa-f]{6,8}$/).default('0x808080FF')
    }),
    api: z.object({
        baseUrl: z.string().url().default('https://api.helldivers2.dev/api/v1'),
        endpoints: z.object({
            planets: z.string().startsWith('/').default('/planets'),
            dispatches: z.string().startsWith('/').default('/dispatches'),
            assignments: z.string().startsWith('/').default('/assignments'),
            spaceStations: z.string().startsWith('/').default('/space-stations')
        }),
        headers: z.object({
            'X-Super-Client': z.string().default('Discord-HellDivers-Linker-LCQL'),
            'X-Super-Contact': z.string().default('NoContact'),
            'Content-Type': z.string().default('application/json'),
            'Accept-Language': z.string().default('fr-FR')
        }),
        timeoutMs: z.number().int().positive().max(30000).default(10000),
        retry: z.object({
            maxRetries: z.number().int().nonnegative().default(3),
            baseDelayMs: z.number().int().positive().default(2000)
        }),
        cacheTtlMs: z.object({
            planets: z.number().int().positive().default(30000),
            dispatches: z.number().int().positive().default(60000),
            assignments: z.number().int().positive().default(60000),
            default: z.number().int().positive().default(30000)
        })
    }),
    cron: z.object({
        dispatches: z.string().default('*/10 * * * *'),
        assignments: z.string().default('0 * * * *'),
        mapConflit: z.string().default('0 */2 * * *')
    }),
    cacheCleanupIntervalMs: z.number().int().positive().default(300000),
    logLevel: z.enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal']).default('info')
});

// Schéma pour la CONFIG interne (après transformation)
const InternalConfigSchema = z.object({
    chemins: z.object({
        memoire: z.string(),
        logs: z.string(),
        fondImage: z.string(),
        imageGeneree: z.string()
    }),
    couleursFaction: z.object({
        Humans: z.string(),
        Automaton: z.string(),
        Terminids: z.string(),
        Illuminate: z.string()
    }),
    parametresImage: z.object({
        rayon: z.number(),
        tailleImage: z.number(),
        bordure: z.number(),
        couleurBordure: z.string(),
        couleurStationSpatiale: z.string()
    }),
    parametresDiscord: z.object({
        nom_salon: z.string(),
        token: z.string()
    }),
    api: z.object({
        baseUrl: z.string(),
        endpoints: z.object({
            planets: z.string(),
            dispatches: z.string(),
            assignments: z.string(),
            spaceStations: z.string()
        }),
        headers: z.record(z.string()),
        timeoutMs: z.number(),
        retry: z.object({
            maxRetries: z.number(),
            baseDelayMs: z.number()
        }),
        cacheTtlMs: z.object({
            planets: z.number(),
            dispatches: z.number(),
            assignments: z.number(),
            default: z.number()
        })
    }),
    cron: z.object({
        dispatches: z.string(),
        assignments: z.string(),
        mapConflit: z.string()
    }),
    cacheCleanupIntervalMs: z.number(),
    logLevel: z.string()
});

function validateConfig(rawConfig) {
    // Valider le JSON brut
    const parsed = ConfigSchema.parse(rawConfig);

    // Construire la CONFIG interne (copie directe sans logique serveurTest)
    const CONFIG = {
        chemins: parsed.chemins,
        couleursFaction: parsed.couleursFaction,
        parametresImage: parsed.parametresImage,
        parametresDiscord: {
            nom_salon: parsed.nom_salon,
            token: parsed.token,
        },
        api: parsed.api,
        cron: parsed.cron,
        cacheCleanupIntervalMs: parsed.cacheCleanupIntervalMs,
        logLevel: parsed.logLevel
    };

    // Valider la CONFIG finale
    InternalConfigSchema.parse(CONFIG);

    return CONFIG;
}

module.exports = {
    validateConfig,
    ConfigSchema,
    InternalConfigSchema
};