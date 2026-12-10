const { faireRequete } = require('./api');
const { genererImageGalaxieComplete } = require('./image');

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

function convertirTexteDiscord(texte) {
    return texte.replace(/<i(?:=[^>]*)?>/g, '*')
    .replace(/<\/i>/g, '*')
    .replace(/<b>/g, '**')
    .replace(/<\/b>/g, '**');
} 

async function genererImageGalaxie(CONFIG, faireRequeteFn, failFast = false) {
    try {
        const planetes = await recupPlanette(CONFIG.parametresImage.tailleImage, CONFIG.parametresImage.tailleImage, CONFIG, faireRequeteFn, failFast);
        
        // Générer l'image complète avec Sharp (planètes + légende en une passe)
        await genererImageGalaxieComplete(
            CONFIG.chemins.fondImage,
            planetes,
            CONFIG.couleursFaction,
            CONFIG,
            CONFIG.chemins.imageGeneree
        );
        
        return CONFIG.chemins.imageGeneree;
    } catch (err) {
        throw new Error("Erreur lors de la génération de l'image : " + err);
    } 
}

module.exports = {
    recupPlanette,
    convertirTexteDiscord,
    genererImageGalaxie
};