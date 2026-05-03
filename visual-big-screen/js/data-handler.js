/* ============================================
   穹脊守望者 · 指挥中心可视化大屏
   数据处理模块 - IndexedDB / Mock数据 / WebSocket
   ============================================ */

// --- IndexedDB Wrapper ---
const DB_NAME = 'DomeGuardianDB';
const DB_VERSION = 1;

class DataStore {
  constructor() {
    this.db = null;
    this.isOnline = navigator.onLine;
    this._initPromise = this._initDB();
  }

  async _initDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('tracks')) {
          db.createObjectStore('tracks', { keyPath: 'id', autoIncrement: true });
        }
        if (!db.objectStoreNames.contains('alerts')) {
          db.createObjectStore('alerts', { keyPath: 'id', autoIncrement: true });
        }
        if (!db.objectStoreNames.contains('devices')) {
          db.createObjectStore('devices', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('members')) {
          db.createObjectStore('members', { keyPath: 'id' });
        }
      };
      req.onsuccess = (e) => {
        this.db = e.target.result;
        resolve(this.db);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async put(storeName, data) {
    await this._initPromise;
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.put(data);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async getAll(storeName) {
    await this._initPromise;
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async clear(storeName) {
    await this._initPromise;
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  // Clean data older than 30 days
  async purgeOldData() {
    await this._initPromise;
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
    for (const storeName of ['tracks', 'alerts']) {
      const tx = this.db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const all = await new Promise((res, rej) => {
        const req = store.getAll();
        req.onsuccess = () => res(req.result);
        req.onerror = () => rej(req.error);
      });
      for (const item of all) {
        if (item.timestamp && item.timestamp < cutoff) {
          store.delete(item.id);
        }
      }
    }
  }
}

// Singleton
export const store = new DataStore();

// --- Mock Data Generator ---

const MEMBER_NAMES = [
  '张领队', '李向导', '王队员', '赵队员',
  '陈队员', '刘队员', '周队员', '吴队员'
];

const MEMBER_NOTES = [
  '领队 · 10年登山经验',
  '副领队 · 医疗急救认证',
  '队员 · 通信技术员',
  '队员 · 摄影师',
  '队员 · 气象观察员',
  '队员 · 后勤保障',
  '新队员 · 首次远征',
  '队员 · 装备管理'
];

const DEVICE_NAMES = [
  '穹脊-001', '穹脊-002', '穹脊-003', '穹脊-004',
  '穹脊-005', '穹脊-006', '穹脊-007', '穹脊-008'
];

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function randInt(min, max) {
  return Math.floor(rand(min, max + 1));
}

export function generateMockData() {
  const now = Date.now();

  // Generate team members
  const members = MEMBER_NAMES.map((name, i) => {
    const statuses = ['normal', 'normal', 'normal', 'normal', 'normal', 'lagging', 'danger', 'normal'];
    const status = statuses[i];
    return {
      id: `member-${i}`,
      name,
      note: MEMBER_NOTES[i],
      role: i === 0 ? 'leader' : 'member',
      status,
      online: status !== 'offline',
      deviceId: `device-${i}`,
      position: {
        lat: 46.5200 + rand(-0.008, 0.008),
        lng: 6.6400 + rand(-0.008, 0.008),
        alt: 2800 + rand(-200, 400) + (i === 6 ? 200 : 0), // member 6 higher up (danger zone)
      },
      heading: rand(0, 360),
      speed: rand(0.5, 3.5),
      battery: status === 'danger' ? 12 : randInt(45, 100),
      signal: status === 'offline' ? 0 : randInt(60, 100),
      lastUpdate: now - rand(0, 5000),
    };
  });

  // Generate devices
  const devices = DEVICE_NAMES.map((name, i) => {
    const battery = members[i].battery;
    const online = members[i].online;
    return {
      id: `device-${i}`,
      name,
      memberId: `member-${i}`,
      memberName: MEMBER_NAMES[i],
      status: online ? 'connected' : 'disconnected',
      battery,
      batteryLevel: battery > 60 ? 'high' : battery > 20 ? 'mid' : 'low',
      signal: members[i].signal,
      selfCheckPassed: i !== 2, // device 2 has issue
      selfCheckItems: [
        { name: 'GPS模块', ok: true },
        { name: 'LoRa通信', ok: i !== 2 },
        { name: '电池健康', ok: battery > 20 },
        { name: '姿态传感器', ok: true },
        { name: '蓝牙连接', ok: online },
      ],
      lastOnlineData: online ? null : {
        timestamp: now - rand(60000, 600000),
        position: members[i].position,
        battery: members[i].battery,
      },
    };
  });

  return { members, devices };
}

// --- Alert Generator ---
let alertIdCounter = 0;

const ALERT_TEMPLATES = [
  {
    type: 'lagging',
    title: '掉队预警',
    level: 'warn',
    memberId: 'member-5',
    detail: '队员脱离团队安全范围，距离团队中心超过500m',
  },
  {
    type: 'fall',
    title: '滑坠预警',
    level: 'danger',
    memberId: 'member-6',
    detail: '设备检测到异常姿态变化，高度骤降超过15m',
  },
  {
    type: 'water',
    title: '溺水倾向预警',
    level: 'danger',
    memberId: null,
    detail: '设备检测到入水信号，海拔异常偏低',
  },
  {
    type: 'low_battery',
    title: '低电量预警',
    level: 'warn',
    memberId: 'member-6',
    detail: '设备电量低于20%，请及时充电或更换备用电源',
  },
];

export function generateAlert(typeIndex = 0) {
  const now = Date.now();
  const template = ALERT_TEMPLATES[typeIndex % ALERT_TEMPLATES.length];
  return {
    id: `alert-${Date.now()}-${alertIdCounter++}`,
    type: template.type,
    title: template.title,
    level: template.level,
    memberId: template.memberId,
    memberName: template.memberId
      ? MEMBER_NAMES[parseInt(template.memberId.split('-')[1])]
      : '未知',
    detail: template.detail,
    timestamp: now,
    resolved: false,
    position: template.memberId ? generateMockData().members.find(m => m.id === template.memberId)?.position : null,
  };
}

// --- Track Data Generator ---
export function generateTrackData(memberId, pointCount = 200) {
  const points = [];
  let lat = 46.5180 + rand(-0.003, 0.003);
  let lng = 6.6380 + rand(-0.003, 0.003);
  let alt = 2650;

  for (let i = 0; i < pointCount; i++) {
    lat += rand(-0.0003, 0.0005);
    lng += rand(-0.0003, 0.0005);
    alt += rand(-5, 8);
    alt = Math.max(2400, Math.min(3500, alt));

    points.push({
      index: i,
      lat,
      lng,
      alt,
      timestamp: Date.now() - (pointCount - i) * 30000,
    });
  }
  return points;
}

// --- Lat/Lng to 3D world position (simple mercator-like projection) ---
const TERRAIN_CENTER_LAT = 46.5200;
const TERRAIN_CENTER_LNG = 6.6400;
const METERS_PER_DEG_LAT = 111320;
const METERS_PER_DEG_LNG = 111320 * Math.cos(TERRAIN_CENTER_LAT * Math.PI / 180);
const WORLD_SCALE = 0.5; // 1 meter = 0.5 world units

export function geoToWorld(lat, lng, alt) {
  const dy = (lat - TERRAIN_CENTER_LAT) * METERS_PER_DEG_LAT * WORLD_SCALE;
  const dx = (lng - TERRAIN_CENTER_LNG) * METERS_PER_DEG_LNG * WORLD_SCALE;
  const dz = (alt - 2700) * WORLD_SCALE * 0.02; // scale altitude for dramatic effect
  return { x: dx, y: dz, z: dy };
}

// --- Online/Offline detection ---
export function setupNetworkListeners(onOnline, onOffline) {
  window.addEventListener('online', () => {
    store.isOnline = true;
    onOnline();
  });
  window.addEventListener('offline', () => {
    store.isOnline = false;
    onOffline();
  });
}

// --- WebSocket stub (for future real communication) ---
export class DeviceCommunicator {
  constructor(url = null) {
    this.ws = null;
    this.url = url;
    this.listeners = {};
  }

  connect() {
    if (!this.url) {
      console.log('[DeviceComm] No WebSocket URL configured, using mock mode');
      return;
    }
    try {
      this.ws = new WebSocket(this.url);
      this.ws.onmessage = (e) => {
        const data = JSON.parse(e.data);
        this._emit('data', data);
      };
      this.ws.onopen = () => this._emit('connected');
      this.ws.onclose = () => this._emit('disconnected');
    } catch (err) {
      console.warn('[DeviceComm] WebSocket connection failed:', err.message);
    }
  }

  on(event, callback) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(callback);
  }

  _emit(event, data) {
    (this.listeners[event] || []).forEach(cb => cb(data));
  }

  send(data) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
    }
  }

  disconnect() {
    if (this.ws) this.ws.close();
  }
}

// Export shared constants
export { MEMBER_NAMES, MEMBER_NOTES, DEVICE_NAMES, TERRAIN_CENTER_LAT, TERRAIN_CENTER_LNG };
