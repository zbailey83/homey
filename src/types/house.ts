import type * as THREE from 'three';

export type DeviceId =
  | 'frontDoorLock'
  | 'porchLight'
  | 'livingRoom'
  | 'bedroom'
  | 'garageDoor'
  | 'yardLights'
  | 'doorbellCam'
  | 'sprinklers'
  | 'hvac';

export type FloorLevel = 'exterior' | 'main' | 'basement';

export type TimeOfDay = 'morning' | 'daylight' | 'golden' | 'night';

export type CameraPresetId =
  | 'hero'
  | 'rear'
  | 'aerial'
  | 'entry'
  | 'interior'
  | 'basement';

export interface HouseDevice {
  id: DeviceId;
  label: string;
  anchor: THREE.Vector3;
  on: boolean;
  level: number;
  rate: number;
  linear: boolean;
  labels: [string, string];
  anim: (level: number, t: number, dt: number) => void;
  set: (value: boolean) => HouseDevice;
  toggle: () => HouseDevice;
}

export interface HouseModel {
  group: THREE.Group;
  devices: Record<DeviceId, HouseDevice>;
  deviceList: HouseDevice[];
  roofs: THREE.Group;
  interior: THREE.Group;
  treeGroup: THREE.Group;
  fenceGroup: THREE.Group;
  sceneryGroup: THREE.Group;
  basement: THREE.Group;
  occluders: THREE.Object3D[];
  wallOccluders: THREE.Object3D[];
  setLevel: (name: FloorLevel) => void;
  setRoofVisible: (visible: boolean) => void;
  update: (dt: number, t: number) => void;
  onChange: (fn: (device: HouseDevice) => void) => void;
}

export interface VisibilitySettings {
  roof: boolean;
  tree: boolean;
  fences: boolean;
  surroundings: boolean;
  markers: boolean;
}

export interface CameraTarget {
  position: [number, number, number];
  target: [number, number, number];
}

export interface CameraPreset extends CameraTarget {
  id: CameraPresetId;
  label: string;
  recommendedLevel?: FloorLevel;
}

export interface TimeAtmosphere {
  id: TimeOfDay;
  label: string;
  skyColor: number;
  fogColor: number;
  sunColor: number;
  sunIntensity: number;
  sunPosition: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  rimColor: number;
  rimIntensity: number;
  exposure: number;
  envIntensity: number;
}

export interface SceneAutomationPreset {
  id: string;
  label: string;
  timeOfDay?: TimeOfDay;
  states: Record<DeviceId, boolean>;
}

declare global {
  interface Window {
    createHouse?: (
      three: typeof THREE,
      options?: { particles?: boolean }
    ) => HouseModel;
  }
}

export const DEVICE_ORDER: DeviceId[] = [
  'frontDoorLock',
  'porchLight',
  'livingRoom',
  'bedroom',
  'garageDoor',
  'yardLights',
  'doorbellCam',
  'sprinklers',
  'hvac',
];

export const DEVICE_FOCUS_TARGETS: Record<DeviceId, CameraTarget> = {
  frontDoorLock: { position: [7, 8.5, 29], target: [2.0, 5.0, 15.5] },
  porchLight: { position: [-8.5, 10, 30], target: [-1.4, 6.2, 15.5] },
  livingRoom: { position: [21, 14, 34], target: [7.9, 6.0, 12] },
  bedroom: { position: [-22, 14, 34], target: [-8.6, 6.0, 12] },
  garageDoor: { position: [-18, 13.5, -66], target: [-2, 4.5, -39] },
  yardLights: { position: [22, 13.5, 45], target: [5.5, 5.5, 27] },
  doorbellCam: { position: [-9, 8, 30], target: [-1.35, 4.3, 17] },
  sprinklers: { position: [-26, 17, 48], target: [-8, 3, 27] },
  hvac: { position: [-37, 11.5, 10], target: [-20.5, 3, -4] },
};

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'hero',
    label: 'Front Exterior',
    position: [-28, 22, 54],
    target: [1, 3, 2],
    recommendedLevel: 'exterior',
  },
  {
    id: 'rear',
    label: 'Garage & Patio',
    position: [-36, 25, -68],
    target: [0, 4, -20],
    recommendedLevel: 'exterior',
  },
  {
    id: 'entry',
    label: 'Front Porch',
    position: [9, 9.5, 32],
    target: [0.5, 5.5, 15.5],
    recommendedLevel: 'exterior',
  },
  {
    id: 'aerial',
    label: 'Aerial Plan',
    position: [4, 76, 24],
    target: [0, 0, -4],
  },
  {
    id: 'interior',
    label: 'Main Cutaway',
    position: [28, 39, 36],
    target: [0, 2, -4],
    recommendedLevel: 'main',
  },
  {
    id: 'basement',
    label: 'Basement Plan',
    position: [30, 22, 34],
    target: [0, -5, 0],
    recommendedLevel: 'basement',
  },
];

export const TIME_ATMOSPHERES: Record<TimeOfDay, TimeAtmosphere> = {
  morning: {
    id: 'morning',
    label: 'Morning',
    skyColor: 0xcbe0f2,
    fogColor: 0xd4e5f4,
    sunColor: 0xffe4bc,
    sunIntensity: 2.3,
    sunPosition: [56, 34, 36],
    hemiSky: 0xaad2f5,
    hemiGround: 0x5c6855,
    hemiIntensity: 0.95,
    rimColor: 0xdceeff,
    rimIntensity: 0.45,
    exposure: 1.05,
    envIntensity: 0.48,
  },
  daylight: {
    id: 'daylight',
    label: 'Daylight',
    skyColor: 0xb7d4ea,
    fogColor: 0xc4dced,
    sunColor: 0xfff5e4,
    sunIntensity: 2.6,
    sunPosition: [44, 62, 48],
    hemiSky: 0x9ec8ed,
    hemiGround: 0x556648,
    hemiIntensity: 1.05,
    rimColor: 0xc6e2ff,
    rimIntensity: 0.4,
    exposure: 1.05,
    envIntensity: 0.55,
  },
  golden: {
    id: 'golden',
    label: 'Golden Hour',
    skyColor: 0xc98b68,
    fogColor: 0xd19471,
    sunColor: 0xffa85c,
    sunIntensity: 2.35,
    sunPosition: [-64, 20, 32],
    hemiSky: 0x7c86b0,
    hemiGround: 0x4b3b30,
    hemiIntensity: 0.72,
    rimColor: 0x8ea6d6,
    rimIntensity: 0.45,
    exposure: 1.0,
    envIntensity: 0.35,
  },
  night: {
    id: 'night',
    label: 'Night',
    skyColor: 0x0d1522,
    fogColor: 0x101a2a,
    sunColor: 0x89aef0,
    sunIntensity: 0.48,
    sunPosition: [-36, 48, 42],
    hemiSky: 0x1c2e4a,
    hemiGround: 0x0c1118,
    hemiIntensity: 0.42,
    rimColor: 0x4c74b0,
    rimIntensity: 0.3,
    exposure: 0.98,
    envIntensity: 0.14,
  },
};

export const SCENE_PRESETS: SceneAutomationPreset[] = [
  {
    id: 'evening',
    label: 'Evening Welcome',
    timeOfDay: 'night',
    states: {
      frontDoorLock: true,
      porchLight: true,
      livingRoom: true,
      bedroom: true,
      garageDoor: false,
      yardLights: true,
      doorbellCam: true,
      sprinklers: false,
      hvac: false,
    },
  },
  {
    id: 'away',
    label: 'Away Security',
    states: {
      frontDoorLock: true,
      porchLight: true,
      livingRoom: false,
      bedroom: false,
      garageDoor: false,
      yardLights: true,
      doorbellCam: true,
      sprinklers: false,
      hvac: false,
    },
  },
  {
    id: 'garden',
    label: 'Morning Lawn',
    timeOfDay: 'morning',
    states: {
      frontDoorLock: true,
      porchLight: false,
      livingRoom: false,
      bedroom: false,
      garageDoor: true,
      yardLights: false,
      doorbellCam: false,
      sprinklers: true,
      hvac: true,
    },
  },
  {
    id: 'allOff',
    label: 'All Standby',
    states: {
      frontDoorLock: true,
      porchLight: false,
      livingRoom: false,
      bedroom: false,
      garageDoor: false,
      yardLights: false,
      doorbellCam: false,
      sprinklers: false,
      hvac: false,
    },
  },
];
