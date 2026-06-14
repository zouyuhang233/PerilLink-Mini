import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { TERRAIN_CENTER_LAT, TERRAIN_CENTER_LNG } from './config.js'

let scene, camera, renderer, controls
let raycaster, mouse
const memberModels = {}
const deviceModels = {}
const campMarkers = {}
const trailLines = {}
let terrainMesh

// 简易 Perlin 噪声
function noise2D(x, y) {
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453
  return n - Math.floor(n)
}

function fbm(x, y, octaves = 4) {
  let value = 0, amplitude = 1, frequency = 1, max = 0
  for (let i = 0; i < octaves; i++) {
    value += amplitude * noise2D(x * frequency, y * frequency)
    max += amplitude
    amplitude *= 0.5
    frequency *= 2
  }
  return value / max
}

// 经纬度 → 3D 坐标
export function geoToWorld(lat, lng, alt = 0) {
  const x = (lng - TERRAIN_CENTER_LNG) * 111320 * Math.cos(TERRAIN_CENTER_LAT * Math.PI / 180) / 500
  const z = -(lat - TERRAIN_CENTER_LAT) * 110540 / 500
  const y = (alt || 0) / 50
  return new THREE.Vector3(x, y, z)
}

export function initScene(container) {
  scene = new THREE.Scene()
  scene.background = new THREE.Color(0x0a0e27)
  scene.fog = new THREE.FogExp2(0x0a0e27, 0.008)

  camera = new THREE.PerspectiveCamera(55, container.clientWidth / container.clientHeight, 0.1, 1000)
  camera.position.set(15, 18, 25)
  camera.lookAt(0, 0, 0)

  renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setSize(container.clientWidth, container.clientHeight)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  container.appendChild(renderer.domElement)

  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.05
  controls.maxPolarAngle = Math.PI / 2.2
  controls.minDistance = 5
  controls.maxDistance = 80

  raycaster = new THREE.Raycaster()
  mouse = new THREE.Vector2()

  // 灯光
  const ambientLight = new THREE.AmbientLight(0x404060, 0.6)
  scene.add(ambientLight)

  const dirLight = new THREE.DirectionalLight(0xffffff, 1.0)
  dirLight.position.set(20, 30, 10)
  dirLight.castShadow = true
  dirLight.shadow.mapSize.set(2048, 2048)
  scene.add(dirLight)

  const hemiLight = new THREE.HemisphereLight(0x87ceeb, 0x362d1a, 0.4)
  scene.add(hemiLight)

  // 创建地形
  createTerrain()

  // 点击事件
  renderer.domElement.addEventListener('click', onCanvasClick)
  window.addEventListener('resize', onResize)

  animate()
}

function createTerrain() {
  const size = 80
  const segments = 128
  const geometry = new THREE.PlaneGeometry(size, size, segments, segments)
  geometry.rotateX(-Math.PI / 2)

  const positions = geometry.attributes.position
  const colors = new Float32Array(positions.count * 3)

  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i)
    const z = positions.getZ(i)

    let height = fbm(x * 0.05, z * 0.05) * 6
    // 3 个高斯山峰
    height += 8 * Math.exp(-((x - 10) ** 2 + (z - 5) ** 2) / 80)
    height += 12 * Math.exp(-((x + 5) ** 2 + (z + 8) ** 2) / 120)
    height += 6 * Math.exp(-((x - 15) ** 2 + (z - 12) ** 2) / 60)

    positions.setY(i, height)

    // 顶点着色：低处绿色 → 高处白色
    const t = Math.min(height / 15, 1)
    const r = 0.15 + t * 0.85
    const g = 0.55 - t * 0.15
    const b = 0.1 + t * 0.9
    colors[i * 3] = r
    colors[i * 3 + 1] = g
    colors[i * 3 + 2] = b
  }

  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geometry.computeVertexNormals()

  const material = new THREE.MeshLambertMaterial({
    vertexColors: true,
    flatShading: true
  })

  terrainMesh = new THREE.Mesh(geometry, material)
  terrainMesh.receiveShadow = true
  scene.add(terrainMesh)

  // 线框叠加
  const wireGeo = geometry.clone()
  const wireMat = new THREE.MeshBasicMaterial({ wireframe: true, transparent: true, opacity: 0.08, color: 0x00d4ff })
  const wireMesh = new THREE.Mesh(wireGeo, wireMat)
  wireMesh.position.y += 0.05
  scene.add(wireMesh)
}

export function createMemberModel(member) {
  const group = new THREE.Group()

  // 身体（锥体）
  const bodyGeo = new THREE.ConeGeometry(0.3, 0.8, 6)
  const bodyMat = new THREE.MeshLambertMaterial({ color: 0x00d4ff, flatShading: true })
  const body = new THREE.Mesh(bodyGeo, bodyMat)
  body.position.y = 0.4
  body.castShadow = true
  group.add(body)

  // 头部（球体）
  const headGeo = new THREE.SphereGeometry(0.2, 8, 6)
  const headMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true })
  const head = new THREE.Mesh(headGeo, headMat)
  head.position.y = 1.0
  head.castShadow = true
  group.add(head)

  // 状态光环
  const ringGeo = new THREE.RingGeometry(0.4, 0.5, 16)
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x00ff88, transparent: true, opacity: 0.6, side: THREE.DoubleSide })
  const ring = new THREE.Mesh(ringGeo, ringMat)
  ring.rotation.x = -Math.PI / 2
  ring.position.y = 0.05
  group.add(ring)
  group.userData.ring = ring

  // 名称精灵
  const label = makeTextSprite(member.name || '队员', member.status)
  label.position.y = 1.5
  group.add(label)
  group.userData.label = label

  group.userData.memberId = member.id
  group.userData.type = 'member'

  scene.add(group)
  memberModels[member.id] = group
  return group
}

export function createDeviceModel(device) {
  const group = new THREE.Group()

  // 主体（方盒）
  const boxGeo = new THREE.BoxGeometry(0.5, 0.6, 0.3)
  const boxMat = new THREE.MeshLambertMaterial({ color: 0x445566, flatShading: true })
  const box = new THREE.Mesh(boxGeo, boxMat)
  box.position.y = 0.3
  box.castShadow = true
  group.add(box)

  // 天线
  const antGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.4)
  const antMat = new THREE.MeshLambertMaterial({ color: 0xaaaaaa })
  const ant = new THREE.Mesh(antGeo, antMat)
  ant.position.set(0.2, 0.8, 0)
  group.add(ant)

  // 信号灯
  const lightGeo = new THREE.SphereGeometry(0.06, 8, 6)
  const lightMat = new THREE.MeshBasicMaterial({ color: 0x00ff88 })
  const light = new THREE.Mesh(lightGeo, lightMat)
  light.position.set(0.2, 1.0, 0)
  group.add(light)
  group.userData.signalLight = light

  // 名称标签
  const label = makeTextSprite(device.name || '设备', 'normal')
  label.position.y = 1.4
  group.add(label)

  group.userData.deviceId = device.device_id
  group.userData.type = 'device'

  scene.add(group)
  deviceModels[device.device_id] = group
  return group
}

export function createCampMarker(position, name) {
  const group = new THREE.Group()

  // 旗杆
  const poleGeo = new THREE.CylinderGeometry(0.03, 0.03, 1.5)
  const poleMat = new THREE.MeshLambertMaterial({ color: 0xcccccc })
  const pole = new THREE.Mesh(poleGeo, poleMat)
  pole.position.y = 0.75
  group.add(pole)

  // 旗帜
  const flagGeo = new THREE.PlaneGeometry(0.5, 0.3)
  const flagMat = new THREE.MeshBasicMaterial({ color: 0xff6b35, side: THREE.DoubleSide })
  const flag = new THREE.Mesh(flagGeo, flagMat)
  flag.position.set(0.25, 1.3, 0)
  group.add(flag)

  // 发光环
  const glowGeo = new THREE.RingGeometry(0.6, 0.8, 24)
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xff6b35, transparent: true, opacity: 0.3, side: THREE.DoubleSide })
  const glow = new THREE.Mesh(glowGeo, glowMat)
  glow.rotation.x = -Math.PI / 2
  glow.position.y = 0.02
  group.add(glow)

  const worldPos = geoToWorld(position.lat, position.lng, position.alt || 0)
  group.position.copy(worldPos)

  if (name) {
    const label = makeTextSprite(name, 'normal')
    label.position.y = 1.8
    group.add(label)
  }

  scene.add(group)
  return group
}

function makeTextSprite(text, status) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  canvas.width = 256
  canvas.height = 64

  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.font = 'bold 28px Arial'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  const colors = {
    danger: '#ff3333',
    lagging: '#ff9800',
    normal: '#00d4ff',
    offline: '#666666'
  }
  ctx.fillStyle = colors[status] || '#ffffff'
  ctx.fillText(text, 128, 32)

  const texture = new THREE.CanvasTexture(canvas)
  texture.minFilter = THREE.LinearFilter
  const mat = new THREE.SpriteMaterial({ map: texture, transparent: true })
  const sprite = new THREE.Sprite(mat)
  sprite.scale.set(2, 0.5, 1)
  return sprite
}

export function updateMemberPosition(memberId, position) {
  const model = memberModels[memberId]
  if (!model) return
  const worldPos = geoToWorld(position.lat, position.lng, position.alt || 0)
  model.position.lerp(worldPos, 0.3)
}

export function updateMemberStatus(memberId, status) {
  const model = memberModels[memberId]
  if (!model) return

  const ring = model.userData.ring
  if (ring) {
    const colors = { danger: 0xff3333, lagging: 0xff9800, normal: 0x00ff88, offline: 0x666666 }
    ring.material.color.setHex(colors[status] || 0x00ff88)
    ring.material.opacity = status === 'danger' ? 0.9 : 0.6
  }
}

export function updateDeviceStatus(deviceId, battery) {
  const model = deviceModels[deviceId]
  if (!model) return

  const light = model.userData.signalLight
  if (light) {
    light.material.color.setHex(battery > 20 ? 0x00ff88 : 0xff3333)
  }
}

export function removeModel(id) {
  const model = memberModels[id] || deviceModels[id]
  if (model) {
    scene.remove(model)
    delete memberModels[id]
    delete deviceModels[id]
  }
}

export function drawTrail(memberId, points, color = 0x00d4ff) {
  if (trailLines[memberId]) {
    scene.remove(trailLines[memberId])
  }

  const worldPoints = points.map(p => geoToWorld(p.lat, p.lng, p.alt || 0))
  if (worldPoints.length < 2) return

  const curve = new THREE.CatmullRomCurve3(worldPoints)
  const curvePoints = curve.getPoints(100)
  const geometry = new THREE.BufferGeometry().setFromPoints(curvePoints)
  const material = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.7 })
  const line = new THREE.Line(geometry, material)
  scene.add(line)
  trailLines[memberId] = line
  return line
}

export function clearTrails() {
  for (const key in trailLines) {
    scene.remove(trailLines[key])
    delete trailLines[key]
  }
}

function onCanvasClick(event) {
  const rect = renderer.domElement.getBoundingClientRect()
  mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
  mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1

  raycaster.setFromCamera(mouse, camera)

  const allModels = [...Object.values(memberModels), ...Object.values(deviceModels)]
  const meshes = []
  allModels.forEach(m => m.traverse(child => {
    if (child.isMesh) meshes.push(child)
  }))

  const intersects = raycaster.intersectObjects(meshes)
  if (intersects.length > 0) {
    let obj = intersects[0].object
    while (obj.parent && !obj.userData.type) obj = obj.parent
    if (obj.userData.type) {
      const event = new CustomEvent('model-click', { detail: obj.userData })
      window.dispatchEvent(event)
    }
  }
}

export function setView(preset) {
  switch (preset) {
    case 'overview':
      camera.position.set(15, 18, 25)
      controls.target.set(0, 0, 0)
      break
    case 'top':
      camera.position.set(0, 35, 0.1)
      controls.target.set(0, 0, 0)
      break
    case 'camp':
      camera.position.set(2, 5, 8)
      controls.target.set(0, 1, 0)
      break
  }
}

export function focusMember(memberId) {
  const model = memberModels[memberId]
  if (!model) return
  const pos = model.position
  camera.position.set(pos.x + 5, pos.y + 8, pos.z + 5)
  controls.target.copy(pos)
}

export function zoomIn() {
  const dir = new THREE.Vector3()
  camera.getWorldDirection(dir)
  camera.position.addScaledVector(dir, 3)
}

export function zoomOut() {
  const dir = new THREE.Vector3()
  camera.getWorldDirection(dir)
  camera.position.addScaledVector(dir, -3)
}

function onResize() {
  const container = renderer.domElement.parentElement
  if (!container) return
  camera.aspect = container.clientWidth / container.clientHeight
  camera.updateProjectionMatrix()
  renderer.setSize(container.clientWidth, container.clientHeight)
}

function animate() {
  requestAnimationFrame(animate)
  controls.update()

  // 光环脉冲动画
  const t = Date.now() * 0.003
  for (const key in memberModels) {
    const ring = memberModels[key].userData.ring
    if (ring) {
      ring.material.opacity = 0.4 + Math.sin(t + key) * 0.3
    }
  }

  renderer.render(scene, camera)
}

export function getScene() { return scene }
export function getCamera() { return camera }
export function getRenderer() { return renderer }
