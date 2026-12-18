// Test the color parsing
const couleurHex = "0x4CAF50FF";
const couleur = parseInt(couleurHex, 16);
const rgb = couleur & 0xFFFFFF;
const hexColor = "#" + rgb.toString(16).padStart(6, "0");
console.log("hexColor:", hexColor);
console.log("alpha:", ((couleur >> 24) & 0xFF) / 255);
