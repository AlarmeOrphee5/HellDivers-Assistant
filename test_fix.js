// Test the fixed color extraction
const fs = require("fs");
const content = fs.readFileSync("image.js", "utf8");

// Extract the functions manually for testing
function createRectSVG(x, y, width, height, color) {
    // Extract RGB components (skip alpha byte, get RRGGBB from 0xRRGGBBAA)
    const rgb = (color >>> 8) & 0xFFFFFF;
    const hexColor = '#' + rgb.toString(16).padStart(6, '0');
    const alpha = ((color >> 24) & 0xFF) / 255;
    return '<rect x="' + x + '" y="' + y + '" width="' + width + '" height="' + height + '" fill="' + hexColor + '" fill-opacity="' + alpha.toFixed(2) + '" />';
}

function createTextSVG(x, y, text, fontSize = 32, color = 0xFFFFFFFF) {
    // Extract RGB components (skip alpha byte, get RRGGBB from 0xRRGGBBAA)
    const rgb = (color >>> 8) & 0xFFFFFF;
    const hexColor = '#' + rgb.toString(16).padStart(6, '0');
    const alpha = ((color >> 24) & 0xFF) / 255;
    return '<text x="' + x + '" y="' + (y + fontSize * 0.75) + '" font-family="Arial, Helvetica, sans-serif" font-size="' + fontSize + '" fill="' + hexColor + '" fill-opacity="' + alpha.toFixed(2) + '">' + text + '</text>';
}

// Test with actual faction colors from config
const testColors = {
    Humans: 0x4CAF50FF,
    Automaton: 0xD32F2FFF,
    Terminids: 0xFBC02DFF,
    Illuminate: 0x2196F3FF
};

console.log("Testing createRectSVG with corrected color extraction:");
for (const [name, color] of Object.entries(testColors)) {
    console.log(name + ":", createRectSVG(20, 20, 24, 24, color));
}

console.log("");
console.log("Testing createTextSVG with white text (0xFFFFFFFF):");
console.log(createTextSVG(20, 20, "Test", 28, 0xFFFFFFFF));
