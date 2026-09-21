const sharp = require("sharp")
const path = require("path")
const fs = require("fs")

const input = path.join(__dirname, "..", "public", "icon.svg")
const outDir = path.join(__dirname, "..", "public")

async function main() {
  for (const size of [192, 512]) {
    const output = path.join(outDir, `icon-${size}.png`)
    await sharp(input)
      .resize(size, size, { fit: "contain", background: { r: 15, g: 15, b: 26, alpha: 1 } })
      .png()
      .toFile(output)
    console.log(`Generated ${output}`)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
