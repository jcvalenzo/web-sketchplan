// Vista 3D del plano (solo para mirar). Este archivo y three.js se cargan solo al entrar al modo 3D (ver App.tsx).
// La geometría sale del dominio (buildWalls); aquí solo se traduce a three.js y se libera todo al salir.
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AmbientLight,
  BoxGeometry,
  Color,
  DirectionalLight,
  GridHelper,
  Group,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { buildWalls } from '../domain/walls3d'
import type { WallBox, WallSettings } from '../domain/walls3d'
import type { Plan } from '../domain/plan'
import type { Theme } from '../domain/theme'

/** Separación de la cuadrícula del piso: 1 m. */
const FLOOR_GRID_MM = 1000
/** Campo de visión vertical de la cámara, en grados. */
const CAMERA_FOV_DEG = 45
/** Distancia de la cámara respecto del tamaño del dibujo al encuadrar. */
const CAMERA_DISTANCE_FACTOR = 1

/** Color del tema (variable CSS) o el de respaldo si no hay estilos (pruebas). */
function themeColor(name: string, fallback: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback
}

/** true si el navegador puede crear un contexto WebGL. */
function canUseWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return !!(canvas.getContext('webgl2') ?? canvas.getContext('webgl'))
  } catch {
    return false
  }
}

interface Stage {
  renderer: WebGLRenderer
  scene: Scene
  camera: PerspectiveCamera
  controls: OrbitControls
  walls: Group
  floor: GridHelper | null
  material: MeshStandardMaterial
}

/** Libera las geometrías de un grupo (el material es compartido y se libera aparte). */
function clearGroup(group: Group) {
  for (const child of group.children) if (child instanceof Mesh) child.geometry.dispose()
  group.clear()
}

/** Muros en three.js: el plano tiene y hacia abajo y three.js y hacia arriba, así que planta (x, y) → (x, z). */
function wallMesh(box: WallBox, material: MeshStandardMaterial): Mesh {
  const height = box.top - box.bottom
  const mesh = new Mesh(new BoxGeometry(box.length, height, box.thickness), material)
  mesh.position.set(box.center.x, box.bottom + height / 2, box.center.y)
  mesh.rotation.y = -box.angle
  return mesh
}

export default function View3D({ plan, settings, theme }: { plan: Plan; settings: WallSettings; theme: Theme }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<Stage | null>(null)
  const framed = useRef(false)
  const [failed] = useState(() => !canUseWebGL())
  const boxes = useMemo(() => {
    const built = buildWalls(plan, settings)
    return built.ok ? built.boxes : []
  }, [plan, settings])

  // Escena, cámara, luces y controles: se crean al montar y se liberan al salir del modo 3D.
  useEffect(() => {
    const host = hostRef.current
    if (!host || failed) return
    let renderer: WebGLRenderer
    try {
      renderer = new WebGLRenderer({ antialias: true })
    } catch {
      // Muy raro si canUseWebGL dio true (p. ej. el contexto se perdió): la vista queda vacía.
      return
    }
    renderer.setPixelRatio(window.devicePixelRatio)
    host.appendChild(renderer.domElement)
    const scene = new Scene()
    const camera = new PerspectiveCamera(CAMERA_FOV_DEG, 1, 10, 1_000_000)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    scene.add(new AmbientLight(0xffffff, 0.55))
    const sun = new DirectionalLight(0xffffff, 1.6)
    sun.position.set(1, 2, 1.5)
    scene.add(sun)
    const walls = new Group()
    scene.add(walls)
    const material = new MeshStandardMaterial({ roughness: 0.85 })
    stageRef.current = { renderer, scene, camera, controls, walls, floor: null, material }

    const resize = () => {
      const w = host.clientWidth || 1
      const h = host.clientHeight || 1
      renderer.setSize(w, h)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(host)
    renderer.setAnimationLoop(() => {
      controls.update()
      renderer.render(scene, camera)
    })

    return () => {
      observer.disconnect()
      renderer.setAnimationLoop(null)
      controls.dispose()
      clearGroup(walls)
      const floor = stageRef.current?.floor
      if (floor) {
        floor.geometry.dispose()
        ;(Array.isArray(floor.material) ? floor.material : [floor.material]).forEach((m) => m.dispose())
      }
      material.dispose()
      renderer.dispose()
      // Libera el contexto WebGL ya (los navegadores admiten pocos a la vez y entrar y salir de 3D crearía otro).
      renderer.forceContextLoss()
      renderer.domElement.remove()
      stageRef.current = null
      framed.current = false
    }
  }, [failed])

  // Muros, piso y colores: se rehacen cuando cambian el plano, el espesor, la altura o el tema. La cámara se
  // encuadra la primera vez.
  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    stage.scene.background = new Color(themeColor('--color-canvas', '#0d1527'))
    stage.material.color.set(themeColor('--color-wall-3d', '#e6eaf2'))
    clearGroup(stage.walls)
    for (const box of boxes) stage.walls.add(wallMesh(box, stage.material))

    if (stage.floor) {
      stage.scene.remove(stage.floor)
      stage.floor.geometry.dispose()
      ;(Array.isArray(stage.floor.material) ? stage.floor.material : [stage.floor.material]).forEach((m) => m.dispose())
      stage.floor = null
    }
    if (!boxes.length) return
    const xs = boxes.flatMap((b) => [b.center.x - b.length / 2, b.center.x + b.length / 2])
    const zs = boxes.flatMap((b) => [b.center.y - b.length / 2, b.center.y + b.length / 2])
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2
    const cz = (Math.min(...zs) + Math.max(...zs)) / 2
    const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs), settings.heightMm)
    const cells = Math.max(1, Math.ceil(size / FLOOR_GRID_MM) + 2)
    const floor = new GridHelper(
      cells * FLOOR_GRID_MM,
      cells,
      themeColor('--color-grid-major', '#22314f'),
      themeColor('--color-grid-minor', '#172238'),
    )
    floor.position.set(cx, 0, cz)
    stage.scene.add(floor)
    stage.floor = floor

    if (!framed.current) {
      framed.current = true
      const d = size * CAMERA_DISTANCE_FACTOR
      stage.camera.position.set(cx + d * 0.6, d * 0.8, cz + d)
      stage.controls.target.set(cx, settings.heightMm / 3, cz)
      stage.controls.update()
    }
  }, [boxes, settings.heightMm, theme])

  return (
    <div className="view3d" ref={hostRef} aria-label="Vista 3D del plano" role="img">
      {failed && <p className="view3d-message">No se pudo iniciar la vista 3D: este navegador o dispositivo no permite WebGL.</p>}
      {!failed && !boxes.length && (
        <p className="view3d-message">No hay muros para mostrar. Dibuja el plano en el modo Dibujar.</p>
      )}
    </div>
  )
}
