// Debug planet colors vs legend colors
const fs = require("fs");
const content = fs.readFileSync("image.js", "utf8");

console.log("=== createCircleSVG (for planets) ===");
// Find this function
const lines = content.split("\n");
let inCircle = false;
for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes("function createCircleSVG")) {
        inCircle = true;
    }
    if (inCircle) {
        console.log((i+1) + ": " + lines[i]);
        if (lines[i].includes("}") && i > 0 && !lines[i+1].match(/^\s*\/\*/)) {
            inCircle = false;
            if (i > 5) break; // Only print the function
        }
    }
}

console.log("\n=== createRectSVG (for legend background) ===");
let inRect = false;
for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes("function createRectSVG")) {
        inRect = true;
    }
    if (inRect) {
        console.log((i+1) + ": " + lines[i]);
        if (lines[i].includes("}") && i > 0 && !lines[i+1].match(/^\s*\/\*/)) {
            inRect = false;
            break;
        }
    }
}

console.log("\n=== createTextSVG (for legend text) ===");
let inText = false;
for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes("function createTextSVG")) {
        inText = true;
    }
    if (inText) {
        console.log((i+1) + ": " + lines[i]);
        if (lines[i].includes("}") && i > 0 && !lines[i+1].match(/^\s*\/\*/)) {
            inText = false;
            break;
        }
    }
}