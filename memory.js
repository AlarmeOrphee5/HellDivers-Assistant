const fs = require('fs');

function lireMemoire(cheminDocument) {
    return new Promise((resolve, reject) => {
        if (fs.existsSync(cheminDocument)) {
            try {
                const contenuFichier = fs.readFileSync(cheminDocument, 'utf8');
                const memoirelu = JSON.parse(contenuFichier);
                resolve(memoirelu);
            } catch (error) { resolve(false); }
        } else { 
            reject(new Error("Le fichier de mémoire n'existe pas."));
        } 
    });
}

function ecrireMemoire(chemin, categorieAmodifier, nouveauTexte) { 
    return new Promise((resolve) => { 
        if (fs.existsSync(chemin)) { 
            try { 
                const contenu = fs.readFileSync(chemin, 'utf-8');
                const data = JSON.parse(contenu);
                data[categorieAmodifier] = nouveauTexte;
                fs.writeFileSync(chemin, JSON.stringify(data, null, 4));
                resolve(true);
            } catch (error) { 
                resolve(false);
            } 
        } else { 
            resolve(false);
        }
    });
}

module.exports = { lireMemoire, ecrireMemoire };