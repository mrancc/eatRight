const sharp = require('sharp')
const fs = require('fs')
const path = require('path')

const staticDir = path.join(__dirname, '../static')
const icons = [
  'tab-home',
  'tab-home-active',
  'tab-recipes',
  'tab-recipes-active',
  'tab-history',
  'tab-history-active',
  'tab-profile',
  'tab-profile-active'
]

async function convertSvgToPng(name) {
  const svgPath = path.join(staticDir, `${name}.svg`)
  const pngPath = path.join(staticDir, `${name}.png`)
  
  const svgBuffer = fs.readFileSync(svgPath)
  
  await sharp(svgBuffer)
    .resize(81, 81)
    .png()
    .toFile(pngPath)
  
  console.log(`✅ ${name}.svg → ${name}.png`)
}

async function main() {
  console.log('开始转换 SVG → PNG...')
  for (const icon of icons) {
    await convertSvgToPng(icon)
  }
  console.log('✅ 全部转换完成！')
}

main().catch(err => {
  console.error('转换失败:', err.message)
  process.exit(1)
})
