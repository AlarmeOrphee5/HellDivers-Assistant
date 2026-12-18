// Read specific lines from image.js
const fs = require("fs");
const lines = fs.readFileSync("image.js", "utf8").split("\n");

// Print lines 88-120 (the functions)
for (let i = 87; i < 120 && i < lines.length; i++) {
    console.log((i+1) + ": " + lines[i]);
}