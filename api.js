const https = require('https');

// Cache simple en mémoire avec TTL
const apiCache = new Map();

// Rate limiter: 5 requêtes / 10 secondes (sliding window)
const rateLimitWindow = 10000; // 10 secondes
const rateLimitMax = 5;
const requestTimestamps = [];

function getRequestTimestamps() {
    return requestTimestamps;
}

function waitForRateLimit() {
    return new Promise((resolve) => {
        const check = () => {
            const now = Date.now();
            // Nettoyer les timestamps plus anciens que la fenêtre
            while (requestTimestamps.length > 0 && now - requestTimestamps[0] >= rateLimitWindow) {
                requestTimestamps.shift();
            }
            
            if (requestTimestamps.length < rateLimitMax) {
                requestTimestamps.push(now);
                resolve();
            } else {
                // Attendre jusqu'à ce que le plus ancien expire
                const oldest = requestTimestamps[0];
                const waitTime = rateLimitWindow - (now - oldest) + 50; // +50ms marge
                setTimeout(check, waitTime);
            }
        };
        check();
    });
}

// Gérer le 429 avec retry-after header
function handleRateLimitResponse(resp, attempt, executeRequest, baseDelayMs) {
    // Lire le header retry-after (en secondes ou timestamp HTTP-date)
    const retryAfter = resp.headers['retry-after'];
    let waitMs = baseDelayMs * Math.pow(2, attempt); // backoff exponentiel par défaut
    
    if (retryAfter) {
        const parsed = parseInt(retryAfter, 10);
        if (!isNaN(parsed)) {
            // retry-after en secondes
            waitMs = parsed * 1000 + 100; // +100ms marge
        } else {
            // retry-after en date HTTP (rare)
            const date = new Date(retryAfter);
            if (!isNaN(date.getTime())) {
                waitMs = Math.max(0, date.getTime() - Date.now()) + 100;
            }
        }
    }
    
    console.log(`[API] Rate limited (429). Waiting ${waitMs}ms before retry ${attempt + 1}`);
    setTimeout(executeRequest, waitMs);
}

function getCacheKey(url) {
    return url;
}

function getFromCache(url) {
    const key = getCacheKey(url);
    const entry = apiCache.get(key);
    if (!entry) return null;
    const now = Date.now();
    if (now > entry.expiresAt) {
        apiCache.delete(key);
        return null;
    }
    return entry.data;
}

function setCache(url, data, ttlMs) {
    const key = getCacheKey(url);
    apiCache.set(key, {
        data,
        expiresAt: Date.now() + ttlMs
    });
}

// Nettoyage périodique du cache
function startCacheCleanup(intervalMs) {
    setInterval(() => {
        const now = Date.now();
        for (const [key, entry] of apiCache.entries()) {
            if (now > entry.expiresAt) apiCache.delete(key);
        }
    }, intervalMs);
}

async function faireRequete(endpoint, CONFIG, options = {}) {
    const { 
        maxRetries = CONFIG.api.retry.maxRetries, 
        baseDelayMs = CONFIG.api.retry.baseDelayMs,
        timeoutMs = Math.min(CONFIG.api.timeoutMs, 8000), // Max 8s par tentative
        cacheTtlMs = CONFIG.api.cacheTtlMs.default,
        useCache = true,
        failFast = false // Si true: 1 tentative rapide, puis cache périmé ou array vide
    } = options;

    // Construire l'URL complète depuis la config
    const url = CONFIG.api.baseUrl + CONFIG.api.endpoints[endpoint];
    if (!url) {
        return Promise.reject(new Error(`Endpoint inconnu: ${endpoint}`));
    }

    // Vérifier le cache (même périmé pour failFast)
    const cachedEntry = apiCache.get(url);
    const hasFreshCache = cachedEntry && Date.now() <= cachedEntry.expiresAt;
    const hasStaleCache = cachedEntry; // Même périmé

    if (useCache && hasFreshCache) {
        return Promise.resolve(cachedEntry.data);
    }

    // Mode failFast: UNE SEULE tentative, PAS de rate limit, timeout court (2s), retour immédiat
    if (failFast) {
        const effectiveTimeout = Math.min(timeoutMs, 2000);
        return new Promise((resolve) => {
            const reqOptions = {
                headers: CONFIG.api.headers 
            };

            const req = https.get(url, reqOptions, (resp) => { 
                let data = '';
                
                // En failFast: on ne gère PAS 429/503, on retourne vide direct
                if (resp.statusCode !== 200) {
                    console.log(`[API] failFast: status ${resp.statusCode}, returning empty array`);
                    resolve([]);
                    return;
                } 
                resp.on('data', (chunk) => { data += chunk; });
                resp.on('end', () => {
                    if (!data) {
                        console.log(`[API] failFast: empty response, returning empty array`);
                        resolve([]);
                        return;
                    } 
                    try { 
                        const parsed = JSON.parse(data);
                        if (useCache) setCache(url, parsed, cacheTtlMs);
                        resolve(parsed);
                    } catch (error) {
                        console.log(`[API] failFast: parse error, returning empty array`);
                        resolve([]);
                    } 
                });
            });
            
            req.on('error', (err) => {
                console.log(`[API] failFast: network error, returning empty array`);
                resolve([]);
            });
            req.setTimeout(effectiveTimeout, () => {
                req.destroy();
                console.log(`[API] failFast: timeout, returning empty array`);
                resolve([]);
            });
        });
    }

    // Mode normal: avec rate limiter, retry, cache
    await waitForRateLimit();

    const effectiveMaxRetries = maxRetries;
    const effectiveTimeout = timeoutMs;

    return new Promise((resolve, reject) => {
        let attempt = 0;

        const executeRequest = () => {
            attempt++;
            const requestStart = Date.now();
            
            const reqOptions = {
                headers: CONFIG.api.headers 
            };

            const req = https.get(url, reqOptions, (resp) => { 
                let data = '';
                
                // Gérer 429 (rate limit) avec header retry-after
                if (resp.statusCode === 429) {
                    handleRateLimitResponse(resp, attempt, executeRequest, baseDelayMs);
                    return;
                }
                
                // Gérer 503 (service unavailable) - API en maintenance
                if (resp.statusCode === 503) {
                    // Retry avec backoff
                    const delay = baseDelayMs * Math.pow(2, attempt);
                    console.log(`[API] 503 Service Unavailable, retry in ${delay}ms`);
                    setTimeout(executeRequest, delay);
                    return;
                }
                
                if (resp.statusCode !== 200) {
                    const err = new Error(`Statut HTTP inattendu : ${resp.statusCode}`);
                    err.statusCode = resp.statusCode;
                    return handleError(err);
                } 
                resp.on('data', (chunk) => { data += chunk; });
                resp.on('end', () => {
                    if (!data) {
                        return handleError(new Error('réponse vide reçue du serveur'));
                    } 
                    try { 
                        const parsed = JSON.parse(data);
                        // Mettre en cache si succès
                        if (useCache) setCache(url, parsed, cacheTtlMs);
                        resolve(parsed);
                    } catch (error) {
                        handleError(error);
                    } 
                });
            });
            
            req.on('error', handleError);
            req.setTimeout(effectiveTimeout, () => {
                req.destroy();
                handleError(new Error('Requete expirée (timeout)'));
            });

            function handleError(err) {
                const duration = Date.now() - requestStart;
                if (attempt < effectiveMaxRetries) {
                    const delay = baseDelayMs * Math.pow(2, attempt - 1);
                    setTimeout(executeRequest, delay);
                } else {
                    // Échec définitif: retourner cache périmé si dispo
                    if (useCache && hasStaleCache) {
                        resolve(cachedEntry.data);
                    } else {
                        reject(err);
                    }
                }
            }
        };

        executeRequest();
    });
}

module.exports = {
    faireRequete,
    startCacheCleanup,
    apiCache,
    getFromCache,
    setCache,
    getRequestTimestamps
};