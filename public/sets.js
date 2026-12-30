import * as T from '/vendor/three.module.js'
import { random } from './models.js'

// Group the metalwork and illuminated strips into a few draw calls per set.
function set() {
  const scene = new T.Scene()
  const key = new T.DirectionalLight(0xd4eaff, 2.25)
  key.position.set(-6, 9, 5)
  const rim = new T.DirectionalLight(0x69d9ff, 1.6)
  rim.position.set(4, 3, -5)
  scene.add(key, rim, new T.HemisphereLight(0xb8dfff, 0x264564, 1.6))
  const items = [[], []]
  const panel = (x, y, z, w, h, d, color, lit = false) => items[+lit].push({ x, y, z, w, h, d, color })
  function finish() {
    items.forEach((parts, n) => {
      if (!parts.length) return
      const material = n
        ? new T.MeshBasicMaterial()
        : new T.MeshPhongMaterial({ specular: 0x7793a9, shininess: 36 })
      const mesh = new T.InstancedMesh(new T.BoxGeometry(), material, parts.length)
      const matrix = new T.Matrix4()
      parts.forEach(({ x, y, z, w, h, d, color }, i) => {
        mesh.setMatrixAt(i, matrix.makeScale(w, h, d).setPosition(x, y, z))
        mesh.setColorAt(i, new T.Color(color))
      })
      scene.add(mesh)
    })
    return scene
  }
  return { scene, panel, finish }
}

const graphite = 0x13293c,
  steel = 0x52738b,
  silver = 0x94b2c8,
  strip = 0xc1edff,
  amber = 0xffbd79

function skyline() {
  const scene = new T.Scene()
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { origin: { value: new T.Vector2() }, alpha: { value: 1 } },
    vertexShader: `varying vec2 v;
      void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `varying vec2 v;
      uniform vec2 origin;
      uniform float alpha;
      float hash(vec2 q){return fract(sin(dot(q,vec2(93.73,54.19)))*7358.54);}
      void main(){
        vec2 p=v-origin;
        float glow=exp(-length(p*vec2(2.1,4.8)));
        vec3 col=mix(vec3(.01,.045,.081),vec3(.23,.48,.69),glow);
        float star=hash(floor(p*400.));
        if(star>.996)col+=.39*smoothstep(.1,.5,p.y)*(1.-smoothstep(.02,.44,length(fract(p*400.)-.5)));
        // Distant low-rise blocks behind the close geometry.
        for(int i=0;i<2;i++){
          float x=(p.x+float(i)*.5)*(48.-float(i)*16.);
          float y=p.y+float(i)*.067;
          float h=hash(vec2(floor(x),float(i)))*.088;
          if(y<h-.045){
            col=mix(vec3(.032,.11,.17),col,.32);
            vec2 grid=vec2(x*4.,y*135.);
            if(hash(floor(grid))>.75&&fract(grid.x)<.36&&fract(grid.y)<.27)col+=vec3(.35,.37,.33);
          }
        }
        gl_FragColor=vec4(col,alpha);
      }`,
  })
  const sky = new T.Mesh(new T.PlaneGeometry(2, 2), mat)
  sky.frustumCulled = false
  scene.add(sky)
  return { scene, mat }
}

function avenue() {
  const { scene, panel, finish } = set()
  const rand = random(638)
  scene.fog = new T.FogExp2(0x071d2e, 0.026)
  const blocks = []
  // The central axis is kept clear all the way to the university.
  for (const side of [-1, 1]) {
    for (let j = 0; j < 12; j++) {
      for (let n = 0; n < 6; n++) {
        const x = side * (6.2 + n * 2.55 + rand() * 1.1)
        const z = -4 + j * 2.8 + rand() * 0.95
        const w = 1.05 + rand() * 1.32,
          h = 1.4 + rand() ** 2 * (n ? 9 : 3.9)
        blocks.push([x, -3.65 + h / 2, z, w, h, 1.1 + rand()])
        panel(x, h - 3.6, z, w + 0.04, 0.12, 1.88, steel)
        if (rand() > 0.6) panel(x, h - 3.51, z, w * 0.9, 0.045, 1.77, rand() > 0.3 ? strip : amber, true)
      }
    }
    for (let j = 0; j < 40; j++) {
      const z = j * 0.8
      panel(side * 2.85, -3.15, z, 0.035, 0.46, 0.035, steel)
      panel(side * 2.85, -2.88, z, 0.07, 0.14, 0.07, amber, true)
      panel(side * 0.8, -3.35, z, 0.034, 0.007, 0.45, 0x9eceee, true)
      panel(side * 2.46, -3.35, z, 0.012, 0.012, 0.793, 0x7cd5ff, true)
    }
  }
  panel(0, -3.5, 15, 58, 0.22, 34, graphite)
  panel(0, -3.39, 15, 5, 0.06, 34, 0x081b28)
  const material = new T.ShaderMaterial({
    uniforms: { alpha: { value: 1 } },
    transparent: true,
    vertexShader: `varying vec3 p; varying vec3 n; varying float seed;
    void main(){
      vec4 v=instanceMatrix*vec4(position,1.);
      p=v.xyz;
      seed=instanceMatrix[3].x*12.;
      n=normal;
      gl_Position=projectionMatrix*modelViewMatrix*v;
    }`,
    fragmentShader: `varying vec3 p; varying vec3 n; varying float seed;uniform float alpha;
    void main(){
      vec2 cell=vec2(p.x+p.z,p.y)*vec2(6.,4.25);
      vec2 uv=fract(cell);
      float id=fract(sin(dot(floor(cell),vec2(18.21,41.1))+seed)*9896.72);
      vec2 win=smoothstep(vec2(.05,.17),vec2(.18,.29),uv)*(1.-smoothstep(vec2(.8,.73),vec2(.92,.85),uv));
      vec3 base=vec3(.025,.081,.133)+.035*n.z;
      vec3 lamp=id>.82?vec3(.99,.72,.48):vec3(.41,.79,1.)*pow(id,3.);
      gl_FragColor=vec4(base+lamp*win.x*win.y,alpha);
    }`,
  })
  const towers = new T.InstancedMesh(new T.BoxGeometry(), material, blocks.length)
  blocks.forEach(([x, y, z, w, h, d], i) =>
    towers.setMatrixAt(i, new T.Matrix4().makeScale(w, h, d).setPosition(x, y, z)),
  )
  scene.add(towers)
  return finish()
}

function corridor() {
  const { panel, finish } = set()
  // Each bay is physically closer than the next. The camera passes through the centre.
  for (let j = 0; j < 8; j++) {
    const z = -0.17 - j * 0.32
    panel(0, -0.625, z, 1.98, 0.04, 0.318, 0x233846)
    panel(0, 0.571, z, 0.88, 0.009, 0.007, 0x466078, true)
    panel(0, 0.621, z, 1.98, 0.04, 0.318, 0x13202f)
    for (let k = -2; k <= 2; k++) panel(k * 0.38, -0.602, z, 0.002, 0.002, 0.32, 0x55768e, true)
    for (const s of [-1, 1]) {
      panel(s * 0.955, 0, z, 0.045, 1.27, 0.316, graphite)
      panel(s * 0.928, 0.03, z, 0.02, 1.22, 0.018, steel)
      panel(s * 0.907, 0.12, z, 0.029, 0.59, 0.27, 0x284557)
      for (let i = 0; i < 5; i++)
        panel(s * 0.891, 0.1 + i * 0.049, z, 0.004, 0.006, 0.234, i === 3 ? 0xffbc79 : 0x6f9eb5, true)
      panel(s * 0.62, 0.58, z, 0.048, 0.018, 0.303, strip, true)
      panel(s * 0.866, -0.573, z, 0.015, 0.015, 0.308, 0xffbd88, true)
      panel(s * 0.759, -0.19, z, 0.36, 0.065, 0.32, steel)
      panel(s * 0.6, -0.204, z, 0.014, 0.018, 0.317, strip, true)
      panel(s * 0.801, -0.381, z, 0.26, 0.36, 0.316, graphite)
      panel(s * 0.74, -0.158, z, 0.129, 0.012, 0.231, 0x172736)
      if (j % 2 === 0) {
        panel(s * 0.75, -0.12, z, 0.024, 0.067, 0.018, steel)
        panel(s * 0.75, -0.035, z, 0.022, 0.139, 0.224, 0x3691ad, true)
        panel(s * 0.75, -0.035, z, 0.031, 0.122, 0.21, 0x0b3146, true)
        for (let n = 0; n < 4; n++)
          panel(
            s * 0.73,
            -0.069 + n * 0.012,
            z - 0.025,
            0.016,
            0.003,
            0.105 + 0.02 * n,
            n === 0 ? amber : strip,
            true,
          )
      }
      panel(s * 0.41, -0.601, z, 0.019, 0.005, 0.285, 0x6c97ac, true)
    }
  }
  return finish()
}
function entrance() {
  const { panel, finish } = set()
  for (const side of [-1, 1]) {
    panel(side * 0.875, 0, 0.01, 0.16, 1.52, 0.12, graphite)
    panel(side * 0.804, 0, 0.08, 0.024, 1.23, 0.022, silver)
    panel(side * 0.784, 0, 0.075, 0.009, 1.16, 0.009, strip, true)
    panel(0, side * 0.691, 0.012, 1.87, 0.17, 0.13, graphite)
    panel(0, side * 0.608, 0.078, 1.65, 0.018, 0.017, steel)
    panel(side * 0.668, 0.73, 0.088, 0.385, 0.016, 0.01, amber, true)
    panel(side * 0.735, -0.125, 0.102, 0.04, 0.106, 0.026, steel)
  }
  panel(0, 0.614, 0.095, 1.55, 0.012, 0.018, strip, true)
  const frame = finish()
  const doors = [-1, 1].map((side) => {
    const leaf = set()
    leaf.panel(side * 0.015, 0, 0.034, 0.032, 1.205, 0.026, steel)
    leaf.panel(side * 0.03, 0, 0.047, 0.004, 1.205, 0.005, strip, true)
    leaf.panel(side * 0.084, -0.045, 0.063, 0.018, 0.24, 0.018, silver)
    leaf.panel(side * 0.42, -0.04, 0.054, 0.75, 0.018, 0.004, 0x8dbbc9, true)
    const group = leaf.finish()
    group.remove(...group.children.filter((o) => o.isLight))
    const glass = new T.Mesh(
      new T.PlaneGeometry(0.78, 1.2),
      new T.MeshBasicMaterial({ color: 0x4b92b8, transparent: true, opacity: 0.32, depthWrite: false }),
    )
    glass.position.set(side * 0.39, 0, 0.03)
    group.add(glass)
    frame.add(group)
    return group
  })
  return { frame, doors }
}
function partition() {
  const { panel, finish } = set()
  // A close jamb and ceiling rails separate the laboratory from the display room.
  panel(0, 0, 0, 1.23, 13, 0.67, 0x102334)
  for (const s of [-1, 1]) {
    panel(s * 0.65, 0, 0.1, 0.11, 13, 0.64, steel)
    panel(s * 0.49, 0, 0.33, 0.022, 13, 0.015, s > 0 ? amber : strip, true)
    for (let i = 0; i < 4; i++) panel(s * (0.05 + i * 0.102), 0, 0.344, 0.042, 13, 0.043, 0x365069)
    panel(0, s * 3.9, -0.39, 40, 0.44, 0.72, graphite)
    panel(0, s * 3.68, -0.08, 40, 0.034, 0.03, steel)
    panel(s * 9, 3.69, -0.05, 16, 0.021, 0.028, s > 0 ? amber : strip, true)
  }
  return finish()
}
function office() {
  const { panel, finish } = set()
  const rand = random(721)
  // The display room is one open bay of the building, with lit offices around it.
  // Extend the glazed facade around the corner and over the roof, so the
  // skyline is visible in perspective as the camera rises above this block.
  panel(0, -33.1, -22.8, 81, 131.2, 44, 0x142638)
  panel(0, 32.9, -22.1, 82, 0.85, 45, steel)
  panel(0, 33.4, -21.2, 79, 0.47, 42, graphite)
  for (let j = 0; j < 9; j++) {
    panel(-29 + j * 7, 34.5, -21, 5, 2.3, 8, steel)
    panel(-29 + j * 7, 35.73, -21, 4.8, 0.3, 7.7, graphite)
  }
  for (let row = -10; row <= 3; row++) {
    const y = row * 9.2
    panel(-40.73, y + 4.46, -21.9, 1, 1.24, 45, steel)
    panel(-40.73, y + 3.76, -21.9, 1, 0.17, 45, 0x4a7389, true)
    for (let k = 0; k < 16; k++) {
      const z = -1.2 - k * 2.78
      panel(-40.65, y, z, 0.44, 7.53, 2.57, rand() < 0.155 ? 0xc29563 : 0x1c3b50, true)
    }
    for (let col = -2; col <= 2; col++) {
      const x = col * 16.2
      if (row || col) {
        panel(x, y, -0.18, 16.2, 9.23, 0.3, 0x112639)
        for (let j = 0; j < 6; j++) {
          const a = x - 6.75 + 2.7 * j
          const color = rand() < 0.29 ? (rand() < 0.45 ? 0x987250 : 0x638795) : 0x152e42
          panel(a, y, 0.04, 2.58, 7.6, 0.1, color, true)
          panel(a, y - 1.43, 0.12, 2.57, 0.082, 0.09, 0x14293a, true)
          panel(a, y - 2.75, 0.1, 2.57, 1.49, 0.16, 0x142b40, true)
          if (rand() < 0.32) panel(a, y + 1.08, 0.16, 2.54, 4.1, 0.08, 0x2b4455, true)
          panel(a, y + 3.4, 0.1, 2.46, 0.12, 0.1, color === 0x152e42 ? steel : strip, true)
          panel(a + 1.29, y, 0.11, 0.083, 7.85, 0.25, graphite)
        }
      }
      panel(x, y + 4.47, 0.18, 16.23, 1.23, 1.3, graphite)
      panel(x, y + 4.74, 0.84, 16.24, 0.055, 0.13, 0xa0cedf, true)
      panel(x, y + 4, 0.86, 16.21, 0.16, 0.18, steel)
      panel(x + 8.02, y, 0.55, 0.65, 9.23, 1, steel)
    }
  }
  panel(0, -4.39, 0.23, 16.3, 1, 1, graphite)
  return finish()
}
function cloud() {
  const rand = random(78),
    coords = [],
    goals = []
  for (let i = 0; i < 1400; i++) {
    const a = rand() * Math.PI * 2,
      r = 0.26 + rand() * 4.8
    coords.push(r * Math.cos(a), r * Math.sin(a) * 0.58, (rand() - 0.5) * 4)
    const v = new T.Vector3().setFromSphericalCoords(3.65, Math.acos(rand() * 2 - 1), rand() * Math.PI * 2)
    goals.push(...v.toArray())
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  geo.setAttribute('destination', new T.Float32BufferAttribute(goals, 3))
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { phase: { value: 0 }, alpha: { value: 1 } },
    vertexShader: `attribute vec3 destination;uniform float phase;void main(){
      vec3 p=mix(position,destination,phase);
      vec4 v=modelViewMatrix*vec4(p,1.);
      gl_PointSize=clamp(21./max(.1,-v.z),1.,5.);
      gl_Position=projectionMatrix*v;
    }`,
    fragmentShader: `uniform float alpha;void main(){
      float a=1.-smoothstep(.08,.5,length(gl_PointCoord-.5));
      gl_FragColor=vec4(.46,.84,1.,a*alpha);
    }`,
  })
  const scene = new T.Scene()
  scene.add(new T.Points(geo, mat))
  return { scene, mat }
}

export function createSets() {
  return {
    sky: skyline(),
    avenue: avenue(),
    hall: corridor(),
    ...entrance(),
    jamb: partition(),
    office: office(),
    cloud: cloud(),
  }
}
