import * as T from '../vendor/three.module.js'
import { waterfront } from './flight.js'

// The first two views share the window opening as their origin. The street
// view uses the same origin for its perspective projection onto the block.
function texture(image) {
  const plate = new T.Texture(image)
  plate.anisotropy = 4
  plate.needsUpdate = true
  return plate
}
function surface(plate, geometry, paint) {
  const material = new T.ShaderMaterial({
    transparent: true,
    side: T.DoubleSide,
    forceSinglePass: true,
    uniforms: { plate: { value: plate }, alpha: { value: 1 } },
    vertexShader: `varying vec2 v; varying vec3 p;
      void main(){
        v=uv;
        p=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `uniform sampler2D plate;
      uniform float alpha;
      varying vec2 v; varying vec3 p;
      ${paint}`,
  })
  const scene = new T.Scene()
  scene.add(new T.Mesh(geometry, material))
  return scene
}

// Batch the wall panels and their returns. Each vertex carries a position
// and a pixel in the corresponding architectural texture.
function panels() {
  const vertices = [],
    uv = []
  function quad(a, b, c, d) {
    for (const [x, y, z, u, v] of [a, b, c, a, c, d]) {
      vertices.push(x, y, z)
      uv.push(u / 1672, 1 - v / 941)
    }
  }
  function finish() {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    return geometry
  }
  return { quad, finish }
}

function study(image) {
  const { quad, finish } = panels()
  const back = -waterfront.wall - 1.5
  const corners = (x, top, bottom, z, u, v, b) => [
    [-x, top, z, u, v],
    [x, top, z, 1672 - u, v],
    [x, bottom, z, 1672 - u, b],
    [-x, bottom, z, u, b],
  ]
  const wall = corners(9.9, 6.5, -4.78, back, 292, 76, 764)
  quad(...wall)
  function join(inner, outer) {
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      quad(inner[i], outer[i], outer[j], inner[j])
    }
  }
  // Recessed shelves, desk top and the short reveal leading to the sill.
  const shelves = corners(13.45, 7.34, -4.78, back + 1.33, 28, 5, 839)
  const room = corners(13.48, 7.38, -7.75, back + 1.33, 0, 0, 941)
  join(wall, shelves)
  join(shelves, room)
  join(room, corners(9, 6.5, -6.5, -0.1, 4, 4, 936))
  return surface(
    image,
    finish(),
    `void main(){
    vec3 color=texture2D(plate,v).rgb;
    float shadow=1.-.87*smoothstep(-16.2,-14.5,p.z);
    gl_FragColor=vec4(color*shadow,alpha);
  }`,
  )
}

function facade(image) {
  const { quad, finish } = panels()
  // Project brickwork onto a wall with genuinely raised limestone pilasters,
  // sills and lintels, leaving the picture window open all the way through.
  const columns = [
    [247, 0],
    [680, 0],
    [686, 1.05],
    [728, 1.05],
    [734, 0],
    [782, 0],
    [891, 0],
    [940, 0],
    [946, 1.05],
    [985, 1.05],
    [991, 0],
    [1426, 0],
  ]
  const rows = [[22, 0]]
  for (const top of [32, 214, 396, 578, 760]) {
    rows.push(
      [top, 0],
      [top + 3, 0.64],
      [top + 14, 0.64],
      [top + 18, 0],
      [top + 23, -0.83],
      [top + 146, -0.83],
      [top + 150, 0.87],
      [top + 160, 0.87],
      [top + 164, 0],
    )
  }
  rows.push([941, 0])
  const vertex = ([x, dx], [y, dy]) => [(x - 836.5) * 0.1, (480.5 - y) * 0.1, dx + dy * (dx ? 0.14 : 1), x, y]
  for (let i = 1; i < columns.length; i++) {
    const left = columns[i - 1],
      right = columns[i]
    for (let j = 1; j < rows.length; j++) {
      const top = rows[j - 1],
        bottom = rows[j]
      if (left[0] === 782 && top[0] === 419) continue
      quad(vertex(left, top), vertex(right, top), vertex(right, bottom), vertex(left, bottom))
    }
  }
  const wall = surface(
    image,
    finish(),
    `void main(){
    vec3 color=texture2D(plate,v).rgb;
    float reveal=smoothstep(-.9,.65,p.z);
    color*=mix(vec3(.85,.91,1.02),vec3(1.06,1.05,1.04),reveal);
    // Keep the centre window solid as detail recedes from the outer bays.
    float d=max(abs(p.x)/59.,abs(p.y)/46.);
    float edge=1.-smoothstep(.89,1.,d);
    float detail=smoothstep(d*.75,d*.75+.25,alpha);
    gl_FragColor=vec4(color,edge*detail);
  }`,
  )
  // Bronze profiles around the open centre pane, with a deep stone sill.
  const trim = new T.MeshStandardMaterial({ color: 0x40342d, metalness: 0.42, roughness: 0.36 })
  for (const s of [-1, 1]) {
    const vertical = new T.Mesh(new T.BoxGeometry(0.27, 12.54, 1.38), trim)
    vertical.position.set(s * 5.53, 0, -1.35)
    wall.add(vertical)
    const rail = new T.Mesh(new T.BoxGeometry(11.1, 0.23, 1.38), trim)
    rail.position.set(0, s * 6.18, -1.35)
    wall.add(rail)
  }
  const light = new T.DirectionalLight(0xffd4a2, 2)
  light.position.set(-6, 7, 3)
  wall.add(light, new T.HemisphereLight(0x86b9fa, 0xc8905b, 1.5))
  // A low reflection of the opposite bank becomes visible only after exit.
  const glass = new T.PlaneGeometry(10.9, 12.3)
  glass.translate(0, 0, -0.92)
  const reflection = surface(
    image,
    glass,
    `void main(){
    vec2 uv=(vec2(782.,399.)+v*vec2(109.,123.))/vec2(1672.,941.);
    vec3 c=texture2D(plate,uv).rgb;
    float sheen=pow(max(0.,1.-abs(v.x-.31*v.y-.52+cameraPosition.x*.026)),12.);
    gl_FragColor=vec4(c+vec3(.17,.23,.29)*sheen,alpha);
  }`,
  )
  return { wall, reflection }
}

function district(image) {
  // Lift the riverfront elevation into world space. The front and side of
  // the chosen house meet at a right angle, with the other blocks further
  // back and the tree-lined promenade in front of them.
  const { yaw, pitch, pixelsPerUnit } = waterfront
  const view = new T.Euler(pitch, yaw, 0, 'YXZ')
  const geometry = new T.PlaneGeometry(1, 1, 140, 80)
  const { position, uv } = geometry.attributes
  const point = new T.Vector3()
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i) * 1672,
      v = (1 - uv.getY(i)) * 941
    const x = (u - 709) / pixelsPerUnit,
      y = (396 - v) / pixelsPerUnit
    const front = Math.tan(yaw) * x
    const side = (67 - Math.cos(yaw) * x) / Math.sin(yaw)
    const house = Math.min(front, side) / Math.cos(pitch) - Math.tan(pitch) * y
    // The quay is photographed from further out. Use its own vanishing
    // point when reconstructing positions so lower floors stay straight.
    const distance = 650
    const along = Math.max(-56, house)
    const foliage = T.MathUtils.smoothstep(v, 525 + (u - 595) * 0.47, 720 + (u - 595) * 0.4)
    const depth = T.MathUtils.lerp(along, 30, foliage)
    const scale = 1 - depth / distance
    point.set(x * scale, y * scale, depth).applyEuler(view)
    position.setXYZ(i, point.x, point.y, point.z)
  }
  return surface(
    image,
    geometry,
    `void main(){
    // The map takes over the distant rooftops first, the window last.
    vec2 offset=(v-vec2(.424,.579))*vec2(2.23,2.);
    float d=mix(length(offset),max(abs(offset.x),abs(offset.y)),.55);
    float edge=1.-smoothstep(.52,.83,d);
    float detail=smoothstep(.93*d,.93*d+.21,alpha);
    vec3 c=texture2D(plate,v).rgb;
    gl_FragColor=vec4(c,edge*detail);
  }`,
  )
}
export function residence(room, front, block) {
  return { study: study(texture(room)), ...facade(texture(front)), quay: district(texture(block)) }
}
