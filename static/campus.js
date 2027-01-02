import * as T from '../vendor/three.module.js'
import { entrance } from './flight.js'

// The two moving leaves use the same photograph as the surrounding facade.
// Coordinates are measured on the 1672 × 941 texture, from the top left.
const unit = entrance.width / 1672
const half = 333 * unit
const height = 464 * unit

function texture(image) {
  const map = new T.Texture(image)
  map.needsUpdate = true
  map.anisotropy = 4
  return map
}

// At this reference distance the landing, risers and facade project back to
// their exact pixels in the wide shot. As the camera moves, the stairs drop
// out of view in front of the doorway instead of enlarging with the wall.
function forecourt(image) {
  const focal = (1672 * 11) / 16
  const depth = (focal * height) / 144
  const vertices = []
  const row = (pixel, level) => {
    const distance = level == null ? depth : (-level * focal) / (pixel - 548)
    const width = (depth * 836) / focal
    const y = ((548 - pixel) * distance) / focal
    return [
      [-width, y, depth - distance],
      [width, y, depth - distance],
    ]
  }
  let prev = row(0)
  function strip(pixel, level) {
    const next = row(pixel, level)
    vertices.push(...prev[0], ...next[0], ...next[1], ...next[1], ...prev[1], ...prev[0])
    prev = next
  }
  strip(620)
  let level = -height / 2
  for (const pixel of [670, 682, 695, 709, 723, 738, 754, 771]) {
    strip(pixel, level)
    level -= 0.013
    strip(pixel + 7, level)
  }
  strip(941, level)
  strip(1320, level)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  const paint = new T.ShaderMaterial({
    transparent: true,
    uniforms: {
      plate: { value: texture(image) },
      alpha: { value: 1 },
      depth: { value: depth },
      portal: { value: 0 },
      slope: { value: 0 },
    },
    vertexShader: `varying vec3 p;
      void main(){
        p=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `uniform sampler2D plate;
      uniform float alpha, depth, portal, slope;
      varying vec3 p;
      void main(){
        // Keep the landing wide at the aerial angle and let the reflections
        // converge with the sightline at ground level.
        float ground=smoothstep(.0,.13,p.z);
        float dX=depth-p.z*(.48-.12*slope);
        vec2 px=vec2(836.,548.)+vec2(p.x/dX,-p.y/(depth-p.z))*1149.5;
        vec2 uv=vec2(px.x/1672.,1.-px.y/941.);
        vec2 d=abs(px-vec2(836.,548.));
        float opening = d.x<103.3 && d.y<72. ? 1.-portal : 1.;
        float sides=smoothstep(.0,.16+slope*.075,min(uv.x,1.-uv.x));
        float edge=mix(-.37,0.,slope);
        float coverage=sides*smoothstep(edge,edge+.155,uv.y)*smoothstep(134.,160.,px.y);
        coverage*=1.-(1.-smoothstep(174.,212.,px.y))*smoothstep(345.,395.,d.x);
        if(uv.y<.0)uv.y=abs(mod(-uv.y+.08,.16)-.08);
        vec3 rgb=texture2D(plate,uv).rgb;
        rgb=mix(rgb,rgb*vec3(.71,.81,.87)+vec3(.054,.08,.117),slope);
        rgb*=1.-.32*ground*slope-.42*smoothstep(841.,1190.,px.y);
        gl_FragColor=vec4(rgb,coverage*alpha*opening);
      }`,
  })
  return new T.Mesh(geometry, paint)
}

function doorway(image) {
  const frame = new T.Scene()
  const plate = texture(image)
  const transmission = { value: 0 }
  const open = { value: 0 }
  const detail = { value: 0 }
  const material = (side) =>
    new T.ShaderMaterial({
      transparent: true,
      uniforms: {
        plate: { value: plate },
        side: { value: side },
        alpha: { value: 1 },
        transmission,
        open,
        detail,
      },
      vertexShader: `varying vec2 v;
      void main(){
        v=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `uniform sampler2D plate;
      uniform float side,alpha,transmission,open,detail;
      varying vec2 v;
      void main(){
        vec2 px=vec2(v.x,1.-v.y);
        if(side==0.){
          px*=vec2(1672.,941.);
          vec2 d=abs(px-vec2(836.,548.));
          if (d.x<332. && d.y<231.) discard;
          vec2 border=min(v,1.-v);
          float mixEdge=smoothstep(0.,.182,border.x)*smoothstep(0.,.15,border.y);
          vec3 rgb=texture2D(plate,v).rgb;
          gl_FragColor=vec4(rgb,alpha*mixEdge*detail);
        }else{
          // The window frames translate with their leaves. Plaza reflections
          // stay in world space and lose contrast as the camera enters.
          float u=side>0.?v.x:1.-v.x;
          float x=side*(u+open)*333.;
          if(abs(x)>334.) discard;
          vec2 p=vec2(836.+side*u*333.,316.+px.y*464.);
          vec2 uv=vec2(p.x/1672.,1.-p.y/941.);
          float glass=smoothstep(6.,10.,u*333.)*smoothstep(.0,.014,min(px.y,.948-px.y));
          vec3 reflection=texture2D(plate,uv+vec2(side*open*.189*glass,0.)).rgb;
          float a=mix(1.,mix(.77,.18,transmission),glass);
          vec3 color=reflection+vec3(.045,.076,.092)*glass;
          gl_FragColor=vec4(color,alpha*a);
        }
      }`,
    })
  const wall = new T.Mesh(new T.PlaneGeometry(entrance.width, 941 * unit), material(0))
  wall.position.y = (548 - 941 / 2) * unit
  wall.renderOrder = 1
  frame.add(wall)
  const leaves = [-1, 1].map((side) => {
    const pane = new T.Mesh(new T.PlaneGeometry(half, height), material(side))
    pane.renderOrder = 2
    frame.add(pane)
    return pane
  })
  // The anodised centre profiles catch light on the return trip as well.
  const seals = [-1, 1].map(() => {
    const edge = new T.Mesh(
      new T.BoxGeometry(0.0056, height, 0.012),
      new T.MeshStandardMaterial({ color: 0x1b3040, roughness: 0.24, metalness: 0.51 }),
    )
    edge.renderOrder = 3
    frame.add(edge)
    return edge
  })
  const key = new T.PointLight(0xffe8c5, 0.45, 1.6)
  key.position.set(0, 0.33, 0.23)
  frame.add(key, new T.HemisphereLight(0xc4dbed, 0x36516b, 1.25))
  function slide(pose) {
    detail.value = pose.detail
    transmission.value = pose.transmission
    open.value = pose.open
    leaves.forEach((pane, i) => {
      const offset = i ? half : -half
      pane.position.x = offset * (0.5 + pose.open)
      seals[i].position.x = offset * pose.open
    })
  }
  return { frame, slide }
}

function laboratory(image) {
  const hall = new T.Scene()
  // Extrude a section of the room. Each surface is projected from the same
  // calibrated viewpoint, so benches, windows and the floor move at different
  // speeds and the lines between them meet throughout the dolly.
  const wall = [
    [0.382, 0.182],
    [0.382, 0.119],
    [0.378, 0.025],
    [0.377, -0.091],
    [0.377, -0.223],
  ]
  const section = [...wall, ...wall.toReversed().map(([x, y]) => [-x, y])]
  const vertices = []
  const first = 0.012,
    last = -3.17
  for (let i = 0; i < section.length; i++) {
    const a = section[i],
      b = section[(i + 1) % section.length]
    vertices.push(...a, first, ...a, last, ...b, last, ...b, last, ...b, first, ...a, first)
  }
  vertices.push(
    -0.382,
    -0.223,
    last,
    0.382,
    -0.223,
    last,
    0.382,
    0.182,
    last,
    0.382,
    0.182,
    last,
    -0.382,
    0.182,
    last,
    -0.382,
    -0.223,
    last,
  )
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  const paint = new T.ShaderMaterial({
    side: T.DoubleSide,
    transparent: true,
    forceSinglePass: true,
    uniforms: { plate: { value: texture(image) }, alpha: { value: 1 } },
    vertexShader: `varying vec3 room;
      void main(){
        room=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `uniform sampler2D plate;
      uniform float alpha;
      varying vec3 room;
      void main(){
        vec2 uv=vec2(.5,.508)+room.xy*vec2(.6875,1.2222)/(.66-room.z);
        vec3 col=texture2D(plate,uv).rgb;
        float glow=exp(-dot(room.xy,room.xy)*29.)*smoothstep(2.8,3.,-room.z);
        col+=glow*vec3(.01,.05,.075);
        gl_FragColor=vec4(col,alpha);
      }`,
  })
  hall.add(new T.Mesh(geometry, paint))
  return hall
}

export function campus(entranceImage, laboratoryImage, outside) {
  const facade = forecourt(outside)
  facade.position.set(entrance.x, entrance.y, 0)
  facade.renderOrder = -98
  function orient({ edge = 0, alpha, portal = 0, slope = 1 }) {
    const uniforms = facade.material.uniforms
    uniforms.alpha.value = alpha * (1 - edge * 0.24)
    uniforms.slope.value = slope
    uniforms.portal.value = portal
    facade.rotation.set(0.198 * slope, -0.237 * slope, 0.078 * slope, 'ZYX')
  }
  return { ...doorway(entranceImage), facade, orient, hall: laboratory(laboratoryImage) }
}
