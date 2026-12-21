const { faireRequete } = require('./api');
const { genererImageGalaxieComplete } = require('./image');

console.log("[galaxy.js] Fichier config résolu :", require.resolve('./config.json'));

async function recupPlanette(largeur, hauteur, CONFIG, faireRequeteFn, failFast = false) {
    try {
        const obj = await faireRequeteFn('planets', CONFIG, {
            cacheTtlMs: CONFIG.api.cacheTtlMs.planets,
            failFast: failFast
        });
        if (!obj || obj.length === 0) return [];
        let listeplanette = [];
        obj.forEach(planetteDetails => {
            if (planetteDetails.position && 
                typeof planetteDetails.position.x === 'number' && 
                typeof planetteDetails.position.y === 'number') {
                const xAbsolu = ((planetteDetails.position.x + 1) / 2) * largeur;
                const yAbsolu = ((-planetteDetails.position.y + 1) / 2) * hauteur;
                
                // Convertir la couleur hex string en nombre (config.json stocke des strings)
                const couleurHex = CONFIG.couleursFaction[planetteDetails.currentOwner];
                const couleur = typeof couleurHex === 'string' ? parseInt(couleurHex, 16) : (couleurHex || 0x000000FF);
                
                let newP = {
                    x: xAbsolu, 
                    y: yAbsolu, 
                    couleur: couleur,
                };
                listeplanette.push(newP);
            }
        });
        return listeplanette;
    } catch (error) {
        throw new Error("Erreur survenue dans recupPlanette : " + error);
    }
}

/**
 * Récupère les positions de toutes les stations spatiales (DSS) sur la carte galactique.
 * Retourne un tableau de { x, y } en pixels absolus, ou [] si indisponible.
 */
async function recupStationsSpatiales(largeur, hauteur, CONFIG, faireRequeteFn, failFast = false) {
    try {
        console.log("[galaxy.js] === Recherche station(s) spatiale(s) ===");
        console.log("[galaxy.js] URL appelée :", CONFIG.api.baseUrl + CONFIG.api.endpoints['spaceStations']);

        const obj = await faireRequeteFn('spaceStations', CONFIG, {
            cacheTtlMs: CONFIG.api.cacheTtlMs.default,
            failFast: failFast
        });

        console.log("[galaxy.js] Résultat raw space-stations :", JSON.stringify(obj, null, 2));

        if (!obj || obj.length === 0) return [];

        const positions = [];

        for (const station of obj) {
            if (!station.planet || !station.planet.position) continue;

            const xAbsolu = ((station.planet.position.x + 1) / 2) * largeur;
            const yAbsolu = ((-station.planet.position.y + 1) / 2) * hauteur;

            positions.push({ x: xAbsolu, y: yAbsolu });
        }

        return positions;
    } catch (error) {
        console.warn("[galaxy.js] Erreur récupération station spatiale : " + error.message);
        return [];
    }
}

function convertirTexteDiscord(texte) {
    return texte.replace(/<i(?:=[^>]*)?>/g, '*')
    .replace(/<\/i>/g, '*')
    .replace(/<b>/g, '**')
    .replace(/<\/b>/g, '**');
} 

async function genererImageGalaxie(CONFIG, faireRequeteFn, failFast = false) {
    try {
        const taille = CONFIG.parametresImage.tailleImage;

        // Récupérer planètes ET station(s) spatiale(s) en parallèle
        const [planetes, stationPositions] = await Promise.all([
            recupPlanette(taille, taille, CONFIG, faireRequeteFn, failFast),
            recupStationsSpatiales(taille, taille, CONFIG, faireRequeteFn, failFast)
        ]);

        // Générer l'image complète avec Sharp (planètes + station(s) spatiale(s) + légende en une passe)
        await genererImageGalaxieComplete(
            CONFIG.chemins.fondImage,
            planetes,
            CONFIG.couleursFaction,
            CONFIG,
            CONFIG.chemins.imageGeneree,
            stationPositions
        );

        return CONFIG.chemins.imageGeneree;
    } catch (err) {
        throw new Error("Erreur lors de la génération de l'image : " + err);
    }
}

module.exports = {
    recupPlanette,
    recupStationsSpatiales,
    recupStationSpatiale: recupStationsSpatiales, // alias pour compatibilité
    convertirTexteDiscord,
    genererImageGalaxie
};