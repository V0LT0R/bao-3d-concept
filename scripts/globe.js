import topojson from 'topojson-client'
import atlas from 'world-atlas/countries-50m.json' with { type: 'json' }
import sharp from 'sharp'

// Rasterize Natural Earth land polygons into an equirectangular point mask.
const rings = []
function collect(geometry) {
  if (geometry.type === 'Polygon') rings.push(...geometry.coordinates)
  else if (geometry.type === 'MultiPolygon') rings.push(...geometry.coordinates.flat())
}
topojson.feature(atlas, atlas.objects.countries).features.forEach((f) => collect(f.geometry))
const path = rings
  .map(
    (ring) =>
      'M' +
      ring.map(([x, y]) => [(720 + x * 4).toFixed(2), (360 - y * 4).toFixed(2)].join(' ')).join('L') +
      'Z',
  )
  .join('')
const svg = `<svg width="1440" height="720" xmlns="http://www.w3.org/2000/svg"><path fill="white" fill-rule="evenodd" d="${path}"/></svg>`
await sharp(Buffer.from(svg)).resize(720).png({ palette: true }).toFile('public/art/land.png')
