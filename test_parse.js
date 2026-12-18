// Test parseCouleur function
function parseCouleur(color) {
    let rgb;
    let a;

    if (typeof color === "string") {
        const s = color.replace("#", "");
        rgb = parseInt(s.slice(0, 6).padStart(6, '0'), 16);
        a = s.length >= 8 ? parseInt(s.slice(6, 8), '16') : 255;
    } else {
        rgb = (color >>> 8) & 0xFFFFFF;
        a = color & 0xFF;
    }

    return {
        hex: '#' + rgb.toString(16).padStart(6, '0'),
        alpha: (a / 255).toFixed(2)
    };
}

const configColors = { Humans: 0x4CAF50FF, Automaton: 0xD32F2FFF, Terminids: 0xFBC02DFF, Illuminate: 0x2196F3FF };
const textColor = 0xFFFFFFFF;

console.log("Planet colors (used for circles on map):");
for (const [name, c] of Object.entries(configColors)) {
    console.log("  " + name + ": " + parseCouleur(c).hex);
}

console.log("\nLegend square colors (used for legend background):");
for (const [name, c] of Object.entries(configColors)) {
    console.log("  " + name + ": " + parseCouleur(c).hex);
}

console.log("\nText color (for legend labels):");
console.log("  White: " + parseCouleur(textColor).hex);