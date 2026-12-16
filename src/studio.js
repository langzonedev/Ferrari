import * as T from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { model } from './coachwork.js'
import { paints } from './cars.js'

export function contactShadow() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 512
  const ctx = c.getContext('2d')
  for (const [blur, a, w, h] of [
    [12, 0.7, 178, 389],
    [24, 0.8, 196, 414],
    [26, 0.7, 165, 362],
  ]) {
    ctx.filter = 'blur(' + blur * 0.72 + 'px)'
    ctx.fillStyle = 'rgba(0,0,0,' + a + ')'
    ctx.beginPath()
    ctx.roundRect(128 - w / 2, 256 - h / 2, w, h, 39)
    ctx.fill()
  }
  const shadow = new T.Mesh(
    new T.PlaneGeometry(2.85, 5.7),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(c),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.014
  return shadow
}

export function studio(renderer) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(21, 1, 0.1, 70)
  const light = new T.DirectionalLight(0xfff6f2, 0.92)
  light.position.set(2, 5, 5)
  scene.add(light, new T.HemisphereLight(0xe9edff, 0x42241f, 0.21), contactShadow())
  const rim = new T.DirectionalLight(0xe7eeff, 1.35)
  rim.position.set(-3, 2, -2)
  scene.add(rim)
  scene.environmentIntensity = 0.32
  scene.environmentRotation.y = 0.41
  const ready = new HDRLoader().loadAsync('./public/studio.hdr').then((env) => {
    env.mapping = T.EquirectangularReflectionMapping
    scene.environment = env
  })
  const models = new Map()
  let current
  function select(car, paint = car.paint) {
    if (current) scene.remove(current.root)
    if (!models.has(car.id)) {
      if (models.size >= 2) {
        const oldest = models.keys().next().value
        const dispose = new Set()
        models.get(oldest).root.traverse((node) => {
          if (node.isMesh) {
            dispose.add(node.geometry)
            dispose.add(node.material)
            if (node.material.map) dispose.add(node.material.map)
          }
        })
        for (const resource of dispose) resource.dispose()
        models.delete(oldest)
      }
      models.set(car.id, model(car))
    }
    current = models.get(car.id)
    current.paint.color.setHex(paints[paint][1])
    current.paint.metalness = paint === 3 ? 0.78 : 0.44
    scene.add(current.root)
    current.root.position.set(0, 0, 0)
    current.root.rotation.set(0, 0, 0)
    current.body.rotation.set(0, 0, 0)
    current.red.emissive.setHex(0)
    current.wheels.forEach(({ pivot, w }) => {
      pivot.rotation.y = 0
      w.rotation.x = 0
    })
    return current
  }
  function draw(yaw = 1.035, elev = 0.16, zoom = 1) {
    const ratio = renderer.domElement.width / renderer.domElement.height
    const distance = 10.9 / zoom
    camera.aspect = ratio
    camera.fov = (2 * Math.atan(Math.max(2.5 / ratio, 1.015) / 10.9) * 180) / Math.PI
    camera.position.set(distance * Math.sin(yaw), 0.55 + elev * distance, distance * Math.cos(yaw))
    camera.lookAt(0, 0.567, 0)
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
  }
  return { scene, select, draw, ready }
}

export function createRenderer(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1
  return renderer
}
