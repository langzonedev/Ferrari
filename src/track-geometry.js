import * as THREE from 'three'

// All scenery uses the same local frame. Positive x is to the driver's left.
// For boxes, planes and signs, dimensions are in metres.
export function frame(p, lateral = 0, elevation = 0, along = 0, turn = 0) {
  const c = Math.cos(p.heading),
    s = Math.sin(p.heading)
  return {
    x: p.x + lateral * c + along * s,
    y: p.y + elevation,
    z: p.z - lateral * s + along * c,
    heading: p.heading + turn,
  }
}
export function point(p, x = 0, y = 0, z = 0) {
  const c = Math.cos(p.heading),
    s = Math.sin(p.heading)
  return [p.x + x * c + z * s, p.y + y, p.z - x * s + z * c]
}

export function random(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}

export function canvasTexture(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'), w, h)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.anisotropy = 4
  return map
}

const color = new THREE.Color()
// Static scenery is batched by material. Each quad gets four independent
// vertices to keep edges sharp and allow different colours on neighbouring faces.
export class Batch {
  constructor() {
    this.positions = []
    this.colors = []
    this.uv = []
    this.indices = []
  }
  quad(a, b, c, d, tint, u0 = 0, v0 = 0, u1 = 1, v1 = 1) {
    const i = this.positions.length / 3
    this.positions.push(...a, ...b, ...c, ...d)
    this.uv.push(u0, v0, u1, v0, u1, v1, u0, v1)
    if (Array.isArray(tint)) color.setRGB(...tint)
    else color.set(tint)
    for (let j = 0; j < 4; j++) this.colors.push(color.r, color.g, color.b)
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  panel(p, x0, y0, x1, y1, z, tint) {
    this.quad(point(p, x0, y0, z), point(p, x1, y0, z), point(p, x1, y1, z), point(p, x0, y1, z), tint)
  }
  box(p, x, y, z, w, h, d, tint) {
    const l = x - w / 2,
      r = x + w / 2,
      t = z - d / 2,
      b = z + d / 2
    const lo = y - h / 2,
      hi = y + h / 2
    const a = point(p, l, lo, t),
      aa = point(p, l, hi, t)
    const e = point(p, l, lo, b),
      ee = point(p, l, hi, b)
    const f = point(p, r, lo, b),
      ff = point(p, r, hi, b)
    const g = point(p, r, lo, t),
      gg = point(p, r, hi, t)
    this.quad(a, aa, gg, g, tint)
    this.quad(f, ff, ee, e, tint)
    this.quad(e, ee, aa, a, tint)
    this.quad(g, gg, ff, f, tint)
    this.quad(aa, ee, ff, gg, tint)
    this.quad(a, g, f, e, tint)
  }
  finish(parent, name, options = {}, unlit = false) {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    geometry.setIndex(this.indices)
    if (!unlit) geometry.computeVertexNormals()
    const settings = { side: THREE.DoubleSide, vertexColors: true, ...options }
    const material = unlit ? new THREE.MeshBasicMaterial(settings) : new THREE.MeshLambertMaterial(settings)
    const mesh = new THREE.Mesh(geometry, material)
    mesh.name = name
    mesh.receiveShadow = !unlit
    parent.add(mesh)
    return mesh
  }
}

// Project static trees and structures into a single ground-space mask. This
// keeps the 3 km scene independent of a moving shadow camera or cascade splits.
export function staticShade() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 2048
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, 2048, 2048)
  ctx.scale(2048 / 800, 2048 / 800)
  ctx.translate(110, 344)
  return {
    tree(atlas, x, z, h, w, species) {
      ctx.save()
      ctx.globalAlpha = 0.42
      ctx.translate(x, z)
      ctx.transform(0.6, 0.8, -0.78, 0.585, 0, 0)
      ctx.drawImage(atlas, species * 512, 0, 512, 512, -w * 0.5, -h, w, h)
      ctx.restore()
    },
    architecture(batch) {
      ctx.fillStyle = '#929bac'
      const vertices = batch.positions
      for (let i = 0; i < vertices.length; i += 12) {
        ctx.beginPath()
        for (let j = i; j < i + 12; j += 3) {
          const y = Math.max(0, vertices[j + 1])
          ctx.lineTo(vertices[j] + y * 0.78, vertices[j + 2] - y * 0.585)
        }
        ctx.fill()
      }
    },
    apply(parent) {
      const map = new THREE.CanvasTexture(canvas)
      map.colorSpace = THREE.SRGBColorSpace
      const surfaces = [
        'Asphalt',
        'Kerbs and linework',
        'Grass shoulders',
        'Gravel traps',
        'Rolling landscape',
      ]
      for (const mesh of parent.children) {
        if (!surfaces.includes(mesh.name)) continue
        const mat = mesh.material
        const initial = mat.onBeforeCompile
        const key = mat.customProgramCacheKey()
        mat.customProgramCacheKey = () => key + ' + static shade'
        mat.userData.shade = map
        mat.onBeforeCompile = (shader, renderer) => {
          initial.call(mat, shader, renderer)
          shader.uniforms.shade = { value: map }
          shader.vertexShader =
            'varying vec2 shadeUv;\n' +
            shader.vertexShader.replace(
              '#include <begin_vertex>',
              '#include <begin_vertex>\nshadeUv = (position.xz + vec2(110.,344.)) / 800.; shadeUv.y = 1. - shadeUv.y;',
            )
          shader.fragmentShader =
            'varying vec2 shadeUv; uniform sampler2D shade;\n' +
            shader.fragmentShader.replace(
              '#include <color_fragment>',
              '#include <color_fragment>\ndiffuseColor.rgb *= texture2D(shade,shadeUv).rgb;',
            )
        }
      }
    },
  }
}
