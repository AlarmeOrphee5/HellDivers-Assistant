// Test text color extraction
function createTextSVGColor(color) {
    const rgb = (color >>> 8) & 0xFFFFFF;
    const hexColor = "#" + rgb.toString(16).padStart(6, "0");
    const alpha = ((color >> 24) & 0xFF) / 255;
    return { hex: hexColor, alpha: alpha };
}

console.log("Text color 0xFFFFFFFF:", createTextSVGColor(0xFFFFFFFF));
console.log("Text color 0x4CAF50FF:", createTextSVGColor(0x4CAF50FF));
console.log("Text color 0xD32F2FFF:", createTextSVGColor(0xD32F2FFF));
console.log("Text color 0xFBC02DFF:", createTextSVGColor(0xFBC02DFF));
console.log("Text color 0x2196F3FF:", createTextSVGColor(0x2196F3FF));
