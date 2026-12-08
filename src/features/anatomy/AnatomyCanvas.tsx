import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { useEffect, useRef, useState } from 'react'

type AnatomyCanvasProps = {
  visibleSystems: string[]
  selectedId: string | null
  isolate: boolean
  resetToken: number
  onSelect: (id: string) => void
}

type LoadedSystem = {
  group: THREE.Group
  meshes: THREE.Mesh[]
}

type ViewerApi = {
  ensureSystem: (system: string) => Promise<LoadedSystem | null>
  setVisibleSystems: (systems: string[]) => void
  fitCamera: () => void
  applySelection: (id: string | null, isolate: boolean) => void
}

export function AnatomyCanvas({
  visibleSystems,
  selectedId,
  isolate,
  resetToken,
  onSelect,
}: AnatomyCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const viewerApi = useRef<ViewerApi | null>(null)
  const onSelectRef = useRef(onSelect)
  const [status, setStatus] = useState('Preparing the anatomy viewer…')
  const [retryToken, setRetryToken] = useState(0)

  useEffect(() => {
    onSelectRef.current = onSelect
  }, [onSelect])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    let disposed = false
    let centered = false
    let selectedMesh: THREE.Mesh | null = null
    const loaded = new Map<string, LoadedSystem>()
    const pending = new Map<string, Promise<LoadedSystem | null>>()
    const allMeshes: THREE.Mesh[] = []

    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#f4f1eb')

    const camera = new THREE.PerspectiveCamera(
      35,
      Math.max(host.clientWidth, 1) / Math.max(host.clientHeight, 1),
      0.01,
      100,
    )
    camera.position.set(0, 0.15, 4.2)

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'low-power',
      })
    } catch {
      void Promise.resolve().then(() => {
        setStatus(
          'This device or browser does not support WebGL. You can still search the anatomy structure catalogue.',
        )
      })
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
    renderer.setSize(host.clientWidth || 640, host.clientHeight || 520)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.15
    renderer.domElement.setAttribute(
      'aria-label',
      'Interactive 3D anatomy model. Use arrow keys to rotate and plus or minus to zoom. Use structure search to select parts.',
    )
    renderer.domElement.setAttribute('tabindex', '0')
    renderer.domElement.setAttribute('role', 'img')
    // Preserve vertical page scrolling on touch devices; the model remains draggable horizontally.
    renderer.domElement.style.touchAction = 'pan-y'
    host.appendChild(renderer.domElement)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.enablePan = true
    // Let tablet wheel/trackpad gestures scroll the document instead of being consumed as viewer zoom.
    controls.enableZoom = false
    controls.minDistance = 0.6
    controls.maxDistance = 12
    controls.target.set(0, 0, 0)

    scene.add(new THREE.HemisphereLight(0xffffff, 0x77736c, 2.1))
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.5)
    keyLight.position.set(3, 5, 4)
    scene.add(keyLight)
    const fillLight = new THREE.DirectionalLight(0xffffff, 1.1)
    fillLight.position.set(-4, 1, -3)
    scene.add(fillLight)

    const modelGroup = new THREE.Group()
    scene.add(modelGroup)

    const draco = new DRACOLoader()
    draco.setDecoderPath('/anatomy/draco/')
    const loader = new GLTFLoader()
    loader.setDRACOLoader(draco)

    const restoreSelection = () => {
      if (!selectedMesh) return
      const materials = Array.isArray(selectedMesh.material)
        ? selectedMesh.material
        : [selectedMesh.material]
      for (const material of materials) {
        if (material instanceof THREE.MeshStandardMaterial) {
          const original = material.userData.originalEmissive as THREE.Color | undefined
          if (original) material.emissive.copy(original)
          material.emissiveIntensity = 0
        }
      }
      selectedMesh = null
    }

    const applySelection = (id: string | null, shouldIsolate: boolean) => {
      restoreSelection()
      for (const mesh of allMeshes) {
        mesh.visible = !shouldIsolate || !id || mesh.userData.structureId === id
      }
      if (!id) return
      selectedMesh = allMeshes.find((mesh) => mesh.userData.structureId === id) ?? null
      if (!selectedMesh) return
      const materials = Array.isArray(selectedMesh.material)
        ? selectedMesh.material
        : [selectedMesh.material]
      for (const material of materials) {
        if (material instanceof THREE.MeshStandardMaterial) {
          material.userData.originalEmissive = material.emissive.clone()
          material.emissive.setHex(0x167c73)
          material.emissiveIntensity = 0.65
        }
      }
    }

    const fitCamera = () => {
      const bounds = new THREE.Box3().setFromObject(modelGroup)
      if (bounds.isEmpty()) return
      const center = bounds.getCenter(new THREE.Vector3())
      const size = bounds.getSize(new THREE.Vector3())
      modelGroup.position.sub(center)
      centered = true
      const height = Math.max(size.y, size.x, size.z, 1)
      controls.target.set(0, 0, 0)
      camera.position.set(0, height * 0.06, height * 2.45)
      controls.minDistance = height * 0.15
      controls.maxDistance = height * 8
      camera.near = Math.max(height / 1000, 0.001)
      camera.far = height * 30
      camera.updateProjectionMatrix()
      controls.update()
    }

    const ensureSystem = (system: string): Promise<LoadedSystem | null> => {
      const existing = loaded.get(system)
      if (existing) return Promise.resolve(existing)
      const inFlight = pending.get(system)
      if (inFlight) return inFlight

      const request = loader
        .loadAsync(`/anatomy/models/${system}.glb`)
        .then((gltf) => {
          if (disposed) return null
          const group = gltf.scene
          const meshes: THREE.Mesh[] = []
          group.traverse((object) => {
            const mesh = object as THREE.Mesh
            if (!mesh.isMesh) return
            let node: THREE.Object3D | null = object
            let structureName = mesh.name
            while (node && node !== group) {
              if (/\.(l|r)$/i.test(node.name)) {
                structureName = node.name
                break
              }
              node = node.parent
            }
            mesh.userData.structureId = `${system}:${structureName}`
            mesh.userData.system = system
            mesh.castShadow = true
            mesh.receiveShadow = true
            mesh.material = Array.isArray(mesh.material)
              ? mesh.material.map((material) => material.clone())
              : mesh.material.clone()
            meshes.push(mesh)
            allMeshes.push(mesh)
          })
          modelGroup.add(group)
          const record = { group, meshes }
          loaded.set(system, record)
          if (!centered) fitCamera()
          return record
        })
        .finally(() => pending.delete(system))

      pending.set(system, request)
      return request
    }

    const setVisibleSystems = (systems: string[]) => {
      for (const [system, record] of loaded) {
        record.group.visible = systems.includes(system)
      }
    }

    const raycaster = new THREE.Raycaster()
    const pointer = new THREE.Vector2()
    let pointerStart: { x: number; y: number } | null = null
    const handlePointerDown = (event: PointerEvent) => {
      pointerStart = { x: event.clientX, y: event.clientY }
    }
    const handleClick = (event: MouseEvent) => {
      if (pointerStart) {
        const distance = Math.hypot(
          event.clientX - pointerStart.x,
          event.clientY - pointerStart.y,
        )
        pointerStart = null
        if (distance > 7) return
      }
      const rect = renderer.domElement.getBoundingClientRect()
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(pointer, camera)
      const visibleMeshes = allMeshes.filter(
        (mesh) => mesh.visible && mesh.parent?.visible !== false,
      )
      const hit = raycaster.intersectObjects(visibleMeshes, false)[0]?.object as
        THREE.Mesh | undefined
      if (hit?.userData.structureId) {
        onSelectRef.current(String(hit.userData.structureId))
      }
    }
    renderer.domElement.addEventListener('pointerdown', handlePointerDown)
    const handleKeyDown = (event: KeyboardEvent) => {
      const step = Math.PI / 18
      if (event.key === 'ArrowLeft') controls.rotateLeft(step)
      else if (event.key === 'ArrowRight') controls.rotateLeft(-step)
      else if (event.key === 'ArrowUp') controls.rotateUp(step)
      else if (event.key === 'ArrowDown') controls.rotateUp(-step)
      else if (event.key === '+' || event.key === '=') controls.dollyOut(1.2)
      else if (event.key === '-' || event.key === '_') controls.dollyIn(1.2)
      else return
      event.preventDefault()
      controls.update()
    }
    renderer.domElement.addEventListener('keydown', handleKeyDown)
    renderer.domElement.addEventListener('click', handleClick)

    const resizeObserver = new ResizeObserver(() => {
      if (disposed) return
      const width = Math.max(host.clientWidth, 1)
      const height = Math.max(host.clientHeight, 1)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      renderer.setSize(width, height)
    })
    resizeObserver.observe(host)

    const renderFrame = () => {
      controls.update()
      renderer.render(scene, camera)
    }
    const syncRenderLoop = () => {
      renderer.setAnimationLoop(
        document.visibilityState === 'visible' ? renderFrame : null,
      )
    }
    document.addEventListener('visibilitychange', syncRenderLoop)
    syncRenderLoop()

    viewerApi.current = {
      ensureSystem,
      setVisibleSystems,
      fitCamera,
      applySelection,
    }

    return () => {
      disposed = true
      document.removeEventListener('visibilitychange', syncRenderLoop)
      renderer.setAnimationLoop(null)
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown)
      renderer.domElement.removeEventListener('keydown', handleKeyDown)
      renderer.domElement.removeEventListener('click', handleClick)
      resizeObserver.disconnect()
      controls.dispose()
      draco.dispose()
      for (const { meshes } of loaded.values()) {
        for (const mesh of meshes) {
          mesh.geometry.dispose()
          const materials = Array.isArray(mesh.material)
            ? mesh.material
            : [mesh.material]
          materials.forEach((material) => material.dispose())
        }
      }
      renderer.dispose()
      renderer.domElement.remove()
      viewerApi.current = null
    }
  }, [])

  useEffect(() => {
    const api = viewerApi.current
    if (!api) return
    let active = true
    setStatus('Loading 3D anatomy layers…')
    api.setVisibleSystems(visibleSystems)
    void Promise.all(visibleSystems.map((system) => api.ensureSystem(system)))
      .then(() => {
        if (!active) return
        api.setVisibleSystems(visibleSystems)
        api.applySelection(selectedId, isolate)
        setStatus(
          'Ready. Drag or use arrow keys to rotate; use plus/minus to zoom. Scroll the page normally; search to select a structure.',
        )
      })
      .catch(() => {
        if (active) {
          setStatus(
            'A 3D layer could not be loaded. Check your connection or WebGL support, then retry.',
          )
        }
      })
    return () => {
      active = false
    }
  }, [visibleSystems, selectedId, isolate, retryToken])

  useEffect(() => {
    viewerApi.current?.applySelection(selectedId, isolate)
  }, [selectedId, isolate])

  useEffect(() => {
    viewerApi.current?.fitCamera()
  }, [resetToken])

  return (
    <div className="relative h-[min(48svh,420px)] min-h-[260px] overflow-hidden rounded-2xl border border-border bg-[#f4f1eb] md:h-[440px] xl:h-[560px]">
      <div className="pointer-events-none absolute left-3 top-3 z-10 rounded-full border border-white/70 bg-white/85 px-3 py-1.5 text-xs text-ink-muted shadow-sm backdrop-blur">
        Interactive 3D · WebGL
      </div>
      <div ref={hostRef} className="h-full w-full" />
      {status.startsWith('A 3D layer') ? (
        <button
          type="button"
          onClick={() => setRetryToken((value) => value + 1)}
          className="absolute bottom-14 right-3 z-20 min-h-11 rounded-xl border border-border bg-white px-4 text-sm font-semibold text-clinical-navy shadow-sm"
        >
          Retry loading
        </button>
      ) : null}
      <div className="pointer-events-none absolute bottom-3 left-3 right-3 rounded-xl bg-white/85 px-3 py-2 text-center text-xs text-ink-muted shadow-sm backdrop-blur">
        {status}
      </div>
    </div>
  )
}
