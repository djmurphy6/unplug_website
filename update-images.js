const fs = require("fs");
const sharp = require("sharp");

const THUMB_WIDTH = 400;   // thumbnails display around 110px wide, so this stays sharp on high-DPI screens

async function main() {
  fs.mkdirSync("images/thumbs", { recursive: true });

  const names = fs.readdirSync("images")
    .filter((f) => /\.(avif|gif|jpe?g|png|webp)$/i.test(f))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }));

  fs.writeFileSync("images.json", JSON.stringify(names, null, 2) + "\n");
  console.log(`Wrote ${names.length} images to images.json`);

  let made = 0;
  for (const name of names) {
    const out = `images/thumbs/${name}`;
    if (fs.existsSync(out)) continue;            // skip thumbnails that already exist
    await sharp(`images/${name}`)
      .rotate()                                   // respects the phone's orientation tag
      .resize({ width: THUMB_WIDTH, withoutEnlargement: true })
      .toFile(out);
    made++;
  }
  console.log(`Created ${made} new thumbnails`);
}

main();