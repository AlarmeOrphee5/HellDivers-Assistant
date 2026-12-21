const sharp = require('sharp');
const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');
const opentype = require('opentype.js');

/**
 * Chemins candidats pour la police du texte, testés dans l'ordre.
 * Tu peux forcer une police avec la variable d'environnement LEGENDE_FONT,
 * ou déposer un fichier DejaVuSans.ttf dans ./fonts à côté de ce fichier.
 */
const FONT_CANDIDATES = [
    // 1. Variable d'environnement (optionnel, pour forcer une police)
    process.env.LEGENDE_FONT,
    // 2. Police locale dans le projet (ce qui garantit que cela fonctionne)
    path.join(__dirname, 'fonts', 'Arial.ttf'),
    // 3. Autres chemins de secours selon les plateformes
    ...(process.platform === 'win32'
        ? ['C:\\Windows\\Fonts\\segoeui.ttf', 'C:\\Windows\\Fonts\\arial.ttf']
        : process.platform === 'darwin'
        ? ['/System/Library/Fonts/Sidebar/Arial.ttf', '/System/Library/Fonts/LastResort.ttf']
        : ['/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf']
    ),
].filter(Boolean);

let fontCache; // undefined = pas encore cherché, null = introuvable

/**
 * Charge la première police trouvée (mise en cache)
 */
function chargerPolice() {
    if (fontCache !== undefined) return fontCache;

    fontCache = null;
    for (const chemin of FONT_CANDIDATES) {
        try {
            if (!fsSync.existsSync(chemin)) continue;
            const buf = fsSync.readFileSync(chemin);
            const arrayBuffer = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
            fontCache = opentype.parse(arrayBuffer);
            console.log(`[image.js] Police chargée : ${chemin}`);
            break;
        } catch (err) {
            console.warn(`[image.js] Police illisible (${chemin}) : ${err.message}`);
        }
    }

    if (!fontCache) {
        console.warn('[image.js] Aucune police trouvée, le texte risque de ne pas s\'afficher.');
    }
    return fontCache;
}

/**
 * Convertit une couleur en { hex: '#rrggbb', alpha: '0.00'..'1.00' }.
 * Formats acceptés :
 *  - nombre 0xRRGGBBAA
 *  - string "RRGGBB" ou "RRGGBBAA" (avec ou sans '#'), ou "0xRRGGBB" / "0xRRGGBBAA", opaque si pas d'alpha
 */
function parseCouleur(color) {
    let rgb;
    let a;

    if (typeof color === 'string') {
        // Gérer le préfixe "0x" éventuel
        let s = color.replace('#', '');
        if (s.startsWith('0x') || s.startsWith('0X')) {
            s = s.slice(2);
        }
        rgb = parseInt(s.slice(0, 6).padStart(6, '0'), 16);
        a = s.length >= 8 ? parseInt(s.slice(6, 8), 16) : 255;
    } else {
        rgb = (color >>> 8) & 0xFFFFFF;
        a = color & 0xFF;
    }

    return {
        hex: '#' + rgb.toString(16).padStart(6, '0'),
        alpha: (a / 255).toFixed(2)
    };
}

/**
 * Échappe les caractères spéciaux XML pour le texte injecté dans le SVG
 */
function escapeXml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

/**
 * Dessine un cercle plein via SVG overlay
 */
function createCircleSVG(x, y, radius, color) {
    const { hex, alpha } = parseCouleur(color);
    return `<circle cx="${x}" cy="${y}" r="${radius}" fill="${hex}" fill-opacity="${alpha}" />`;
}

/**
 * Dessine un rectangle plein via SVG overlay
 */
function createRectSVG(x, y, width, height, color) {
    const { hex, alpha } = parseCouleur(color);
    return `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${hex}" fill-opacity="${alpha}" />`;
}

/**
 * Dessine un carré plein via SVG overlay
 */
function createSquareSVG(x, y, size, color) {
    return createRectSVG(x, y, size, size, color);
}

/**
 * Dessine une flèche (ligne + tête) via SVG overlay
 * @param {number} x1 - X de départ
 * @param {number} y1 - Y de départ
 * @param {number} x2 - X d'arrivée
 * @param {number} y2 - Y d'arrivée
 * @param {number|string} color - Couleur de la flèche
 * @param {number} epaisseur - Épaisseur de la ligne
 * @param {number} tailleTete - Taille de la tête de flèche
 */
function createArrowSVG(x1, y1, x2, y2, color, epaisseur = 3, tailleTete = 12) {
    const { hex, alpha } = parseCouleur(color);
    const dx = x2 - x1;
    const dy = y2 - y1;
    const angle = Math.atan2(dy, dx);

    // Ligne
    const ligne = `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${hex}" stroke-width="${epaisseur}" stroke-opacity="${alpha}" />`;

    // Tête de flèche (triangle à l'extrémité)
    const xPointe = x2;
    const yPointe = y2;
    const x1Aile = x2 - tailleTete * Math.cos(angle - 0.4);
    const y1Aile = y2 - tailleTete * Math.sin(angle - 0.4);
    const x2Aile = x2 - tailleTete * Math.cos(angle + 0.4);
    const y2Aile = y2 - tailleTete * Math.sin(angle + 0.4);

    const tete = `<polygon points="${xPointe},${yPointe} ${x1Aile},${y1Aile} ${x2Aile},${y2Aile}" fill="${hex}" fill-opacity="${alpha}" />`;

    return `<g>${ligne}${tete}</g>`;
}

/**
 * Dessine du texte via SVG overlay.
 * Le texte est converti en tracé vectoriel (<path>) avec opentype.js :
 * le rendu ne dépend plus des polices système vues par librsvg.
 * Si aucune police n'est trouvée, repli sur une balise <text> classique.
 */
function createTextSVG(x, y, text, fontSize = 32, color = 0xFFFFFFFF) {
    const { hex, alpha } = parseCouleur(color);
    const baseline = y + fontSize * 0.75;
    const font = chargerPolice();

    if (font) {
        const tracé = font.getPath(String(text), x, baseline, fontSize);
        const d = tracé.toPathData(2);
        return `<path d="${d}" fill="${hex}" fill-opacity="${alpha}" />`;
    }

    const fontFamily = 'DejaVu Sans, Liberation Sans, Verdana, Arial, Helvetica, sans-serif';
    return `<text x="${x}" y="${baseline}" font-family="${fontFamily}" font-size="${fontSize}" fill="${hex}" fill-opacity="${alpha}">${escapeXml(text)}</text>`;
}

/**
 * Génère un SVG complet avec tous les éléments à dessiner
 */
function createOverlaySVG(width, height, elements) {
    const svgElements = elements.join('\n');
    return `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">${svgElements}</svg>`;
}

/**
 * Dessine les planètes (cercles) sur l'image de base
 */
async function dessinerPlanetes(imageBuffer, planetes, rayon, outputPath) {
    const { width, height } = await sharp(imageBuffer).metadata();
    const elements = planetes.map(p => createCircleSVG(p.x, p.y, rayon, p.couleur));
    const overlaySVG = createOverlaySVG(width, height, elements);

    return sharp(imageBuffer)
        .composite([{
            input: Buffer.from(overlaySVG),
            blend: 'over'
        }])
        .toFile(outputPath);
}

/**
 * Dessine la légende (carrés + texte) sur l'image
 */
async function dessinerLegende(imageBuffer, couleursFaction, imageWidth, imageHeight, outputPath) {
    const marge = 20;
    const tailleCarre = 24;
    const espaceVertical = 38;
    const espaceHorizontal = 10;
    const fontSize = 28;

    const legendeItems = [
        { cle: 'Humans', label: 'Humains' },
        { cle: 'Terminids', label: 'Terminides' },
        { cle: 'Automaton', label: 'Automatons' },
        { cle: 'Illuminate', label: 'Poulpes' }
    ];

    // Position de départ (bas à gauche)
    const startX = marge;
    const startY = imageHeight - marge - (legendeItems.length * espaceVertical);

    // Fond noir semi-transparent derrière la légende
    const largeurLegende = 220;
    const hauteurLegende = legendeItems.length * espaceVertical + marge;
    const elements = [
        createRectSVG(startX - 10, startY - 10, largeurLegende, hauteurLegende, 0x000000B2)
    ];

    for (let i = 0; i < legendeItems.length; i++) {
        const item = legendeItems[i];
        const couleur = couleursFaction[item.cle];

        if (couleur === undefined || couleur === null || couleur === '') continue;

        const y = startY + i * espaceVertical;
        const xCarre = startX;
        const xTexte = startX + tailleCarre + espaceHorizontal;

        // Carré de couleur
        elements.push(createSquareSVG(xCarre, y, tailleCarre, couleur));

        // Texte en blanc
        elements.push(createTextSVG(xTexte, y, item.label, fontSize, 0xFFFFFFFF));
    }

    const overlaySVG = createOverlaySVG(imageWidth, imageHeight, elements);

    return sharp(imageBuffer)
        .composite([{
            input: Buffer.from(overlaySVG),
            blend: 'over'
        }])
        .toFile(outputPath);
}

/**
 * Génère l'image complète de la galaxie (planètes + station(s) spatiale(s) + attaques + légende + cadre)
 * @param {Array|null} stationPositions - Tableau de { x, y } en pixels absolus, ou null
 * @param {Array|null} attaques - Tableau de { from: {x,y}, to: {x,y} }, ou null
 */
async function genererImageGalaxieComplete(baseImagePath, planetes, couleursFaction, config, outputPath, stationPositions = null, attaques = null) {
    // Charger l'image de base pour obtenir ses dimensions
    const baseImage = sharp(baseImagePath);
    const metadata = await baseImage.metadata();
    const { width: imageWidth, height: imageHeight } = metadata;

    const rayon = config.parametresImage.rayon;
    const couleurStation = config.parametresImage.couleurStationSpatiale ?? 0x808080FF;
    const couleurAttaque = 0xB22222CC; // rouge feu plus sombre et semi-transparent (moins pétant)

    // Étape 1: Dessiner les flèches d'invasion (derrière les planètes pour rester lisible)
    const elements = [];
    if (attaques && Array.isArray(attaques)) {
        for (const att of attaques) {
            // Ligne plus épaisse et tête plus grande pour bien voir le sens de l'attaque
            elements.push(createArrowSVG(att.from.x, att.from.y, att.to.x, att.to.y, couleurAttaque, 4, 18));
        }
    }

    // Étape 2: Dessiner les planètes
    planetes.forEach(p => elements.push(createCircleSVG(p.x, p.y, rayon, p.couleur)));

    // Étape 3: Dessiner le(s) point(s) de station spatiale (DSS) au-dessus de leur(s) planète(s)
    // Le point est plus petit que celui d'une planète normale pour rester discret
    if (stationPositions && Array.isArray(stationPositions)) {
        for (const pos of stationPositions) {
            elements.push(createCircleSVG(pos.x, pos.y, Math.max(4, rayon / 2), couleurStation));
        }
    }

    const planetesSVG = createOverlaySVG(imageWidth, imageHeight, elements);

    // Étape 2: Préparer la légende
    const marge = 20;
    const tailleCarre = 24;
    const espaceVertical = 38;
    const espaceHorizontal = 10;
    const fontSize = 28;

    const legendeItems = [
        { cle: 'Humans', label: 'Humains' },
        { cle: 'Terminids', label: 'Terminides' },
        { cle: 'Automaton', label: 'Automatons' },
        { cle: 'Illuminate', label: 'Poulpes' }
    ];

    const startX = marge;
    const startY = imageHeight - marge - (legendeItems.length * espaceVertical);
    const largeurLegende = 220;
    const hauteurLegende = legendeItems.length * espaceVertical + marge;

    const legendeElements = [
        createRectSVG(startX - 10, startY - 10, largeurLegende, hauteurLegende, 0x000000B2)
    ];

    for (let i = 0; i < legendeItems.length; i++) {
        const item = legendeItems[i];
        const couleur = couleursFaction[item.cle];

        if (couleur === undefined || couleur === null || couleur === '') continue;

        const y = startY + i * espaceVertical;
        const xCarre = startX;
        const xTexte = startX + tailleCarre + espaceHorizontal;

        legendeElements.push(createSquareSVG(xCarre, y, tailleCarre, couleur));
        legendeElements.push(createTextSVG(xTexte, y, item.label, fontSize, 0xFFFFFFFF));
    }

    const legendeSVG = createOverlaySVG(imageWidth, imageHeight, legendeElements);

    // Étape 3: Composer tout en une passe
    let image = sharp(baseImagePath)
        .composite([
            { input: Buffer.from(planetesSVG), blend: 'over' },
            { input: Buffer.from(legendeSVG), blend: 'over' }
        ]);

    // Étape 4: Ajouter un cadre (bordure) autour de l'image, toujours présent
    // que la carte vienne de la commande /map ou de l'envoi automatique cron.
    const bordure = config.parametresImage.bordure ?? 10;
    const couleurBordure = config.parametresImage.couleurBordure
        ? parseCouleurInt(config.parametresImage.couleurBordure)
        : { r: 26, g: 26, b: 46 }; // #1A1A2E (couleur de l'embed)

    image = image.extend({
        top: bordure,
        bottom: bordure,
        left: bordure,
        right: bordure,
        background: couleurBordure
    });

    return image.toFile(outputPath);
}

/**
 * Convertit une couleur hex (0xRRGGBB ou 0xRRGGBBAA) en objet { r, g, b, alpha? } pour sharp.
 */
function parseCouleurInt(color) {
    const s = String(color).replace('#', '').replace(/^0x/, '');
    const hex = s.slice(0, 6).padStart(6, '0');
    return {
        r: parseInt(hex.slice(0, 2), 16),
        g: parseInt(hex.slice(2, 4), 16),
        b: parseInt(hex.slice(4, 6), 16)
    };
}

module.exports = {
    dessinerPlanetes,
    dessinerLegende,
    genererImageGalaxieComplete
};
