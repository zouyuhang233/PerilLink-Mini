/* ============================================
   穹脊守望者 · 指挥中心可视化大屏
   Three.js初始化 - 场景 / 地形 / 模型 / 交互
   ============================================ */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { geoToWorld } from './data-handler.js';

// --- Module State ---
let scene, camera, renderer, controls;
let terrain, wireframeOverlay;
let memberModels = new Map();    // memberId → THREE.Group
let deviceModels = new Map();   // deviceId → THREE.Group
let campsiteMarkers = [];
let terrainCenter;
let raycaster, mouse;
let clickCallback = null;
let hoveredObject = null;
let animationMixers = [];

// --- Constants ---
const TERRAIN_SIZE = 600;
const TERRAIN_SEGMENTS = 200;
const TERRAIN_WIRE_SEGMENTS = 40;

// --- Simple Value Noise (multi-octave) ---
function hash2D(x, z) {
  let h = x * 374761393 + z * 668265263;
  h = (h ^ (h >> 13)) * 1274126177;
  return (h ^ (h >> 16)) / 2147483648;
}

function smoothNoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  // Smoothstep
  const sx = fx * fx * (3 - 2 * fx);
  const sz = fz * fz * (3 - 2 * fz);
  const n00 = hash2D(ix, iz);
  const n10 = hash2D(ix + 1, iz);
  const n01 = hash2D(ix, iz + 1);
  const n11 = hash2D(ix + 1, iz + 1);
  return n00 * (1 - sx) * (1 - sz) + n10 * sx * (1 - sz) + n01 * (1 - sx) * sz + n11 * sx * sz;
}

function terrainHeight(x, z) {
  let h = 0;
  let amp = 1;
  let freq = 0.004;
  let total = 0;
  for (let i = 0; i < 5; i++) {
    h += smoothNoise(x * freq, z * freq) * amp;
    total += amp;
    amp *= 0.5;
    freq *= 2.3;
  }
  h /= total;
  // Create mountain peaks
  const cx = x - 30, cz = z + 20;
  const dist1 = Math.sqrt(cx * cx + cz * cz);
  const peak1 = Math.exp(-dist1 * dist1 / 18000) * 60;

  const dx = x + 50, dz = z - 60;
  const dist2 = Math.sqrt(dx * dx + dz * dz);
  const peak2 = Math.exp(-dist2 * dist2 / 25000) * 45;

  const ex = x - 100, ez = z + 80;
  const dist3 = Math.sqrt(ex * ex + ez * ez);
  const peak3 = Math.exp(-dist3 * dist3 / 15000) * 35;

  return h * 25 + peak1 + peak2 + peak3;
}

function getTerrainColor(height, maxHeight) {
  const t = height / maxHeight;
  if (t < 0.15) return new THREE.Color().setHSL(0.28, 0.5, 0.2);  // dark green (low)
  if (t < 0.35) return new THREE.Color().setHSL(0.22, 0.4, 0.35); // green
  if (t < 0.55) return new THREE.Color().setHSL(0.12, 0.25, 0.45); // brown
  if (t < 0.75) return new THREE.Color().setHSL(0.1, 0.1, 0.55);  // gray
  if (t < 0.9) return new THREE.Color().setHSL(0.08, 0.05, 0.7);  // light gray
  return new THREE.Color().setHSL(0, 0, 0.9);                       // near white (peak)
}

// --- 3D Scene Initialization ---
export function initScene(container) {
  // Renderer
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  container.appendChild(renderer.domElement);

  // Scene
  scene = new THREE.Scene();
  scene.background = new THREE.Color('#0D0D20');
  scene.fog = new THREE.Fog('#0D0D20', 200, 900);

  // Camera
  const aspect = container.clientWidth / container.clientHeight;
  camera = new THREE.PerspectiveCamera(50, aspect, 5, 2000);
  camera.position.set(120, 180, 220);
  camera.lookAt(0, 0, 0);
  terrainCenter = new THREE.Vector3(0, 0, 0);

  // Controls
  controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 20;
  controls.maxDistance = 600;
  controls.maxPolarAngle = Math.PI / 2 + 0.4; // slightly below horizon
  controls.minPolarAngle = 0.1;
  controls.update();

  // Lighting
  const ambient = new THREE.AmbientLight('#3a4a6e', 1.4);
  scene.add(ambient);

  const sun = new THREE.DirectionalLight('#ffe8d0', 3.5);
  sun.position.set(200, 300, -100);
  sun.castShadow = true;
  sun.shadow.mapSize.width = 2048;
  sun.shadow.mapSize.height = 2048;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 1000;
  sun.shadow.camera.left = -200;
  sun.shadow.camera.right = 200;
  sun.shadow.camera.top = 200;
  sun.shadow.camera.bottom = -200;
  sun.shadow.bias = -0.0001;
  scene.add(sun);

  const fill = new THREE.DirectionalLight('#8899cc', 0.8);
  fill.position.set(-100, 50, 150);
  scene.add(fill);

  // --- Build Terrain ---
  buildTerrain();

  // --- Grid ---
  const grid = new THREE.GridHelper(TERRAIN_SIZE, 30, '#1a2a4a', '#0f1a30');
  grid.position.y = -0.5;
  scene.add(grid);

  // --- Campsite Markers ---
  buildCampsiteMarkers();

  // --- Raycaster for interaction ---
  raycaster = new THREE.Raycaster();
  raycaster.params.Points.threshold = 2;
  raycaster.params.Line.threshold = 1;
  mouse = new THREE.Vector2();

  // --- Event Listeners ---
  renderer.domElement.addEventListener('click', onSceneClick);
  renderer.domElement.addEventListener('mousemove', onSceneHover);
  renderer.domElement.addEventListener('pointerdown', () => {
    renderer.domElement.style.cursor = 'grabbing';
  });
  renderer.domElement.addEventListener('pointerup', () => {
    renderer.domElement.style.cursor = '';
  });

  window.addEventListener('resize', () => onResize(container));

  // Remove loading overlay after short delay
  setTimeout(() => {
    const loader = container.querySelector('.scene-loading');
    if (loader) loader.classList.add('hidden');
  }, 800);

  // Start render loop
  animate();
}

function buildTerrain() {
  const geo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, TERRAIN_SEGMENTS, TERRAIN_SEGMENTS);
  geo.rotateX(-Math.PI / 2);

  const positions = geo.attributes.position;
  const colors = new Float32Array(positions.count * 3);
  const heights = [];

  let minH = Infinity, maxH = -Infinity;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const z = positions.getZ(i);
    const h = terrainHeight(x, z);
    positions.setY(i, h);
    heights.push(h);
    minH = Math.min(minH, h);
    maxH = Math.max(maxH, h);
  }

  // Vertex colors
  for (let i = 0; i < positions.count; i++) {
    const c = getTerrainColor(heights[i], maxH);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
    metalness: 0.05,
    flatShading: false,
  });

  terrain = new THREE.Mesh(geo, mat);
  terrain.receiveShadow = true;
  terrain.name = 'terrain';
  scene.add(terrain);

  // Wireframe contour overlay
  const wireGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, TERRAIN_WIRE_SEGMENTS, TERRAIN_WIRE_SEGMENTS);
  wireGeo.rotateX(-Math.PI / 2);
  const wPositions = wireGeo.attributes.position;
  for (let i = 0; i < wPositions.count; i++) {
    wPositions.setY(i, terrainHeight(wPositions.getX(i), wPositions.getZ(i)) + 0.5);
  }

  const wireMat = new THREE.MeshBasicMaterial({
    color: '#1a3050',
    wireframe: true,
    transparent: true,
    opacity: 0.25,
    depthTest: true,
  });

  wireframeOverlay = new THREE.Mesh(wireGeo, wireMat);
  wireframeOverlay.renderOrder = 1;
  wireframeOverlay.material.depthTest = true;
  wireframeOverlay.material.depthWrite = false;
  wireframeOverlay.name = 'wireframe';
  scene.add(wireframeOverlay);
}

function buildCampsiteMarkers() {
  const camps = [
    { x: 30, z: -20, name: '前进营地', color: '#2A9D8F' },
    { x: -60, z: 40, name: '大本营', color: '#FF9F1C' },
  ];

  camps.forEach(camp => {
    const h = terrainHeight(camp.x, camp.z);
    const group = new THREE.Group();
    group.position.set(camp.x, h, camp.z);
    group.name = `camp-${camp.name}`;

    // Flag pole
    const poleGeo = new THREE.CylinderGeometry(0.6, 0.8, 14, 6);
    const poleMat = new THREE.MeshStandardMaterial({ color: '#ccc', roughness: 0.5 });
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.y = 7;
    pole.castShadow = true;
    group.add(pole);

    // Flag
    const flagGeo = new THREE.PlaneGeometry(6, 4);
    const flagMat = new THREE.MeshStandardMaterial({
      color: camp.color,
      side: THREE.DoubleSide,
      roughness: 0.6,
      emissive: camp.color,
      emissiveIntensity: 0.3,
    });
    const flag = new THREE.Mesh(flagGeo, flagMat);
    flag.position.set(3.5, 13, 0);
    flag.rotation.y = 0.3;
    group.add(flag);

    // Base ring
    const ringGeo = new THREE.TorusGeometry(3, 0.4, 8, 16);
    const ringMat = new THREE.MeshStandardMaterial({
      color: camp.color,
      roughness: 0.3,
      emissive: camp.color,
      emissiveIntensity: 0.6,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.3;
    group.add(ring);

    scene.add(group);
    campsiteMarkers.push(group);
  });
}

// --- Create Member Model (low poly, ≤100 faces) ---
export function createMemberModel(memberData) {
  const group = new THREE.Group();
  group.name = `member-${memberData.id}`;
  group.userData = {
    memberId: memberData.id,
    type: 'member',
    name: memberData.name,
    status: memberData.status,
  };

  const statusColor = getStatusColor(memberData.status);

  // Body (cone, 8 segments)
  const bodyGeo = new THREE.ConeGeometry(1.2, 5, 8);
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#445577', roughness: 0.6 });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.y = 3.5;
  body.castShadow = true;
  group.add(body);

  // Head (sphere, low poly)
  const headGeo = new THREE.SphereGeometry(1.1, 7, 6);
  const headMat = new THREE.MeshStandardMaterial({ color: '#eeddcc', roughness: 0.5 });
  const head = new THREE.Mesh(headGeo, headMat);
  head.position.y = 7;
  head.castShadow = true;
  group.add(head);

  // Status ring at base
  const ringGeo = new THREE.TorusGeometry(1.4, 0.25, 6, 12);
  const ringMat = new THREE.MeshStandardMaterial({
    color: statusColor,
    roughness: 0.3,
    emissive: statusColor,
    emissiveIntensity: 0.5,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.15;
  ring.name = 'statusRing';
  group.add(ring);

  // Direction indicator (small triangle)
  const dirShape = new THREE.Shape();
  dirShape.moveTo(0, 0);
  dirShape.lineTo(0.6, 1.8);
  dirShape.lineTo(-0.6, 1.8);
  dirShape.closePath();
  const dirGeo = new THREE.ShapeGeometry(dirShape);
  const dirMat = new THREE.MeshStandardMaterial({
    color: statusColor,
    roughness: 0.4,
    emissive: statusColor,
    emissiveIntensity: 0.3,
    side: THREE.DoubleSide,
  });
  const dirIndicator = new THREE.Mesh(dirGeo, dirMat);
  dirIndicator.position.y = 0.2;
  dirIndicator.rotation.x = -Math.PI / 2;
  dirIndicator.name = 'direction';
  group.add(dirIndicator);

  // Name label sprite
  const labelSprite = createLabelSprite(memberData.name, statusColor);
  labelSprite.position.y = 9.5;
  labelSprite.name = 'label';
  group.add(labelSprite);

  // Set world position
  const pos = geoToWorld(memberData.position.lat, memberData.position.lng, memberData.position.alt);
  const h = terrainHeight(pos.x, pos.z);
  group.position.set(pos.x, h, pos.z);
  group.userData.geoPos = memberData.position;

  scene.add(group);
  memberModels.set(memberData.id, group);
  return group;
}

// --- Create Device Model (low poly, ≤80 faces) ---
export function createDeviceModel(deviceData) {
  const group = new THREE.Group();
  group.name = `device-${deviceData.id}`;
  group.userData = {
    deviceId: deviceData.id,
    memberId: deviceData.memberId,
    type: 'device',
    name: deviceData.name,
    status: deviceData.status,
  };

  const statusColor = deviceData.status === 'connected'
    ? (deviceData.batteryLevel === 'low' ? '#F4A261' : '#2A9D8F')
    : '#6C757D';

  // Main backpack body
  const bagGeo = new THREE.BoxGeometry(2.8, 3.6, 1.8, 2, 2, 2);
  const bagMat = new THREE.MeshStandardMaterial({
    color: '#2a3550',
    roughness: 0.5,
    metalness: 0.3,
  });
  const bag = new THREE.Mesh(bagGeo, bagMat);
  bag.position.y = 2.5;
  bag.castShadow = true;
  group.add(bag);

  // Antenna
  const antGeo = new THREE.CylinderGeometry(0.12, 0.18, 2.5, 6);
  const antMat = new THREE.MeshStandardMaterial({ color: '#8899aa', roughness: 0.3, metalness: 0.6 });
  const ant = new THREE.Mesh(antGeo, antMat);
  ant.position.set(0.6, 4.6, 0);
  group.add(ant);

  // Signal light
  const lightGeo = new THREE.SphereGeometry(0.3, 6, 4);
  const lightMat = new THREE.MeshStandardMaterial({
    color: statusColor,
    roughness: 0.2,
    emissive: statusColor,
    emissiveIntensity: 0.8,
  });
  const light = new THREE.Mesh(lightGeo, lightMat);
  light.position.set(0.6, 6, 0);
  light.name = 'signalLight';
  group.add(light);

  // Label
  const labelSprite = createLabelSprite(deviceData.name, statusColor);
  labelSprite.position.y = 7.5;
  labelSprite.name = 'label';
  group.add(labelSprite);

  // Position near bound member
  const memberModel = memberModels.get(deviceData.memberId);
  if (memberModel) {
    group.position.copy(memberModel.position).add(new THREE.Vector3(3, 0, 3));
  } else {
    group.position.set(randTerrainPos(), 0, randTerrainPos());
  }

  group.userData.baseColor = statusColor;
  scene.add(group);
  deviceModels.set(deviceData.id, group);
  return group;
}

function randTerrainPos() {
  return (Math.random() - 0.5) * TERRAIN_SIZE * 0.6;
}

// --- Label Sprite Helper ---
function createLabelSprite(text, color) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.font = 'Bold 28px "Microsoft YaHei", Inter, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 32);

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;

  const spriteMat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(spriteMat);
  sprite.scale.set(16, 4, 1);
  return sprite;
}

// --- Update member position in 3D ---
export function updateMemberPosition(memberId, newPosition) {
  const model = memberModels.get(memberId);
  if (!model) return;

  const pos = geoToWorld(newPosition.lat, newPosition.lng, newPosition.alt);
  const h = terrainHeight(pos.x, pos.z);
  const target = new THREE.Vector3(pos.x, h, pos.z);

  // Smooth movement
  const startPos = model.position.clone();
  const startTime = performance.now();
  const duration = 500; // ms

  function smoothMove(now) {
    const elapsed = now - startTime;
    const t = Math.min(1, elapsed / duration);
    const eased = t * (2 - t); // easeOutQuad
    model.position.lerpVectors(startPos, target, eased);

    if (t < 1) {
      requestAnimationFrame(smoothMove);
    }
  }
  requestAnimationFrame(smoothMove);

  model.userData.geoPos = newPosition;

  // Update linked device
  for (const [devId, devModel] of deviceModels) {
    if (devModel.userData.memberId === memberId) {
      devModel.position.copy(target).add(new THREE.Vector3(3, 0, 3));
    }
  }
}

// --- Update member status in 3D ---
export function updateMemberStatus(memberId, newStatus) {
  const model = memberModels.get(memberId);
  if (!model) return;

  const statusColor = getStatusColor(newStatus);
  model.userData.status = newStatus;

  const ring = model.getObjectByName('statusRing');
  if (ring) {
    ring.material.color.set(statusColor);
    ring.material.emissive.set(statusColor);
  }

  const dir = model.getObjectByName('direction');
  if (dir) {
    dir.material.color.set(statusColor);
    dir.material.emissive.set(statusColor);
  }
}

// --- Update device status in 3D ---
export function updateDeviceStatus(deviceId, deviceData) {
  const model = deviceModels.get(deviceId);
  if (!model) return;

  const statusColor = deviceData.status === 'connected'
    ? (deviceData.batteryLevel === 'low' ? '#F4A261' : '#2A9D8F')
    : '#6C757D';

  const light = model.getObjectByName('signalLight');
  if (light) {
    light.material.color.set(statusColor);
    light.material.emissive.set(statusColor);
  }
}

// --- Get all clickable objects ---
function getClickableObjects() {
  const objects = [];
  for (const [, model] of memberModels) {
    model.traverse(child => {
      if (child.isMesh && child.name !== 'label' && child.name !== 'statusRing' && child.name !== 'direction') {
        objects.push(child);
      }
    });
  }
  for (const [, model] of deviceModels) {
    model.traverse(child => {
      if (child.isMesh && child.name !== 'label' && child.name !== 'signalLight') {
        objects.push(child);
      }
    });
  }
  return objects;
}

// --- Find parent model group ---
function findModelGroup(obj) {
  let current = obj;
  while (current) {
    if (current.userData && (current.userData.type === 'member' || current.userData.type === 'device')) {
      return current;
    }
    current = current.parent;
  }
  return null;
}

// --- Click Handler ---
function onSceneClick(event) {
  const container = renderer.domElement;
  const rect = container.getBoundingClientRect();
  mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(mouse, camera);
  const targets = getClickableObjects();
  const intersects = raycaster.intersectObjects(targets, false);

  if (intersects.length > 0) {
    const model = findModelGroup(intersects[0].object);
    if (model && clickCallback) {
      clickCallback(model.userData);
    }
  } else {
    // Clicked empty space
    if (clickCallback) clickCallback(null);
  }
}

let hoverHighlight = null;

function onSceneHover(event) {
  const container = renderer.domElement;
  const rect = container.getBoundingClientRect();
  mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(mouse, camera);
  const targets = getClickableObjects();
  const intersects = raycaster.intersectObjects(targets, false);

  // Reset previous hover
  if (hoverHighlight) {
    hoverHighlight.traverse(child => {
      if (child.isMesh && child.material.emissiveIntensity !== undefined) {
        child.material.emissiveIntensity = (child.userData?.origEmissiveIntensity) || 0;
      }
    });
    hoverHighlight = null;
  }

  if (intersects.length > 0) {
    const model = findModelGroup(intersects[0].object);
    if (model && (model.userData.type === 'member' || model.userData.type === 'device')) {
      hoverHighlight = model;
      model.traverse(child => {
        if (child.isMesh && child.material.emissiveIntensity !== undefined) {
          child.userData = child.userData || {};
          child.userData.origEmissiveIntensity = child.material.emissiveIntensity;
          child.material.emissiveIntensity = 0.6;
        }
      });
      container.style.cursor = 'pointer';
    }
  } else {
    container.style.cursor = '';
  }
}

// --- Click callback registration ---
export function onModelClick(callback) {
  clickCallback = callback;
}

// --- View Presets ---
export function setView(viewName, focusTargetId = null) {
  const target = new THREE.Vector3();
  let pos = new THREE.Vector3();
  const duration = 1000;
  const startTarget = controls.target.clone();
  const startPos = camera.position.clone();
  const startTime = performance.now();

  switch (viewName) {
    case 'overview':
      pos.set(80, 280, 180);
      target.set(0, 0, 0);
      break;
    case 'focus': {
      if (focusTargetId) {
        const model = memberModels.get(focusTargetId);
        if (model) {
          target.copy(model.position);
          pos.copy(model.position).add(new THREE.Vector3(30, 25, 30));
        }
      }
      if (pos.length() === 0) {
        pos.set(80, 280, 180);
      }
      break;
    }
    case 'camp': {
      if (campsiteMarkers.length > 0) {
        target.copy(campsiteMarkers[0].position);
        pos.copy(campsiteMarkers[0].position).add(new THREE.Vector3(40, 40, 40));
      } else {
        pos.set(60, 120, 80);
        target.set(30, 0, -20);
      }
      break;
    }
  }

  function animStep(now) {
    const elapsed = now - startTime;
    const t = Math.min(1, elapsed / duration);
    const eased = 1 - Math.pow(1 - t, 3); // easeOutCubic
    camera.position.lerpVectors(startPos, pos, eased);
    controls.target.lerpVectors(startTarget, target, eased);
    controls.update();
    if (t < 1) {
      requestAnimationFrame(animStep);
    }
  }
  requestAnimationFrame(animStep);
}

// --- Zoom ---
export function zoomIn() {
  const dir = camera.position.clone().sub(controls.target).normalize();
  const dist = camera.position.distanceTo(controls.target);
  const newDist = Math.max(20, dist * 0.7);
  camera.position.copy(controls.target).addScaledVector(dir, newDist);
}

export function zoomOut() {
  const dir = camera.position.clone().sub(controls.target).normalize();
  const dist = camera.position.distanceTo(controls.target);
  const newDist = Math.min(600, dist * 1.4);
  camera.position.copy(controls.target).addScaledVector(dir, newDist);
}

export function getZoomLevel() {
  const dist = camera.position.distanceTo(controls.target);
  if (dist < 60) return '1×';
  if (dist < 120) return '0.5×';
  if (dist < 240) return '0.25×';
  return '0.1×';
}

// --- Screen position helper (for CSS overlays) ---
export function worldToScreen(worldPos) {
  const vec = worldPos.clone().project(camera);
  const container = renderer.domElement;
  const rect = container.getBoundingClientRect();
  return {
    x: (vec.x * 0.5 + 0.5) * rect.width + rect.left,
    y: (-vec.y * 0.5 + 0.5) * rect.height + rect.top,
    visible: vec.z < 1,
  };
}

// --- Resize ---
function onResize(container) {
  const w = container.clientWidth;
  const h = container.clientHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}

// --- Render Loop ---
function animate() {
  requestAnimationFrame(animate);
  controls.update();

  // Pulse animations for danger/warn status rings
  const time = performance.now() * 0.001;
  for (const [, model] of memberModels) {
    const ring = model.getObjectByName('statusRing');
    if (!ring) continue;

    if (model.userData.status === 'danger') {
      const pulse = 1 + Math.sin(time * 8) * 0.4;
      ring.scale.setScalar(pulse);
      ring.material.emissiveIntensity = 0.5 + Math.abs(Math.sin(time * 8)) * 0.7;
    } else if (model.userData.status === 'lagging') {
      const pulse = 1 + Math.sin(time * 3) * 0.15;
      ring.scale.setScalar(pulse);
      ring.material.emissiveIntensity = 0.3 + Math.abs(Math.sin(time * 3)) * 0.3;
    } else {
      ring.scale.setScalar(1);
      ring.material.emissiveIntensity = 0.5;
    }
  }

  // Pulse animations for device signal lights
  for (const [, model] of deviceModels) {
    const light = model.getObjectByName('signalLight');
    if (!light) continue;

    if (model.userData.status === 'disconnected') {
      const blink = Math.sin(time * 6) > 0 ? 1.0 : 0.15;
      light.material.emissiveIntensity = blink;
    } else if (model.userData.baseColor === '#F4A261') {
      // Low battery breathing
      const breathe = 0.3 + Math.sin(time * 4.2) * 0.4;
      light.material.emissiveIntensity = breathe;
    } else {
      light.material.emissiveIntensity = 0.8;
    }
  }

  // Campsite ring pulse
  campsiteMarkers.forEach((camp, i) => {
    const ring = camp.children.find(c => c.geometry && c.geometry.type === 'TorusGeometry');
    if (ring) {
      ring.rotation.z += 0.003;
      ring.material.emissiveIntensity = 0.4 + Math.sin(time * 1.5 + i) * 0.2;
    }
  });

  renderer.render(scene, camera);
}

// --- Status color helper ---
function getStatusColor(status) {
  switch (status) {
    case 'normal': return '#2A9D8F';
    case 'lagging': return '#F4A261';
    case 'danger': return '#E63946';
    case 'offline': return '#6C757D';
    default: return '#2A9D8F';
  }
}

// --- Trail drawing ---
let activeTrails = [];

export function drawTrail(points, color = '#FF9F1C') {
  clearTrails();

  const worldPoints = points.map(p => {
    const wp = geoToWorld(p.lat, p.lng, p.alt);
    const h = terrainHeight(wp.x, wp.z);
    return new THREE.Vector3(wp.x, h + 2, wp.z);
  });

  const curve = new THREE.CatmullRomCurve3(worldPoints);
  const tubePoints = curve.getPoints(worldPoints.length * 2);

  const geo = new THREE.BufferGeometry().setFromPoints(tubePoints);
  const mat = new THREE.LineBasicMaterial({
    color,
    linewidth: 2,
    transparent: true,
    opacity: 0.85,
    depthTest: true,
  });

  const line = new THREE.Line(geo, mat);
  line.renderOrder = 2;
  line.name = 'trail';
  scene.add(line);
  activeTrails.push(line);
  return line;
}

export function animateTrailDraw(line, duration = 3000) {
  return new Promise(resolve => {
    const startTime = performance.now();
    const geo = line.geometry;
    const fullPositions = geo.attributes.position.array;
    const count = geo.attributes.position.count;

    // Create a smaller buffer that grows
    const drawGeo = new THREE.BufferGeometry();
    const drawPositions = new Float32Array(fullPositions.length);
    drawGeo.setAttribute('position', new THREE.BufferAttribute(drawPositions, 3));
    drawGeo.setDrawRange(0, 0);
    line.geometry = drawGeo;

    function animStep(now) {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const visibleCount = Math.floor(t * count);
      drawPositions.set(fullPositions.slice(0, visibleCount * 3));
      drawGeo.attributes.position.needsUpdate = true;
      drawGeo.setDrawRange(0, visibleCount);

      if (t < 1) {
        requestAnimationFrame(animStep);
      } else {
        resolve();
      }
    }
    requestAnimationFrame(animStep);
  });
}

export function clearTrails() {
  activeTrails.forEach(trail => {
    trail.geometry.dispose();
    trail.material.dispose();
    scene.remove(trail);
  });
  activeTrails = [];
}

// --- Get member/device model ---
export function getMemberModel(memberId) {
  return memberModels.get(memberId);
}

export function getDeviceModel(deviceId) {
  return deviceModels.get(deviceId);
}

// --- Scene access ---
export function getScene() { return scene; }
export function getCamera() { return camera; }
export function getRenderer() { return renderer; }
export function getControls() { return controls; }
