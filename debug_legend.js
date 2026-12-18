// Debug legend visibility
const fs = require("fs");
const content = fs.readFileSync("image.js", "utf8");

// Find the legend-related sections
console.log("=== Legend items ===");
const legendeMatch = content.match(/\{ cle: .Humans., label: .Humains. \}/g);
console.log(legendeMatch);

console.log("\n=== createTextSVG calls in legend ===");
const textSVGMatches = content.match(/createTextSVG\([^)]+\)/g);
console.log(textSVGMatches);

console.log("\n=== Text color in legend calls ===");
// Find createTextSVG with 0xFFFFFFFF
const regex = /createTextSVG\([^)]*0xFFFFFFFF[^)]*\)/g;
const textSVGWhiteMatches = content.match(regex);
console.log(textSVGWhiteMatches);

console.log("\n=== createSquareSVG calls in legend ===");
const squareMatches = content.match(/createSquareSVG\([^)]+\)/g);
console.log(squareMatches);