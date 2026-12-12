import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ControlDock } from './components/ControlDock';
import { HouseViewport } from './components/HouseViewport';
import {
  CAMERA_PRESETS,
  CameraPreset,
  CameraTarget,
  DEVICE_FOCUS_TARGETS,
  DEVICE_ORDER,
  DeviceId,
  FloorLevel,
  SceneAutomationPreset,
  TimeOfDay,
  VisibilitySettings,
} from './types/house';

const DEFAULT_DEVICE_META: Record<DeviceId, { label: string; labels: [string, string] }> = {
  frontDoorLock: { label: 'Front door lock', labels: ['Unlocked', 'Locked'] },
  porchLight: { label: 'Porch light', labels: ['Off', 'On'] },
  livingRoom: { label: 'Living room lights', labels: ['Off', 'On'] },
  bedroom: { label: 'Bedroom lights', labels: ['Off', 'On'] },
  garageDoor: { label: 'Garage door', labels: ['Closed', 'Open'] },
  yardLights: { label: 'Yard lights', labels: ['Off', 'On'] },
  doorbellCam: { label: 'Doorbell camera', labels: ['Off', 'Recording'] },
  sprinklers: { label: 'Sprinklers', labels: ['Off', 'Running'] },
  hvac: { label: 'Air conditioner', labels: ['Off', 'Running'] },
};

const INITIAL_DEVICE_STATES: Record<DeviceId, boolean> = {
  frontDoorLock: true,
  porchLight: false,
  livingRoom: false,
  bedroom: false,
  garageDoor: false,
  yardLights: false,
  doorbellCam: false,
  sprinklers: false,
  hvac: false,
};

const LEVEL_NAMES: Record<FloorLevel, string> = {
  exterior: 'Exterior',
  main: 'Main Floor',
  basement: 'Basement',
};

const TIME_NAMES: Record<TimeOfDay, string> = {
  morning: 'Morning',
  daylight: 'Daylight',
  golden: 'Golden Hour',
  night: 'Night',
};

export default function App() {
  const [floorLevel, setFloorLevel] = useState<FloorLevel>('exterior');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('daylight');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [activeDeviceId, setActiveDeviceId] = useState<DeviceId | null>(null);
  const [deviceMeta, setDeviceMeta] = useState(DEFAULT_DEVICE_META);
  const [deviceStates, setDeviceStates] = useState<Record<DeviceId, boolean>>(INITIAL_DEVICE_STATES);
  const [visibility, setVisibility] = useState<VisibilitySettings>({
    roof: true,
    tree: true,
    fences: true,
    surroundings: true,
    markers: true,
  });

  const commandCounterRef = useRef(0);
  const [cameraCommand, setCameraCommand] = useState<{
    id: number;
    target: CameraTarget;
  } | null>(null);

  const issueCameraCommand = useCallback((target: CameraTarget) => {
    commandCounterRef.current += 1;
    setCameraCommand({ id: commandCounterRef.current, target });
  }, []);

  const handleToggleDevice = useCallback((id: DeviceId) => {
    setDeviceStates((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const handleFocusDevice = useCallback(
    (id: DeviceId) => {
      setActiveDeviceId(id);
      issueCameraCommand(DEVICE_FOCUS_TARGETS[id]);
    },
    [issueCameraCommand]
  );

  const handleApplyScenePreset = useCallback((preset: SceneAutomationPreset) => {
    setDeviceStates(preset.states);
    if (preset.timeOfDay) {
      setTimeOfDay(preset.timeOfDay);
    }
  }, []);

  const handleChangeFloor = useCallback(
    (level: FloorLevel) => {
      setFloorLevel(level);
      if (level === 'main') {
        const preset = CAMERA_PRESETS.find((p) => p.id === 'interior');
        if (preset) issueCameraCommand(preset);
      } else if (level === 'basement') {
        const preset = CAMERA_PRESETS.find((p) => p.id === 'basement');
        if (preset) issueCameraCommand(preset);
      }
    },
    [issueCameraCommand]
  );

  const handleToggleVisibility = useCallback((key: keyof VisibilitySettings) => {
    setVisibility((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const handleSelectCameraPreset = useCallback(
    (preset: CameraPreset) => {
      if (preset.recommendedLevel) {
        setFloorLevel(preset.recommendedLevel);
      }
      issueCameraCommand(preset);
    },
    [issueCameraCommand]
  );

  const handleResetView = useCallback(() => {
    setFloorLevel('exterior');
    setActiveDeviceId(null);
    issueCameraCommand(CAMERA_PRESETS[0]);
  }, [issueCameraCommand]);

  // Keyboard shortcuts: H (toggle HUD), 1/2/3 (levels), N (night/day), R (reset view)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const key = e.key.toLowerCase();
      if (key === 'h') {
        setDockCollapsed((prev) => !prev);
      } else if (key === '1') {
        handleChangeFloor('exterior');
      } else if (key === '2') {
        handleChangeFloor('main');
      } else if (key === '3') {
        handleChangeFloor('basement');
      } else if (key === 'n') {
        setTimeOfDay((prev) => (prev === 'night' ? 'daylight' : 'night'));
      } else if (key === 'r') {
        handleResetView();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleChangeFloor, handleResetView]);

  const activeCount = useMemo(
    () => DEVICE_ORDER.filter((id) => deviceStates[id]).length,
    [deviceStates]
  );

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0e1217]">
      {/* Full-bleed 3D house model viewport */}
      <HouseViewport
        floorLevel={floorLevel}
        timeOfDay={timeOfDay}
        visibility={visibility}
        deviceStates={deviceStates}
        cameraCommand={cameraCommand}
        activeDeviceId={activeDeviceId}
        onToggleDevice={handleToggleDevice}
        onSelectDevice={setActiveDeviceId}
        onModelMeta={setDeviceMeta}
      />

      {/* Minimal top-left title badge (clean typography, zero pills, zero pulsing dots) */}
      <header className="pointer-events-none fixed top-5 left-5 z-20">
        <div className="pointer-events-auto rounded-lg border border-white/10 bg-[#12161d]/92 px-4 py-2.5 shadow-[0_12px_32px_rgba(0,0,0,0.4)]">
          <h1 className="font-display text-base font-semibold tracking-tight text-white whitespace-nowrap">
            Home Automation 3D
          </h1>
          <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-400">
            <span>{LEVEL_NAMES[floorLevel]}</span>
            <span aria-hidden="true">·</span>
            <span>{TIME_NAMES[timeOfDay]}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-slate-300">
              {activeCount} / {DEVICE_ORDER.length} active
            </span>
          </div>
        </div>
      </header>

      {/* Collapsible unified bottom control dock */}
      <ControlDock
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((prev) => !prev)}
        deviceStates={deviceStates}
        deviceMeta={deviceMeta}
        activeDeviceId={activeDeviceId}
        floorLevel={floorLevel}
        timeOfDay={timeOfDay}
        visibility={visibility}
        onToggleDevice={handleToggleDevice}
        onFocusDevice={handleFocusDevice}
        onApplyScenePreset={handleApplyScenePreset}
        onChangeFloor={handleChangeFloor}
        onToggleVisibility={handleToggleVisibility}
        onChangeTimeOfDay={setTimeOfDay}
        onSelectCameraPreset={handleSelectCameraPreset}
        onResetView={handleResetView}
      />
    </main>
  );
}
