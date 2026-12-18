// Debug color parsing
const colors = {
    Humans: 0x388E3CFF,
    Automaton: 0xD32F2FFF,
    Terminids: 0xFBC02DFF,
    Illuminate: 0x1976D2FF
};

for (const [name, color] of Object.entries(colors)) {
    console.log(`\n${name}: 0x${color.toString(16)}`);
    console.log("  .toString(16):", color.toString(16));
    console.log("  & 0xFFFFFF:", (color & 0xFFFFFF).toString(16));
    console.log("  >> 24:", ((color >> 24) & 0xFF).toString(16));
    console.log("  & 0xFF:", (color & 0xFF).toString(16));
    console.log("  >>> 24:", ((color >>> 24) & 0xFF).toString(16));
    
    // What the original code produced
    const originalHex = '#' + color.toString(16).padStart(6, '0');
    console.log("  Original code produces:", originalHex);
    
    // What my fix produces
    const rgb = color & 0xFFFFFF;
    const myHex = '#' + rgb.toString(16).padStart(6, '0');
    const alpha = ((color >> 24) & 0xFF) / 255;
    console.log("  My fix produces:", myHex, "alpha=", alpha.toFixed(2));
}