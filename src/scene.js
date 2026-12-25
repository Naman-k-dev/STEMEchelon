import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import binary from '../assets/instrument.glb'
import { shelf, names, num } from './data'

const pi = Math.PI,
  tau = pi * 2,
  clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(x, b)),
  smooth = (x, a, b) => T.MathUtils.smoothstep(x, a, b)

const set = (obj, parent, x = 0, y = 0, z = 0) => {
  parent.add(obj)
  obj.position.set(x, y, z)
  return obj
}
const group = (...a) => set(new T.Group(), ...a)
const metal = (color, metalness = 0.6, roughness = 0.32) =>
  new T.MeshStandardMaterial({ color, metalness, roughness })
const flat = (color) => new T.MeshBasicMaterial({ color })

// Theme palettes for Studio (Light) and Carbon (Dark)
const THEMES = {
  light: {
    hemiSky: 0xf6f4ef,
    hemiGround: 0xc8c3b8,
    hemiInt: 1.55,
    keyColor: 0xfffdf8,
    keyInt: 2.35,
    rimColor: 0xe6e2d8,
    rimInt: 1.45,
    fillColor: 0x8e918a,
    fillInt: 0.72,
    exposure: 1.02,
    dark: 0x3b3e3a,
    rim: 0xd0ccc2,
    black: 0x242724,
    ivory: 0xffffff,
    slate: 0x5c6059,
    sage: 0x84877f,
    stone: 0xe6e2d8,
    accent: 0xb3412a,
    pinGold: 0xb8a37c,
    lit: 0xb3412a,
    ihsSide: 0xd2cec4,
    ihsRough: 0.32,
    subSide: 0x2d302d,
    traceCol: [0.38, 0.4, 0.37],
    pulseCol: [0.7, 0.255, 0.165],
    screenTop: '#ffffff',
    screenBot: '#e6e2d8',
    screenText: '#181a18',
    screenSub: '#62665f',
    screenCellOff: '#d2cec2',
    screenCellOn: '#b3412a',
    stripBg: '#e6e2d8',
    shelfFrame: 0x3b3e3a,
    shelfBack: 0x262926,
    spineTop: [0xffffff, 0xe6e2d8, 0x30342e, 0xf6f4ef, 0x62665f, 0xffffff, 0xb3412a, 0xd8d4ca],
    spineTopInk: ['#181a18', '#181a18', '#f4f2ec', '#181a18', '#f6f4ef', '#181a18', '#f6f4ef', '#181a18'],
    spineBot: (i) => (i % 2 ? 0x30342e : 0x454942),
    spineBotInk: '#f4f2ec',
  },
  dark: {
    hemiSky: 0xf4f2ec,
    hemiGround: 0x1d201d,
    hemiInt: 1.05,
    keyColor: 0xf7f4ec,
    keyInt: 2.25,
    rimColor: 0xd5d2c8,
    rimInt: 2.1,
    fillColor: 0x62665f,
    fillInt: 0.85,
    exposure: 1.04,
    dark: 0x242724,
    rim: 0xb9b6ad,
    black: 0x141614,
    ivory: 0xf4f2ec,
    slate: 0x30342e,
    sage: 0x80847b,
    stone: 0xc5c2b8,
    accent: 0xf29b73,
    pinGold: 0xbdb197,
    lit: 0xf29b73,
    ihsSide: 0xa6a39a,
    ihsRough: 0.28,
    subSide: 0x1e211e,
    traceCol: [0.69, 0.7, 0.66],
    pulseCol: [0.95, 0.61, 0.45],
    screenTop: '#242723',
    screenBot: '#111311',
    screenText: '#f4f2ec',
    screenSub: '#b0b2a8',
    screenCellOff: '#30342e',
    screenCellOn: '#f29b73',
    stripBg: '#1b1e1b',
    shelfFrame: 0x1b1e1b,
    shelfBack: 0x111311,
    spineTop: [0xf4f2ec, 0xc9c6bc, 0x30342e, 0xe6e2d8, 0x62665f, 0xf4f2ec, 0x9c9e95, 0xd8d5cc],
    spineTopInk: ['#111311', '#111311', '#f4f2ec', '#111311', '#f4f2ec', '#111311', '#111311', '#111311'],
    spineBot: (i) => (i % 2 ? 0x1b1e1b : 0x30342e),
    spineBotInk: '#f4f2ec',
  },
}

// Shared PBR materials updated dynamically on theme switch
const dark = metal(0x242724, 0.56, 0.36),
  rim = metal(0xb9b6ad, 0.88, 0.28),
  black = metal(0x141614, 0.3, 0.6),
  ivory = metal(0xf4f2ec, 0.14, 0.42),
  slate = metal(0x30342e, 0.52, 0.38),
  sage = metal(0x80847b, 0.46, 0.42),
  stone = metal(0xc5c2b8, 0.38, 0.36),
  accentMat = metal(0xf29b73, 0.42, 0.34),
  pinGold = metal(0xbdb197, 0.92, 0.24),
  lit = flat(0xf29b73),
  white = flat(0xf4f2ec)

const sharedMaterials = new Set([
  dark,
  rim,
  black,
  ivory,
  slate,
  sage,
  stone,
  accentMat,
  pinGold,
  lit,
  white,
])

const mesh = (p, geo, m, ...a) => set(new T.Mesh(geo, m), p, ...a)
function box(p, m, w, h, d, x = 0, y = 0, z = 0, r = 0) {
  return mesh(p, r ? new RoundedBoxGeometry(w, h, d, 3, r) : new T.BoxGeometry(w, h, d), m, x, y, z)
}
function rod(p, m, r, h, x = 0, y = 0, z = 0) {
  return mesh(p, new T.CylinderGeometry(r, r, h, 48), m, x, y, z)
}
function ball(p, m, r, ...a) {
  return mesh(p, new T.SphereGeometry(r, 32, 24), m, ...a)
}
function tor(p, m, r, d, ...a) {
  return mesh(p, new T.TorusGeometry(r, d, 10, 96), m, ...a)
}
function makeCanvas(w, h, paint) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  paint(c.getContext('2d'), w, h)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
function draw(p, w, h, x, y, z, paint, res = 256) {
  const map = makeCanvas(w * res, h * res, paint)
  return mesh(
    p,
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    x,
    y,
    z,
  )
}
function text(c, t, size, x, y, color = '#f0eee8', align = 'left', mono = true) {
  c.fillStyle = color
  c.textAlign = align
  c.textBaseline = 'middle'
  c.font = '500 ' + size + 'px ' + (mono ? '"Google Sans Code",monospace' : '"Google Sans",Arial')
  c.fillText(t, x, y)
}
function connect(p, a, b, m = stone, r = 0.007) {
  const u = new T.Vector3(...a),
    v = new T.Vector3(...b),
    l = rod(p, m, r, u.distanceTo(v), ...u.clone().lerp(v, 0.5).toArray())
  l.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.sub(u).normalize())
  return l
}

// ── Procedural textures for the persistent 3D Microprocessor ────────────────

function createBrushedMap() {
  const map = makeCanvas(512, 512, (c, w, h) => {
    c.fillStyle = '#808080'
    c.fillRect(0, 0, w, h)
    for (let y = 0; y < h; y++) {
      const v = 108 + ((Math.sin(y * 12.7) * 0.5 + 0.5) * 28) + ((Math.sin(y * 43.1) * 0.5 + 0.5) * 14)
      c.fillStyle = `rgb(${v | 0},${v | 0},${v | 0})`
      c.fillRect(0, y, w, 1)
    }
    for (let i = 0; i < 650; i++) {
      const sx = (Math.sin(i * 91.7) * 0.5 + 0.5) * w
      const sy = (Math.sin(i * 37.3) * 0.5 + 0.5) * h
      const len = 60 + (i % 90)
      c.fillStyle = i % 2 ? 'rgba(215,215,215,0.16)' : 'rgba(60,60,60,0.16)'
      c.fillRect(sx, sy, len, 1)
    }
  })
  map.colorSpace = T.NoColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  return map
}

function createIHSLidMap() {
  return makeCanvas(1024, 1024, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, h)
    g.addColorStop(0, '#c2bfb6')
    g.addColorStop(0.45, '#b1aea5')
    g.addColorStop(1, '#9c9a92')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)

    // Fine brushed metal grain
    for (let y = 0; y < h; y += 2) {
      const alpha = 0.025 + (Math.sin(y * 0.87) * 0.5 + 0.5) * 0.04
      c.fillStyle = y % 4 === 0 ? `rgba(255,255,250,${alpha})` : `rgba(22,25,25,${alpha})`
      c.fillRect(0, y, w, 1)
    }

    // Subtle machined border recess
    c.strokeStyle = 'rgba(22,25,25,0.28)'
    c.lineWidth = 4
    c.strokeRect(56, 56, w - 112, h - 112)
    c.strokeStyle = 'rgba(240,238,232,0.38)'
    c.lineWidth = 2
    c.strokeRect(62, 62, w - 124, h - 124)

    // Corner orientation marker (pin 1 indicator)
    c.fillStyle = '#303432'
    c.beginPath()
    c.moveTo(92, 92)
    c.lineTo(132, 92)
    c.lineTo(92, 132)
    c.closePath()
    c.fill()

    // Laser-etched industrial typography
    text(c, 'PRECISION SERIES', 22, 148, 178, '#303432', 'left', true)
    text(c, 'STEM', 96, 148, 305, '#161919', 'left', false)
    text(c, 'ECHELON', 96, 148, 398, '#161919', 'left', false)

    c.fillStyle = '#303432'
    c.fillRect(148, 464, 728, 3)

    text(c, 'SE-01  /  MONOLITH ARCHITECTURE', 24, 148, 514, '#2b2f2d', 'left', true)
    text(c, 'CORES    16C / 32T', 21, 148, 608, '#3b3f3d', 'left', true)
    text(c, 'PROCESS  4 NM FINFET', 21, 148, 648, '#3b3f3d', 'left', true)
    text(c, 'INTERCON COHERENT MESH', 21, 148, 688, '#3b3f3d', 'left', true)

    // Fine etched data-matrix style alignment mark (bottom right)
    const mx = 758,
      my = 738,
      cell = 11
    c.fillStyle = '#2b2f2d'
    for (let r = 0; r < 10; r++) {
      for (let col = 0; col < 10; col++) {
        const edge = r === 0 || col === 0 || (r === 9 && col % 2 === 0) || (col === 9 && r % 2 === 0)
        const bit = ((r * 7 + col * 13 + r * col) % 3) === 0
        if (edge || bit) c.fillRect(mx + col * cell, my + r * cell, cell - 1, cell - 1)
      }
    }
    text(c, 'SN 01-2026-SE', 19, 148, 822, '#3b3f3d', 'left', true)
    text(c, 'S / E', 26, 868, 178, '#303432', 'right', true)
  })
}

function createSubstrateMap() {
  return makeCanvas(1024, 1024, (c, w, h) => {
    // Matte graphite organic substrate
    c.fillStyle = '#1f2322'
    c.fillRect(0, 0, w, h)

    // Subtle micro-weave fiberglass texture
    for (let i = 0; i < w; i += 8) {
      c.fillStyle = 'rgba(240,238,232,0.018)'
      c.fillRect(i, 0, 2, h)
      c.fillRect(0, i, w, 2)
    }

    // Perimeter contact ring
    c.strokeStyle = '#565c58'
    c.lineWidth = 3
    c.strokeRect(24, 24, w - 48, h - 48)
    c.strokeStyle = '#818782'
    c.lineWidth = 1.5
    c.strokeRect(44, 44, w - 88, h - 88)

    // Routing buses radiating outward from center die cavity
    const cx = w / 2,
      cy = h / 2
    for (let side = 0; side < 4; side++) {
      c.save()
      c.translate(cx, cy)
      c.rotate((side * pi) / 2)
      for (let i = -14; i <= 14; i++) {
        const x0 = i * 16
        const x1 = x0 + Math.sign(i) * (Math.abs(i) * 8)
        const y0 = 155
        const yMid = 260 + (Math.abs(i) % 3) * 18
        const y1 = 448
        c.strokeStyle = Math.abs(i) % 4 === 0 ? '#9c9a92' : '#4f5551'
        c.lineWidth = Math.abs(i) % 4 === 0 ? 2.4 : 1.5
        c.beginPath()
        c.moveTo(x0, y0)
        c.lineTo(x0, yMid)
        c.lineTo(x1, yMid + Math.abs(x1 - x0) * 0.55)
        c.lineTo(x1, y1)
        c.stroke()

        // Micro-via pad at end
        c.fillStyle = '#c5c2b9'
        c.beginPath()
        c.arc(x1, y1, 3.2, 0, tau)
        c.fill()
      }
      c.restore()
    }

    // Center socket outline
    c.fillStyle = '#151818'
    c.fillRect(cx - 175, cy - 175, 350, 350)
    c.strokeStyle = '#818782'
    c.lineWidth = 2
    c.strokeRect(cx - 175, cy - 175, 350, 350)

    // Corner gold/stone fiducials
    for (const [fx, fy] of [
      [82, 82],
      [w - 82, 82],
      [82, h - 82],
      [w - 82, h - 82],
    ]) {
      c.strokeStyle = '#c5c2b9'
      c.lineWidth = 2
      c.beginPath()
      c.arc(fx, fy, 16, 0, tau)
      c.stroke()
      c.fillStyle = '#f0eee8'
      c.beginPath()
      c.arc(fx, fy, 4, 0, tau)
      c.fill()
    }

    // Technical silkscreen labels
    text(c, 'SUBSTRATE // 12-LAYER', 16, 130, 82, '#818782', 'left', true)
    text(c, 'BUS_N', 14, cx, 78, '#818782', 'center', true)
    text(c, 'BUS_S', 14, cx, h - 78, '#818782', 'center', true)
    text(c, 'PIN 1', 15, 130, h - 82, '#c5c2b9', 'left', true)
    text(c, 'SE-PCB-24', 15, w - 130, h - 82, '#818782', 'right', true)
  })
}

function createDieMap() {
  return makeCanvas(1024, 1024, (c, w, h) => {
    // Deep specular obsidian silicon base
    c.fillStyle = '#141717'
    c.fillRect(0, 0, w, h)

    // Outer I/O pad ring
    c.strokeStyle = '#6c706b'
    c.lineWidth = 4
    c.strokeRect(22, 22, w - 44, h - 44)
    for (let i = 44; i < w - 44; i += 22) {
      c.fillStyle = '#a8a59c'
      c.fillRect(i, 30, 10, 18)
      c.fillRect(i, h - 48, 10, 18)
      c.fillRect(30, i, 18, 10)
      c.fillRect(w - 48, i, 18, 10)
    }

    // Central interconnect spine
    c.fillStyle = '#252927'
    c.fillRect(68, h / 2 - 34, w - 136, 68)
    for (let y = h / 2 - 24; y < h / 2 + 26; y += 8) {
      c.fillStyle = y % 16 === 0 ? '#818782' : '#4a4f4c'
      c.fillRect(76, y, w - 152, 2)
    }

    // 4x2 symmetric compute cores above and below spine
    const cw = 196,
      ch = 166,
      gapX = 24
    for (const rowY of [86, 286, h / 2 + 58, h / 2 + 258]) {
      for (let col = 0; col < 4; col++) {
        const x = 84 + col * (cw + gapX)
        const isCache = rowY === 286 || rowY === h / 2 + 58
        c.fillStyle = isCache ? '#222625' : '#2d3230'
        c.fillRect(x, rowY, cw, ch)
        c.strokeStyle = isCache ? '#5b605c' : '#8e8c84'
        c.lineWidth = 2
        c.strokeRect(x, rowY, cw, ch)

        if (isCache) {
          // Dense SRAM bank cells
          for (let sy = rowY + 12; sy < rowY + ch - 10; sy += 12) {
            for (let sx = x + 12; sx < x + cw - 12; sx += 24) {
              c.fillStyle = (sx + sy) % 36 === 0 ? '#494e4b' : '#323735'
              c.fillRect(sx, sy, 18, 7)
            }
          }
          text(c, 'L2/L3', 13, x + cw / 2, rowY + ch / 2, '#c5c2b9', 'center', true)
        } else {
          // Compute core ALU / execution sub-blocks
          c.fillStyle = '#3c413f'
          c.fillRect(x + 12, rowY + 12, cw * 0.44, ch - 24)
          c.fillStyle = '#333836'
          c.fillRect(x + cw * 0.56, rowY + 12, cw * 0.36, (ch - 32) / 2)
          c.fillRect(x + cw * 0.56, rowY + ch / 2 + 4, cw * 0.36, (ch - 32) / 2)
          // Fine logic lines
          c.fillStyle = 'rgba(240,238,232,0.16)'
          for (let ly = rowY + 20; ly < rowY + ch - 20; ly += 8) {
            c.fillRect(x + 18, ly, cw * 0.34, 1.5)
          }
          text(
            c,
            `C${col + (rowY > h / 2 ? 4 : 0)}`,
            15,
            x + cw * 0.74,
            rowY + ch * 0.3,
            '#f0eee8',
            'center',
            true,
          )
        }
      }
    }
  })
}

function createInterposerShader() {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: {
      time: { value: 0 },
      reveal: { value: 0 },
      uTraceCol: { value: new T.Vector3(0.69, 0.7, 0.66) },
      uPulseCol: { value: new T.Vector3(0.95, 0.61, 0.45) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float time;
      uniform float reveal;
      uniform vec3 uTraceCol;
      uniform vec3 uPulseCol;
      void main() {
        vec2 p = vUv - 0.5;
        vec2 ap = abs(p);
        float border = step(0.47, max(ap.x, ap.y));
        float gridX = smoothstep(0.92, 1.0, cos(vUv.x * 3.14159 * 36.0));
        float gridY = smoothstep(0.92, 1.0, cos(vUv.y * 3.14159 * 36.0));
        float traces = max(gridX, gridY) * 0.28;

        // Subtle electrical signal pulse gliding along orthogonal bus lines
        float pulseA = pow(max(0.0, sin((ap.x + ap.y) * 18.0 - time * 2.2)), 14.0) * max(gridX, gridY);
        float pulseB = pow(max(0.0, cos((vUv.x - vUv.y) * 14.0 + time * 1.4)), 16.0) * min(1.0, gridX + gridY);

        // Die footprint outline
        float dieEdge = smoothstep(0.015, 0.0, abs(max(ap.x, ap.y) - 0.24));

        vec3 col = uTraceCol * (traces + dieEdge * 0.6 + border * 0.45) + uPulseCol * (pulseA * 0.8 + pulseB * 0.55);
        float alpha = clamp((traces * 0.65 + dieEdge * 0.55 + border * 0.5 + pulseA * 0.62 + pulseB * 0.48) * (0.28 + reveal * 0.72), 0.0, 0.92);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  })
}

function microprocessor(parent) {
  const root = group(parent)
  const brushed = createBrushedMap()
  const ihsMap = createIHSLidMap()
  const subMap = createSubstrateMap()
  const dieMap = createDieMap()

  // Layer 0: LGA/PGA Pin Contact Array (real 3D metallic instanced pins)
  const pinLayer = group(root)
  const pinCountX = 16,
    pinCountZ = 16,
    pinSpacing = 0.215
  const pinGeo = new T.CylinderGeometry(0.022, 0.022, 0.24, 12)
  const pinCoords = []
  for (let ix = 0; ix < pinCountX; ix++) {
    for (let iz = 0; iz < pinCountZ; iz++) {
      const x = (ix - (pinCountX - 1) / 2) * pinSpacing
      const z = (iz - (pinCountZ - 1) / 2) * pinSpacing
      // Authentic central keep-out cavity
      if (Math.abs(x) < 0.46 && Math.abs(z) < 0.46) continue
      pinCoords.push([x, z])
    }
  }
  const pins = new T.InstancedMesh(pinGeo, pinGold, pinCoords.length)
  const dummy = new T.Object3D()
  pinCoords.forEach(([x, z], i) => {
    dummy.position.set(x, -0.21, z)
    dummy.updateMatrix()
    pins.setMatrixAt(i, dummy.matrix)
  })
  pins.instanceMatrix.needsUpdate = true
  pinLayer.add(pins)
  // Thin gold contact frame beneath substrate
  box(pinLayer, dark, 3.62, 0.04, 3.62, 0, -0.1, 0, 0.015)

  // Layer 1: Multi-layer Organic Substrate PCB + perimeter SMD capacitors
  const substrateLayer = group(root)
  const subMat = new T.MeshStandardMaterial({
    map: subMap,
    metalness: 0.24,
    roughness: 0.56,
  })
  const subSideMat = metal(0x232726, 0.35, 0.55)
  mesh(
    substrateLayer,
    new RoundedBoxGeometry(3.8, 0.14, 3.8, 2, 0.025),
    [subSideMat, subSideMat, subMat, subSideMat, subSideMat, subSideMat],
    0,
    0,
    0,
  )
  // Metallic bevel edge trim
  tor(substrateLayer, stone, 2.52, 0.004, 0, -0.072, 0).rotation.x = pi / 2
  // SMD decoupling capacitors around the silicon die perimeter (instanced)
  const capPositions = []
  for (let side = 0; side < 4; side++) {
    for (let i = -5; i <= 5; i++) {
      const along = i * 0.22
      const dist = 1.48
      const x = side % 2 === 0 ? along : side === 1 ? dist : -dist
      const z = side % 2 === 0 ? (side === 0 ? dist : -dist) : along
      capPositions.push([x, z, side % 2 === 0 ? 0 : pi / 2])
    }
  }
  const caps = new T.InstancedMesh(new T.BoxGeometry(0.11, 0.065, 0.055), stone, capPositions.length)
  capPositions.forEach(([x, z, ry], i) => {
    dummy.position.set(x, 0.102, z)
    dummy.rotation.set(0, ry, 0)
    dummy.updateMatrix()
    caps.setMatrixAt(i, dummy.matrix)
  })
  caps.instanceMatrix.needsUpdate = true
  substrateLayer.add(caps)
  dummy.rotation.set(0, 0, 0)

  // Corner mounting standoffs / fastener sockets on substrate
  for (const sx of [-1.72, 1.72]) {
    for (const sz of [-1.72, 1.72]) {
      rod(substrateLayer, rim, 0.075, 0.16, sx, 0.02, sz)
      rod(substrateLayer, black, 0.036, 0.175, sx, 0.02, sz)
    }
  }

  // Layer 2: Silicon Interposer & Internal Signal Routing Mesh
  const interposerLayer = group(root)
  const interposerShader = createInterposerShader()
  const interposerPlane = mesh(
    interposerLayer,
    new T.PlaneGeometry(3.26, 3.26),
    interposerShader,
    0,
    0.16,
    0,
  )
  interposerPlane.rotation.x = -pi / 2
  // Thin translucent carrier frame
  box(interposerLayer, metal(0x202423, 0.65, 0.28), 3.3, 0.035, 3.3, 0, 0.14, 0, 0.01)

  // Micro vertical interconnect posts between substrate and interposer (visible in exploded view)
  const vias = []
  for (const [vx, vz] of [
    [-1.12, -1.12],
    [1.12, -1.12],
    [-1.12, 1.12],
    [1.12, 1.12],
    [0, -1.2],
    [0, 1.2],
    [-1.2, 0],
    [1.2, 0],
  ]) {
    const v = rod(interposerLayer, sage, 0.014, 1, vx, -0.36, vz)
    v.scale.y = 0.001
    vias.push(v)
  }

  // Layer 3: Exposed Silicon Die + Thermal Interface Material frame
  const dieLayer = group(root)
  const dieTopMat = new T.MeshStandardMaterial({
    map: dieMap,
    metalness: 0.78,
    roughness: 0.18,
  })
  const dieEdgeMat = metal(0x161919, 0.85, 0.2)
  mesh(
    dieLayer,
    new RoundedBoxGeometry(1.78, 0.11, 1.78, 2, 0.02),
    [dieEdgeMat, dieEdgeMat, dieTopMat, dieEdgeMat, dieEdgeMat, dieEdgeMat],
    0,
    0.26,
    0,
  )
  // Precision retention frame around die
  for (const s of [-1, 1]) {
    box(dieLayer, sage, 2.02, 0.055, 0.08, 0, 0.22, s * 0.98, 0.01)
    box(dieLayer, sage, 0.08, 0.055, 1.88, s * 0.98, 0.22, 0, 0.01)
  }
  // Thin Thermal Interface Material (TIM) pad floating slightly above die
  box(dieLayer, metal(0x414643, 0.18, 0.65), 1.56, 0.022, 1.56, 0, 0.33, 0, 0.008)

  // Layer 4: Stepped Brushed Aluminum Integrated Heat Spreader (IHS)
  const ihsLayer = group(root)
  const ihsSideMat = new T.MeshStandardMaterial({
    color: 0xa6a39a,
    metalness: 0.88,
    roughness: 0.3,
    bumpMap: brushed,
    bumpScale: 0.008,
  })
  const ihsTopMat = new T.MeshStandardMaterial({
    map: ihsMap,
    metalness: 0.84,
    roughness: 0.28,
    bumpMap: brushed,
    bumpScale: 0.006,
  })
  // Lower flange
  box(ihsLayer, ihsSideMat, 3.38, 0.12, 3.38, 0, 0.38, 0, 0.035)
  // Upper raised contact plate with laser-etched branding
  mesh(
    ihsLayer,
    new RoundedBoxGeometry(2.86, 0.19, 2.86, 4, 0.045),
    [ihsSideMat, ihsSideMat, ihsTopMat, ihsSideMat, ihsSideMat, ihsSideMat],
    0,
    0.51,
    0,
  )
  // Corner retention bolts on IHS flange
  for (const sx of [-1.46, 1.46]) {
    for (const sz of [-1.46, 1.46]) {
      rod(ihsLayer, dark, 0.055, 0.05, sx, 0.45, sz)
      rod(ihsLayer, rim, 0.025, 0.055, sx, 0.455, sz)
    }
  }

  // Subtle architectural base shadow/datum hairline ring below the processor
  const datum = group(root)
  tor(datum, sage, 2.95, 0.005, 0, -0.92, 0).rotation.x = pi / 2
  for (let i = 0; i < 48; i++) {
    const a = (i * tau) / 48
    const len = i % 6 === 0 ? 0.12 : 0.045
    const tick = box(
      datum,
      i % 6 === 0 ? stone : sage,
      0.012,
      0.005,
      len,
      Math.cos(a) * 3.08,
      -0.92,
      Math.sin(a) * 3.08,
    )
    tick.rotation.y = -a + pi / 2
  }

  const update = (t, explode, rot, tilt, zoomFactor = 0) => {
    // Gentle, weighty continuous rotation — never excessive spinning
    root.rotation.order = 'YXZ'
    root.rotation.y = -0.58 + Math.sin(t * 0.24) * 0.16 + t * 0.09 + rot * 0.65
    root.rotation.x = 0.56 + zoomFactor * 0.2 - explode * 0.12 + tilt * 0.55
    root.rotation.z = -0.06 + Math.sin(t * 0.18) * 0.025

    // Controlled exploded-view vertical separation
    pinLayer.position.y = -explode * 0.92
    substrateLayer.position.y = -explode * 0.22
    interposerLayer.position.y = explode * 0.34
    dieLayer.position.y = explode * 0.88
    ihsLayer.position.y = explode * 1.48

    // Subtle vertical alignment guides appear only during explosion
    const viaH = explode * 0.56
    for (const v of vias) {
      v.visible = explode > 0.02
      v.scale.y = Math.max(0.001, viaH)
      v.position.y = -viaH * 0.5
    }

    // Restrained datum ring stays grounded and fades in spirit with scale
    datum.rotation.y = -t * 0.03
    datum.position.y = -0.18 - explode * 0.45

    // Subtle shader signal pulses along interposer routing grid
    interposerShader.uniforms.time.value = t
    interposerShader.uniforms.reveal.value = explode
  }
  update.setTheme = (pal) => {
    ihsSideMat.color.setHex(pal.ihsSide)
    ihsSideMat.roughness = pal.ihsRough
    subSideMat.color.setHex(pal.subSide)
    interposerShader.uniforms.uTraceCol.value.set(...pal.traceCol)
    interposerShader.uniforms.uPulseCol.value.set(...pal.pulseCol)
  }
  return update
}

// ── Gimbal hardware (preserved for Engineering & Projects pages) ────────────

function hardware(p, obj) {
  const outer = group(p),
    rings = []
  for (let i = 0; i < 3; i++) {
    let g = group(i ? rings[i - 1] : outer)
    rings.push(g)
    const o = obj.getObjectByName('Gimbal' + i).clone()
    g.add(o)
    o.rotation.x = pi / 2
    for (const s of [-1, 1]) {
      const hub = group(g)
      hub.rotation.z = (s * pi) / 2
      const at = 1.57 - i * 0.293
      for (const [dy, r, h, m] of [
        [0.06, 0.097, 0.29, rim],
        [0.092, 0.147, 0.055, dark],
        [0.125, 0.108, 0.03, ivory],
        [0.146, 0.08, 0.024, black],
        [0.16, 0.05, 0.01, lit],
      ])
        rod(hub, m, r, h, 0, at + dy)
    }
  }
  const nucleus = group(p)
  ball(nucleus, metal(0x3a3f3c, 0.86, 0.22), 0.63)
  const light = mesh(
    nucleus,
    new T.SphereGeometry(0.65, 88, 52),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { time: { value: 0 } },
      vertexShader:
        'varying vec3 v;varying vec3 n; void main(){v=position;n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 v;varying vec3 n;uniform float time;void main(){
 float edge=pow(1.-abs(normalize(n).z),1.8);float wave=sin(atan(v.z,v.x)*3.+time)*.077*cos(v.y*3.);
 float a=pow(max(0.,cos(99.*(v.y+wave))),6.);float b=pow(max(0.,cos(atan(v.z,v.x)*32.)),14.);
 gl_FragColor=vec4(vec3(.86,.85,.81)*(.12+.48*a+.18*b+.9*edge),.62);}`,
    }),
  )
  return (t, s, rot, tilt) => {
    outer.rotation.set(tilt, -0.55 + rot, 0)
    rings[0].rotation.x = 0.31 + Math.sin(t * 0.34) * 0.29
    rings[1].rotation.set(t * 0.37 + 0.91, 0, pi / 2)
    rings[2].rotation.set(-t * 0.53 - 0.17, 0, pi / 2)
    rings[1].position.z = s * 0.74
    rings[2].position.z = s * 0.82
    nucleus.rotation.y = t * 0.19 + rot
    light.material.uniforms.time.value = t * 0.75
  }
}

// ── Interactive Technology Lab Workstations (Events & Practice Hub) ─────────

function lab(p, hit) {
  let tick = () => {}
  const painters = []
  box(p, black, 6.6, 0.25, 2.3, 0, -1.04, 0, 0.05)
  box(p, rim, 6.62, 0.04, 2.31, 0, -0.94, 0)
  for (let s of [-1, 1]) {
    const x = s * 1.42,
      g = group(p, x, 0, 0)
    g.rotation.y = -s * 0.115
    rod(g, rim, 0.105, 0.9, 0, -0.46, -0.11)
    box(g, dark, 1.12, 0.07, 0.57, 0, -0.88, -0.1, 0.03)
    box(g, dark, 2.72, 1.77, 0.16, 0, 0.22, 0.02, 0.06)
    box(g, black, 2.64, 1.7, 0.05, 0, 0.22, 0.112, 0.04)
    const paintScreen = (c, w, h, pal) => {
      const gradient = c.createLinearGradient(0, 0, w, h)
      gradient.addColorStop(0, pal.screenTop)
      gradient.addColorStop(1, pal.screenBot)
      c.fillStyle = gradient
      c.fillRect(0, 0, w, h)
      text(c, s < 0 ? '01   /   PARTICIPATE' : '02   /   EXPLORE', 17, 36, 41, pal.screenSub)
      text(c, s < 0 ? 'Events' : 'STEM Universe', 62, 33, 119, pal.screenText, 'left', false)
      for (let i = 0; i < 8; i++) {
        if (s < 0) {
          for (let j = 0; j < 3; j++) {
            c.fillStyle = (i + j * 2) % 5 ? pal.screenCellOff : pal.screenCellOn
            c.fillRect(38 + i * 71, 190 + j * 40, 62, 31)
          }
        } else if (i < 4)
          text(
            c,
            [
              '01   /   Science',
              '02   /   Technology',
              '03   /   Engineering',
              '04   /   Mathematics',
            ][i],
            23,
            33,
            181 + i * 37,
            pal.screenSub,
          )
      }
      text(c, 'OPEN STATION   ↗', 21, 38, 358, pal.screenText)
    }
    const screen = draw(g, 2.55, 1.57, 0, 0.22, 0.146, (c, w, h) =>
      paintScreen(c, w, h, THEMES.dark),
    )
    const map = screen.material.map
    const ctx = map.image.getContext('2d')
    let curPal = THEMES.dark
    let prior = ''
    let strip = ctx.getImageData(0, 310, map.image.width, 86)
    const redraw = (pal) => {
      curPal = pal
      paintScreen(ctx, map.image.width, map.image.height, pal)
      strip = ctx.getImageData(0, 310, map.image.width, 86)
      map.needsUpdate = true
      if (s < 0 && prior) {
        const msg = prior
        prior = ''
        tick(msg)
      }
    }
    painters.push(redraw)
    if (s < 0) {
      tick = (message) => {
        if (message === prior) return
        prior = message
        ctx.putImageData(strip, 0, 310)
        if (message) {
          ctx.fillStyle = curPal.stripBg
          ctx.fillRect(24, 317, map.image.width - 48, 69)
          text(
            ctx,
            message.length > 39 ? message.slice(0, 38) + '…' : message,
            22,
            38,
            351,
            curPal.screenText,
            'left',
            false,
          )
        }
        map.needsUpdate = true
      }
    }
    hit.push([screen, s < 0 ? 'events' : 'station:stem', 2.55, 1.57])
    box(g, accentMat, 0.08, 0.012, 0.01, 1.19, -0.597, 0.14)
    const keys = group(g, 0, -0.859, 0.73)
    keys.rotation.x = -0.11
    box(keys, black, 1.8, 0.06, 0.56)
    for (let i = 0; i < 15; i++)
      for (let j = 0; j < 5; j++)
        box(
          keys,
          i === 14 && j === 3 ? accentMat : dark,
          0.1,
          0.029,
          0.089,
          (i - 7) * 0.116,
          0.05,
          (j - 2) * 0.108,
        )
  }
  tick.setTheme = (pal) => painters.forEach((fn) => fn(pal))
  return tick
}

// ── Physical 5-Volume Bookshelf (theme-aware architectural spines) ──────────

function library(p, hit) {
  const widths = [0.96, 1.0, 1.08, 1.02, 0.96]
  const gap = 0.08
  const totalW = widths.reduce((acc, v) => acc + v, 0) + gap * (widths.length - 1)
  const backMat = metal(0x111311, 0.25, 0.65)
  const frameMat = metal(0x1b1e1b, 0.48, 0.42)
  const bookItems = []
  box(p, backMat, 6.2, 3.25, 0.19, 0, -0.1, -0.58, 0.08)
  for (const x of [-3, 3]) {
    box(p, frameMat, 0.2, 3.25, 1.15, x, -0.1, -0.08, 0.04)
    box(p, rim, 0.026, 3.12, 0.025, x, -0.1, 0.504)
  }
  for (let y of [1.46, -1.66]) {
    box(p, frameMat, 6.1, 0.146, 1.16, 0, y, 0, 0.025)
    box(p, rim, 5.97, 0.015, 0.02, 0, y + 0.035, 0.585)
    box(p, stone, 5.68, 0.017, 0.03, 0, y - 0.077, 0.49)
  }
  let cursorX = -totalW / 2
  for (let i = 0; i < shelf.length; i++) {
    const w = widths[i] || 0.98
    const h = 2.72 + Math.sin(i * 1.9) * 0.09
    const x = cursorX + w / 2
    cursorX += w + gap
    const y = -1.585 + h / 2
    const g = group(p, x, y, 0.017)
    const m = metal(THEMES.dark.spineTop[i % THEMES.dark.spineTop.length], 0.06, 0.84)
    box(g, m, w, h, 0.84, 0, 0, 0, 0.05)
    box(g, ivory, w - 0.08, 0.018, 0.72, 0, h / 2, 0.005)
    const paintSpine = (c, W, H, col) => {
      c.clearRect(0, 0, W, H)
      text(c, num(i + 1), 54, W / 2, 58, col, 'center', false)
      c.fillStyle = col
      c.fillRect(0.24 * W, 102, 0.52 * W, 1.8)
      c.save()
      c.translate(W / 2, H * 0.54)
      c.rotate(pi / 2)
      let label = names[shelf[i]]
        .replace('STEM Echelon', 'STEM Echelon')
        .replace(' & Feedback', '')
        .replace(' & Achievements', ' & Ach.')
      text(c, label, Math.min(34, (H - 170) / Math.max(1, label.length * 0.52)), 0, 0, col, 'center', false)
      c.restore()
      text(c, 'S / E', 18, W / 2, H - 36, col, 'center')
    }
    const face = draw(
      g,
      w,
      h,
      0,
      0,
      0.423,
      (c, W, H) => paintSpine(c, W, H, THEMES.dark.spineTopInk[i % THEMES.dark.spineTopInk.length]),
      256,
    )
    bookItems.push({ i, m, face, paintSpine })
    hit.push([face, shelf[i], w, h, g])
  }
  return {
    setTheme(pal) {
      backMat.color.setHex(pal.shelfBack)
      frameMat.color.setHex(pal.shelfFrame)
      for (const item of bookItems) {
        item.m.color.setHex(pal.spineTop[item.i % pal.spineTop.length])
        const map = item.face.material.map
        item.paintSpine(
          map.image.getContext('2d'),
          map.image.width,
          map.image.height,
          pal.spineTopInk[item.i % pal.spineTopInk.length],
        )
        map.needsUpdate = true
      }
    },
  }
}

// ── Scene Initialisation ────────────────────────────────────────────────────

export async function initScene(canvas, focus, initialTheme = 'dark') {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.04

  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(35, 1, 0.05, 65)
  const pm = new T.PMREMGenerator(renderer),
    env = new RoomEnvironment(renderer)
  scene.environment = pm.fromScene(env, 0.04).texture
  env.dispose()
  pm.dispose()

  // Theme-reactive physically believable studio lighting
  const hemiLight = new T.HemisphereLight(0xf4f2ec, 0x1d201d, 1.05)
  scene.add(hemiLight)
  const keyLight = set(new T.DirectionalLight(0xf7f4ec, 2.25), scene, 4.5, 6.5, 4.0)
  const rimLight = set(new T.DirectionalLight(0xd5d2c8, 2.1), scene, -4.2, 2.2, -3.0)
  const fillLight = set(new T.DirectionalLight(0x62665f, 0.85), scene, -2.5, -1.8, 3.5)

  const asset = (
    await new GLTFLoader().parseAsync(
      binary.buffer.slice(binary.byteOffset, binary.byteOffset + binary.byteLength),
      '',
    )
  ).scene
  asset.traverse((m) => {
    if (!m.material) return
    if (m.material.name === 'led') m.material = lit
    else if (m.material.name === 'blued') m.material = slate
    else if (m.material.name === 'ceramic') m.material = ivory
    else if (m.material.name === 'chrome' || m.material.name === 'silver') m.material = rim
    else if (m.material.name === 'obsidian') m.material = black
  })

  const stages = group(scene),
    intro = group(stages)

  // ONE persistent, highly detailed 3D microprocessor for the entire homepage hero/mission sequence
  const updateChip = microprocessor(intro)

  const hit = [],
    bench = group(stages, 0, -7.6),
    stack = group(stages, 0, -15.2)
  const updateDisplay = lab(bench, hit)
  const shelfCtrl = library(stack, hit)

  let activeTheme = 'dark'
  function applyTheme(mode) {
    activeTheme = mode === 'light' ? 'light' : 'dark'
    const pal = THEMES[activeTheme]
    renderer.toneMappingExposure = pal.exposure
    hemiLight.color.setHex(pal.hemiSky)
    hemiLight.groundColor.setHex(pal.hemiGround)
    hemiLight.intensity = pal.hemiInt
    keyLight.color.setHex(pal.keyColor)
    keyLight.intensity = pal.keyInt
    rimLight.color.setHex(pal.rimColor)
    rimLight.intensity = pal.rimInt
    fillLight.color.setHex(pal.fillColor)
    fillLight.intensity = pal.fillInt
    dark.color.setHex(pal.dark)
    rim.color.setHex(pal.rim)
    black.color.setHex(pal.black)
    ivory.color.setHex(pal.ivory)
    slate.color.setHex(pal.slate)
    sage.color.setHex(pal.sage)
    stone.color.setHex(pal.stone)
    accentMat.color.setHex(pal.accent)
    pinGold.color.setHex(pal.pinGold)
    lit.color.setHex(pal.lit)
    updateChip.setTheme(pal)
    updateDisplay.setTheme(pal)
    shelfCtrl.setTheme(pal)
  }
  applyTheme(initialTheme)

  let detail,
    update = () => {},
    cache = ''
  function load(id) {
    if (cache === id) return
    if (detail) {
      scene.remove(detail)
      detail.traverse((o) => {
        o.geometry?.dispose()
        o.material?.map?.dispose()
        if (
          o.material &&
          !sharedMaterials.has(o.material) &&
          !['ceramic', 'chrome', 'silver', 'obsidian', 'blued'].includes(o.material.name)
        )
          o.material.dispose()
      })
    }
    cache = id
    detail = group(scene)
    update = id ? exhibit(id, detail, asset) : () => {}
  }

  let prevSize = ''
  function render({
    p,
    t,
    id,
    rot,
    tilt,
    value,
    selection,
    station,
    launch,
    hover,
    scroll = 0,
    message,
  }) {
    let w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    const small = w < 780 && h > w * 0.85

    // Stage transition progress to Lab (a) and Library (b)
    let a = smooth(p, 0.34, 0.5),
      b = smooth(p, 0.65, 0.9),
      introY = 7.6 * (a + b),
      field = 5.95,
      xc = 0.708,
      yc = 0.485

    // Homepage strictly keeps the persistent microprocessor — never swaps to unrelated objects
    load(id || '')
    stages.visible = !id
    intro.visible = p < 0.49
    bench.visible = p > 0.34 && p < 0.89
    stack.visible = p > 0.64

    if (!id) {
      updateDisplay(message)

      // 4-stage continuous, reversible microprocessor choreography:
      // Stage 1 (0.00..0.11): Introduction — assembled, poised 3/4 view
      // Stage 2 (0.11..0.22): Exploration — camera moves closer, revealing pins, caps, and etchings
      // Stage 3 (0.20..0.37): Inside — controlled exploded-view revealing all 5 physical layers & signal flow
      // Stage 4 (0.36..0.46): Reassembly & smooth transition down into the existing interactive Lab
      const exploreIn = smooth(p, 0.08, 0.21)
      const exploreOut = 1 - smooth(p, 0.34, 0.46)
      const zoomFactor = exploreIn * exploreOut
      const explodeIn = smooth(p, 0.18, 0.29)
      const explodeOut = 1 - smooth(p, 0.35, 0.45)
      const explode = clamp(explodeIn * explodeOut)

      field =
        Math.max(5.85, (4.9 * h) / (w * 0.49)) * (1 - a) +
        a * Math.max(5.2, (6.81 * h) / (w * 0.535))
      if (small) {
        field =
          Math.max(8.7, (4.85 * h) / (w * 0.94)) * (1 - a) +
          a * Math.max(h < 655 ? 11 : 9.8, (6.95 * h) / (w * 0.99))
        xc = 0.5
        yc = h < 655 ? 0.674 : 0.648
      } else {
        xc += 0.003 * b
        yc += a * 0.015
        field = Math.max(field, 6.92 * b)
      }

      // Smooth dolly closer during Stage 2 exploration, expanding for exploded layers in Stage 3
      field -= zoomFactor * (small ? 0.45 : 0.85)
      field += explode * (small ? 1.55 : 1.15)
      if (!small) yc -= explode * 0.045

      updateChip(t, explode, rot, tilt, zoomFactor)

      stages.position.y = introY
      stack.rotation.y = (b - 1) * 0.72 + rot * 0.12
      bench.rotation.y = rot * 0.15
      bench.rotation.x = (1 - a) * 0.28

      if (station) {
        field += (2.05 - field) * launch
        xc += (0.5 - xc) * launch
        yc += (0.5 - yc) * launch
        stages.position.x = (station === 'events' ? 1 : -1) * 1.42 * launch
        stages.position.y -= 0.23 * launch
      } else stages.position.x = 0
    } else {
      field = Math.max(4.8, (5 * h) / w)
      xc = 0.5
      yc = 0.5
    }

    if (detail && cache) {
      detail.position.y = 0
      detail.rotation.y = rot
      detail.rotation.x = tilt
      update(t, value, selection, scroll, rot, tilt)
    }

    let dist = 8.8 - 1.15 * a + 0.85 * b
    cam.position.set(0, 1.28 - 0.66 * a - 0.43 * b, dist)
    cam.lookAt(0, 0, 0)
    cam.fov = (2 * Math.atan(field / (dist * 2)) * 180) / pi
    cam.setViewOffset(w, h, (0.5 - xc) * w, (0.5 - yc) * h, w, h)
    cam.updateMatrixWorld()

    if (prevSize !== w + '_' + h) {
      prevSize = w + '_' + h
      renderer.setPixelRatio(
        Math.min(
          renderer.getContext().getExtension('WEBGL_debug_renderer_info') &&
            renderer.getContext().getParameter(37446)?.includes?.('SwiftShader')
            ? 0.65
            : 1.65,
          devicePixelRatio,
          Math.sqrt(2200000 / (w * h)),
        ),
      )
      renderer.setSize(w, h, false)
    }

    if (!id) {
      for (let [obj, key, W, H, g] of hit) {
        let visible = g ? p > 0.82 : p > 0.44 && p < 0.7
        if (g) g.position.z += ((hover === key ? 0.29 : 0.017) - g.position.z) * 0.26
        if (!visible) {
          focus(key)
          continue
        }
        let points = [
          [-1, 1],
          [1, 1],
          [-1, -1],
          [1, -1],
        ].map(([x, y]) => obj.localToWorld(new T.Vector3((x * W) / 2, (y * H) / 2, 0)).project(cam))
        const xs = points.map((v) => ((v.x + 1) * w) / 2),
          ys = points.map((v) => ((1 - v.y) * h) / 2)
        focus(
          key,
          Math.min(...xs),
          Math.min(...ys),
          Math.max(...xs) - Math.min(...xs),
          Math.max(...ys) - Math.min(...ys),
        )
      }
    }
    renderer.render(scene, cam)
  }
  render.setTheme = applyTheme
  return render
}

// ── Subject-Specific Exhibits for Internal Chapter Pages ────────────────────

function exhibit(id, p, asset) {
  const g = group(p),
    arr = [],
    add = (x) => (arr.push(x), x)
  if (id === 'engineering' || id === 'projects') {
    let animate = hardware(g, asset)
    g.scale.setScalar(0.85)
    return (t, v, i, s) => {
      animate(t, id === 'engineering' ? 1 - v : 0, 0, 0)
      g.rotation.y = 0.34 * Math.sin(t * 0.5) + s * 0.8
    }
  }
  if (id === 'science') {
    box(g, dark, 2.66, 0.17, 1.3, 0, -1.5, 0, 0.04)
    for (let x of [-1.1, 1.1]) {
      rod(g, rim, 0.053, 3, x, 0, -0.28)
      rod(g, slate, 0.13, 0.25, x, -1.35, -0.28)
    }
    box(g, ivory, 2.4, 0.11, 0.14, 0, 1.46, -0.28)
    let pivot = group(g, 0, 1.37)
    rod(pivot, rim, 0.11, 0.48, 0, 0, -0.15).rotation.x = pi / 2
    let cable = rod(pivot, ivory, 0.013, 1),
      weight = ball(pivot, stone, 0.24)
    tor(g, sage, 0.45, 0.012, 0, 1.37, -0.19)
    return (t, v) => {
      const L = 0.25 + v * 1.75
      let H = 1.14 * L
      cable.scale.y = H
      cable.position.y = -H / 2
      weight.position.y = -H
      pivot.rotation.z = 0.23 * Math.sin(t * Math.sqrt(9.81 / L))
      g.rotation.y = 0.35 * Math.cos(t * 0.23)
    }
  }
  if (id === 'technology' || id === 'admin') {
    box(g, dark, 3.45, 2.95, 0.14, 0, 0, 0, 0.065)
    for (let s of [-1, 1])
      for (let i = 0; i < 15; i++) {
        const y = (i - 7) * 0.14
        box(g, i === 7 ? lit : sage, 1.05, 0.014, 0.015, s * 1.09, y, 0.079)
        box(g, ivory, 0.08, 0.05, 0.07, s * 0.68, y * 0.64, 0.115)
        box(g, i % 3 ? slate : rim, 0.18, 0.094, 0.14, s * 1.34, y, 0.14, 0.015)
      }
    box(g, black, 1.3, 1.34, 0.18, 0, 0, 0.15, 0.055)
    box(g, rim, 1.05, 1.1, 0.1, 0, 0, 0.261, 0.05)
    draw(g, 0.93, 0.94, 0, 0, 0.32, (c, w, h) =>
      text(c, id === 'admin' ? 'CMS' : 'CPU', 55, w / 2, h / 2, '#161919', 'center'),
    )
    let dot = ball(g, lit, 0.076, 0, 0, 0.38),
      led = ball(g, lit, 0.117, 1.46, 0, 0.18)
    return (t, v, i, s) => {
      g.rotation.set(-0.52 + 0.35 * s, 0.48 * Math.sin(t * 0.33), -0.24)
      dot.visible = v > 0.01
      led.material = dot.visible ? lit : black
      dot.position.x = 3 * ((t % 2) / 2 - 0.5)
      g.position.z = s
    }
  }
  if (id === 'mathematics' || id === 'blogs') {
    let geo = new T.PlaneGeometry(3.3, 3.3, 56, 56),
      a = geo.attributes.position
    mesh(
      g,
      geo,
      new T.MeshBasicMaterial({ color: 0xc5c2b9, wireframe: true, transparent: true, opacity: 0.72 }),
    )
    g.rotation.x = -0.99
    return (t, v) => {
      g.rotation.z = t * 0.12
      for (let j = 0; j < a.count; j++) {
        let x = a.getX(j),
          y = a.getY(j)
        a.setZ(
          j,
          id === 'blogs'
            ? 0.36 * (Math.sin(4 * x + t) + Math.sin(4 * y + t + v * 6.28))
            : 0.57 * Math.cos(Math.hypot(x, y) * (2 + 5 * v) - t),
        )
      }
      a.needsUpdate = true
    }
  }
  if (id === 'contact') {
    for (let i = 0; i < 26; i++) {
      let a = i * 2.4,
        y = i / 13 - 1 + 0.035,
        r = Math.sqrt(1 - y * y) * 1.56
      let point = [Math.sin(a) * r, y * 1.55, Math.cos(a) * r]
      add(ball(g, i % 3 ? stone : ivory, i % 3 ? 0.078 : 0.128, ...point))
      connect(g, point, [0, 0, 0], rim, 0.012)
      if (i > 4) connect(g, point, arr[i - 5].position.toArray(), sage, 0.008)
    }
    ball(g, slate, 0.38)
    for (let i = 0; i < 3; i++) tor(g, sage, 1.9, 0.005).rotation.y = i
    return (t, v) => {
      g.rotation.y = t * 0.2
      arr.forEach((o, i) => o.scale.setScalar(1 + 0.5 * Math.sin(t * 3 + i + v * 9)))
      g.rotation.z = v
    }
  }
  if (id === 'achievements') {
    for (let s of [-1, 1]) box(g, slate, 0.51, 1.47, 0.042, s * 0.37, 1, -0.16).rotation.z = -s * 0.48
    rod(g, rim, 1.13, 0.18, 0, -0.29).rotation.x = pi / 2
    tor(g, ivory, 1, 0.024, 0, -0.29, 0.1)
    for (let i = 0; i < 56; i++)
      box(
        g,
        lit,
        0.014,
        0.093,
        0.014,
        Math.sin((i * tau) / 56) * 0.89,
        Math.cos((i * tau) / 56) * 0.89 - 0.29,
        0.099,
      ).rotation.z = (-i * tau) / 56
    draw(g, 1.5, 1.52, 0, -0.29, 0.12, (c, w, h) => {
      text(c, 'STEM', 105, w / 2, h * 0.45, '#161919', 'center', false)
      text(c, 'E C H E L O N', 33, w / 2, h * 0.64, '#303432', 'center')
    })
    return (t, v) => {
      g.rotation.y = 0.44 * Math.cos(t) + v * pi * 2
    }
  }
  if (id === 'events' || id === 'opportunities') {
    for (let j = 0; j < 3; j++) tor(g, j === 1 ? stone : sage, 1.42, 0.027, 0, 0, j * 0.35 - 0.36)
    for (let i = 0; i < 36; i++) {
      let a = (tau * i) / 36,
        o = group(g, Math.sin(a) * 1.42, Math.cos(a) * 1.42)
      o.rotation.z = -a
      box(o, i % 3 ? rim : slate, 0.17, 0.21, 0.92, 0, 0, 0, 0.024)
      if (i % 3 === 0)
        draw(o, 0.32, 0.28, 0, 0, 0.48, (c, w, h) =>
          text(c, num(i / 3 + 1), 37, w / 2, h / 2, '#f0eee8', 'center'),
        )
    }
    box(p, stone, 0.032, 0.26, 0.04, 0, 1.7, 0.67)
    return (t, v) => {
      g.rotation.set(0.3 * Math.sin(0.43 * t), 0.36 * Math.cos(0.43 * t), v * tau)
    }
  }
  if (id === 'practice') {
    for (let k = 0; k < 8; k++) {
      const o = add(group(g, (k - 3.5) * 0.48, 0))
      box(o, slate, 0.44, 0.65, 0.48, 0, 0, 0, 0.024)
      draw(o, 0.42, 0.6, 0, 0, 0.25, (c, w, h) =>
        text(c, [2, 5, 8, 12, 17, 23, 34, 41][k], 44, w / 2, h / 2, '#f0eee8', 'center'),
      )
    }
    return (t, v) => {
      g.rotation.set(0.23, 0.3 * Math.sin(t), 0.11)
      arr.forEach((a, i) => (a.position.y = i === Math.round(v * 7) ? 0.52 : 0))
    }
  }
  if (id === 'resources') {
    for (let i = 0; i < 5; i++) {
      let o = add(group(g, 0, 1.13 - i * 0.58))
      box(o, dark, 2.6, 0.52, 1.4, 0, 0, 0, 0.04)
      box(o, i % 2 ? slate : rim, 2.45, 0.43, 0.08, 0, 0, 0.72, 0.035)
      box(o, ivory, 0.7, 0.075, 0.14, 0, 0, 0.8, 0.02)
    }
    return (t, v, i) => {
      g.rotation.set(0.31, 0.46 + 0.12 * Math.sin(t), 0)
      arr.forEach(
        (o, j) =>
          (o.position.z += (((i + Math.floor(v * 4)) % 5 === j ? 0.83 : 0) - o.position.z) * 0.2),
      )
    }
  }
  if (id === 'edit') {
    const hinge = group(g, -1.08, 0, 0.13)
    box(g, ivory, 2.09, 2.93, 0.19, 0, 0, 0, 0.02)
    box(hinge, slate, 2.16, 3, 0.054, 1.08, 0, 0, 0.018)
    draw(hinge, 2.13, 2.97, 1.08, 0, 0.03, (c, w, h) => {
      c.fillStyle = '#303432'
      c.fillRect(0, 0, w, h)
      text(c, 'STEM  /  ECHELON', 21, 34, 52, '#c5c2b9')
      text(c, 'THE', 53, 32, 146, '#f0eee8', 'left', false)
      text(c, 'ECHELON', 101, 29, 235, '#f0eee8', 'left', false)
      text(c, 'EDIT', 113, 30, 330, '#f0eee8', 'left', false)
      c.strokeStyle = '#c5c2b9'
      for (let j = 0; j < 32; j++) {
        c.beginPath()
        c.ellipse(w / 2, h * 0.744, 230, 78, j * 0.065, 0, tau)
        c.stroke()
      }
    })
    return (t, v) => {
      g.rotation.set(0.11, -0.38 + 0.24 * Math.sin(0.53 * t), -0.13)
      hinge.rotation.y = -v * 1.64
    }
  }
  let about = id === 'about',
    count = 4
  for (let j = 0; j < count; j++) {
    let o = add(group(g)),
      a = (j * tau) / count
    o.rotation.y = a
    o.position.set(Math.sin(a) * 1.23, 0, Math.cos(a) * 1.23)
    box(o, j % 2 ? slate : rim, 1.18, 1.65, 0.096, 0, 0, 0, 0.035)
    draw(o, 1.1, 1.56, 0, 0, 0.055, (c, w, h) => {
      c.fillStyle = j % 2 ? '#303432' : '#f0eee8'
      c.fillRect(0, 0, w, h)
      let col = j % 2 ? '#f0eee8' : '#161919'
      text(c, about ? 'STEM'[j] : num(j + 1), 74, 24, 64, col, 'left', false)
      text(
        c,
        (about
          ? ['Science', 'Technology', 'Engineering', 'Mathematics']
          : ['Projects', 'Blogs', 'Resources', 'Opportunities'])[j],
        32,
        24,
        128,
        col,
        'left',
        false,
      )
      c.strokeStyle = col
      for (let k = 0; k < 19; k++) {
        c.beginPath()
        c.ellipse(w * 0.5, h * 0.64, 110, k * 4 + 4, k * 0.08 * (j + 1), 0, tau)
        c.stroke()
      }
    })
  }
  return (t, v, i) => {
    let a = about ? t * 0.16 + v * 0.6 : 0.19 * Math.sin(t * 0.8)
    let angle = a - (i * tau) / count
    g.rotation.set(0.13, g.rotation.y + (angle - g.rotation.y) * 0.16, 0.05)
    arr.forEach((o, j) => (o.position.y = (j % 2 ? 1 : -1) * 0.49 * (1 - v)))
  }
}
