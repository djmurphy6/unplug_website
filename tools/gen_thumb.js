const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const THUMB_WIDTH = 400; // thumbnails display around 110px wide, so this stays sharp on high-DPI screens

// Paths are built from this file's location, so it works from any folder
const ROOT = path.join(__dirname, "..");
const IMAGES_DIR = path.join(ROOT, "images");
const THUMBS_DIR = path.join(IMAGES_DIR, "thumbs");
const MANIFEST = path.join(ROOT, "images.json");

const force = process.argv.includes("--force"); // regenerate every thumbnail

async function main() {
  const names = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
  fs.mkdirSync(THUMBS_DIR, { recursive: true });

  let made = 0;
  let skipped = 0;
  const missing = [];
  const failed = [];

  for (const name of names) {
    const source = path.join(IMAGES_DIR, name);
    const output = path.join(THUMBS_DIR, name);

    if (!fs.existsSync(source)) {
      missing.push(name);
      continue;
    }
    if (!force && fs.existsSync(output)) {
      skipped++;
      continue;
    }

    try {
      await sharp(source)
        .rotate() // respects the phone's orientation tag
        .resize({ width: THUMB_WIDTH, withoutEnlargement: true })
        .toFile(output);
      made++;
    } catch (error) {
      failed.push(`${name} (${error.message})`);
    }
  }

  console.log(`Created ${made} thumbnails, skipped ${skipped} that already exist.`);
  if (missing.length) {
    console.warn(`Listed in images.json but not found in images/: ${missing.join(", ")}`);
  }
  if (failed.length) {
    console.warn(`Could not process: ${failed.join("; ")}`);
  }
}

main().catch((error) => {
  console.error("Could not generate thumbnails.", error.message);
  process.exit(1);
});