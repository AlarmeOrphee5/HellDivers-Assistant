// Check color byte order
const colors = {
    Humans: 0x4CAF50FF,
    Automaton: 0xD32F2FFF,
    Terminids: 0xFBC02DFF,
    Illuminate: 0x2196F3FF
};

console.log("Color format analysis (assuming 0xRRGGBBAA):");
console.log("");

for (const [name, color] of Object.entries(colors)) {
    console.log(`${name}: 0x${color.toString(16).toUpperCase()}`);
    
    // Extract bytes assuming RRGGBBAA format
    const r = (color >> 24) & 0xFF;
    const g = (color >> 16) & 0xFF;
    const b = (color >> 8) & 0xFF;
    const a = color & 0xFF;
    
    console.log(`  RRGGBBAA: R=0x${r.toString(16)}, G=0x${g.toString(16)}, B=0x${b.toString(16)}, A=0x${a.toString(16)}`);
    console.log(`  Decimal: R=${r}, G=${g}, B=${b}, A=${a}`);
    
    // Current (buggy) extraction: color & 0xFFFFFF
    const buggy = color & 0xFFFFFF;
    console.log(`  Buggy (color & 0xFFFFFF): 0x${buggy.toString(16).padStart(6, '0')}`);
    
    // Correct extraction: (color >>> 8) & 0xFFFFFF
    const correct = (color >>> 8) & 0xFFFFFF;
    console.log(`  Correct ((color>>>8)&0xFFFFFF): 0x${correct.toString(16).padStart(6, '0')}`);
    console.log("");
}