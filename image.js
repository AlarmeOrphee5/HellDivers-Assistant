const sharp = require('sharp');
const fs = require('fs').promises;

/**
 * Dessine un cercle plein via SVG overlay
 */
function createCircleSVG(x, y, radius, color) {
    const hexColor = '#' + color.toString(16).padStart(6, '0');
    const alpha = ((color >> 24) & 0xFF) / 255;
    return `<circle cx="${x}" cy="${y}" r="${radius}" fill="${hexColor}" fill-opacity="${alpha.toFixed(2)}" />`;
}

/**
 * Dessine un rectangle plein via SVG overlay
 */
function createRectSVG(x, y, width, height, color) {
    const hexColor = '#' + color.toString(16).padStart(6, '0');
    const alpha = ((color >> 24) & 0xFF) / 255;
    return `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${hexColor}" fill-opacity="${alpha.toFixed(2)}" />`;
}

/**
 * Dessine un carré plein via SVG overlay
 */
function createSquareSVG(x, y, size, color) {
    return createRectSVG(x, y, size, size, color);
}

/**
 * Dessine du texte via SVG overlay
 */
function createTextSVG(x, y, text, fontSize = 32, color = 0xFFFFFFFF) {
    const hexColor = '#' + color.toString(16).padStart(6, '0');
    const alpha = ((color >> 24) & 0xFF) / 255;
    // Use a more robust font stack with explicit DejaVu Sans and fallbacks
    // No double quotes inside to avoid XML parsing issues
    const fontFamily = 'DejaVu Sans, DejaVuSans, Noto Sans, Liberation Sans, Arial Unicode MS, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif';
    return `<text x="${x}" y="${y + fontSize * 0.75}" font-family="${fontFamily}" font-size="${fontSize}" fill="${hexColor}" fill-opacity="${alpha.toFixed(2)}">${text}</text>`;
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
    const elements = planetes.map(p => createCircleSVG(p.x, p.y, rayon, p.couleur));
    const overlaySVG = createOverlaySVG(1, 1, elements); // width/height will be set by Sharp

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
        { cle: 'Humans', label: 'Libéré' },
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
        const couleurHex = couleursFaction[item.cle];
        
        if (!couleurHex) continue;

        const couleur = typeof couleurHex === 'string' ? parseInt(couleurHex, 16) : couleurHex;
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
 * Génère l'image complète de la galaxie (planètes + légende)
 */
async function genererImageGalaxieComplete(baseImagePath, planetes, couleursFaction, config, outputPath) {
    // Charger l'image de base pour obtenir ses dimensions
    const baseImage = sharp(baseImagePath);
    const metadata = await baseImage.metadata();
    const { width: imageWidth, height: imageHeight } = metadata;

    const rayon = config.parametresImage.rayon;

    // Étape 1: Dessiner les planètes
    const elements = planetes.map(p => createCircleSVG(p.x, p.y, rayon, p.couleur));
    const planetesSVG = createOverlaySVG(imageWidth, imageHeight, elements);

    // Étape 2: Préparer la légende
    const marge = 20;
    const tailleCarre = 24;
    const espaceVertical = 38;
    const espaceHorizontal = 10;
    const fontSize = 28;

    const legendeItems = [
        { cle: 'Humans', label: 'Libéré' },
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
        const couleurHex = couleursFaction[item.cle];
        
        if (!couleurHex) continue;

        const couleur = typeof couleurHex === 'string' ? parseInt(couleurHex, 16) : couleurHex;
        const y = startY + i * espaceVertical;
        const xCarre = startX;
        const xTexte = startX + tailleCarre + espaceHorizontal;

        legendeElements.push(createSquareSVG(xCarre, y, tailleCarre, couleur));
        legendeElements.push(createTextSVG(xTexte, y, item.label, fontSize, 0xFFFFFFFF));
    }

    const legendeSVG = createOverlaySVG(imageWidth, imageHeight, legendeElements);

    // Étape 3: Composer tout en une passe
    return sharp(baseImagePath)
        .composite([
            { input: Buffer.from(planetesSVG), blend: 'over' },
            { input: Buffer.from(legendeSVG), blend: 'over' }
        ])
        .toFile(outputPath);
}

module.exports = {
    dessinerPlanetes,
    dessinerLegende,
    genererImageGalaxieComplete
};