// Test the color parsing
const couleurHex = "0x4CAF50FF";
const couleur = parseInt(couleurHex, 16);
console.log("couleur (parseInt):", couleur.toString(16));
console.log("couleur & 0xFFFFFF:", (couleur & 0xFFFFFF).toString(16));
console.log("((couleur >> 24) & 0xFF):", ((couleur >> 24) & 0xFF));
console.log("");

// Test with the actual number
const couleur2 = 0x4CAF50FF;
console.log("couleur2 direct:", couleur2.toString(16));
console.log("couleur2 & 0xFFFFFF:", (couleur2 & 0xFFFFFF).toString(16));
console.log("((couleur2 >> 24) & 0xFF):", ((couleur2 >> 24) & 0xFF));
console.log("");
