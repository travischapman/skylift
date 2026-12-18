import { readFileSync } from "node:fs";
import sharp from "sharp";

const svg = readFileSync(new URL("../public/icons/icon.svg", import.meta.url));

await sharp(svg).resize(192, 192).png().toFile("public/icons/icon-192.png");
await sharp(svg).resize(512, 512).png().toFile("public/icons/icon-512.png");
await sharp(svg).resize(180, 180).png().toFile("public/icons/apple-touch-icon.png");

const padded = await sharp(svg).resize(380, 380).png().toBuffer();
await sharp({
  create: { width: 512, height: 512, channels: 4, background: "#79c8ff" },
})
  .composite([{ input: padded, gravity: "centre" }])
  .png()
  .toFile("public/icons/icon-maskable-512.png");

console.log("icons ready");
