// Debug legend positioning
const fs = require("fs");
const content = fs.readFileSync("image.js", "utf8");
const lines = content.split("\n");

console.log("=== Legend positioning ===");
for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.includes("startY") || line.includes("startX") || 
        line.includes("espaceVertical") || line.includes("fontSize") ||
        line.includes("xCarre") || line.includes("xTexte") || 
        line.includes("tailleCarre") || line.includes("espaceHorizontal") ||
        line.includes("largeurLegende") || line.includes("hauteurLegende")) {
        console.log((i+1) + ": " + line);
    }
}