import sharp from 'sharp'
import { readdirSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

// The portrait is available on the local installation only.
const dir = process.argv[2] || '.reference/BAO/03-Visuals'
for (const dest of ['.local', 'public/art']) mkdirSync(dest, { recursive: true })
for (const name of readdirSync(dir)) {
  if (!/^0[1-7]-.+\.png$/.test(name)) continue
  const id = Number(name[1]) - 1
  const dest = id ? 'public/art/' + id + '.webp' : '.local/portrait.webp'
  await sharp(join(dir, name)).webp({ quality: 92 }).toFile(dest)
}
