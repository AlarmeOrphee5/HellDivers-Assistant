const { genererImageGalaxieComplete } = require("./image");
const config = require("./config.json");

async function test() {
    try {
        const result = await genererImageGalaxieComplete(
            config.chemins.fondImage,
            [], // empty planet list, just test legend
            config.couleursFaction,
            config,
            "./image/test_legend_output.png"
        );
        console.log("Image generated successfully");
    } catch (err) {
        console.error("Error:", err.message);
    }
}
test();
