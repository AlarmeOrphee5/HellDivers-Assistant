// Test full legend generation
const sharp = require("sharp");
const fs = require("fs");

async function testFullGeneration() {
    const config = JSON.parse(fs.readFileSync("config.json", "utf8"));
    
    // Generate a test image with just the legend
    try {
        // First create a small test image
        const baseImg = sharp("image/base.png");
        const metadata = await baseImg.metadata();
        
        // Try generating just the legend part
        const { genererImageGalaxieComplete } = require("./image");
        
        // Use empty planet list to just test legend
        await genererImageGalaxieComplete(
            "image/base.png",
            [],  // no planets
            config.couleursFaction,
            config,
            "./image/test_legend_only.png"
        );
        console.log("Legend-only image generated");
        
        // Check the output exists and has reasonable size
        const outputStats = fs.statSync("./image/test_legend_only.png");
        console.log("Output file size:", outputStats.size, "bytes");
    } catch (err) {
        console.error("Error during generation:", err.message);
        console.error(err.stack);
    }
}
testFullGeneration();
