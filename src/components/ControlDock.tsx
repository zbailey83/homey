import { useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Droplets,
  Fan,
  Home,
  Lamp,
  Layers,
  Lightbulb,
  Lock,
  LockOpen,
  Moon,
  RotateCcw,
  Sun,
  Sunrise,
  Sunset,
  Trees,
  Video,
  Warehouse,
} from 'lucide-react';
import {
  CAMERA_PRESETS,
  CameraPreset,
  DEVICE_ORDER,
  DeviceId,
  FloorLevel,
  SCENE_PRESETS,
  SceneAutomationPreset,
  TimeOfDay,
  VisibilitySettings,
} from '../types/house';

type DockTab = 'devices' | 'levels' | 'atmosphere';

interface ControlDockProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  deviceStates: Record<DeviceId, boolean>;
  deviceMeta: Record<DeviceId, { label: string; labels: [string, string] }>;
  activeDeviceId: DeviceId | null;
  floorLevel: FloorLevel;
  timeOfDay: TimeOfDay;
  visibility: VisibilitySettings;
  onToggleDevice: (id: DeviceId) => void;
  onFocusDevice: (id: DeviceId) => void;
  onApplyScenePreset: (preset: SceneAutomationPreset) => void;
  onChangeFloor: (level: FloorLevel) => void;
  onToggleVisibility: (key: keyof VisibilitySettings) => void;
  onChangeTimeOfDay: (time: TimeOfDay) => void;
  onSelectCameraPreset: (preset: CameraPreset) => void;
  onResetView: () => void;
}

function DeviceIcon({ id, isOn }: { id: DeviceId; isOn: boolean }) {
  const cls = 'h-3.5 w-3.5 shrink-0';
  switch (id) {
    case 'frontDoorLock':
      return isOn ? <Lock className={cls} /> : <LockOpen className={cls} />;
    case 'porchLight':
      return <Lamp className={cls} />;
    case 'livingRoom':
      return <Lightbulb className={cls} />;
    case 'bedroom':
      return <Lightbulb className={cls} />;
    case 'garageDoor':
      return <Warehouse className={cls} />;
    case 'yardLights':
      return <Lamp className={cls} />;
    case 'doorbellCam':
      return <Video className={cls} />;
    case 'sprinklers':
      return <Droplets className={cls} />;
    case 'hvac':
      return <Fan className={cls} />;
  }
}

export function ControlDock({
  collapsed,
  onToggleCollapse,
  deviceStates,
  deviceMeta,
  activeDeviceId,
  floorLevel,
  timeOfDay,
  visibility,
  onToggleDevice,
  onFocusDevice,
  onApplyScenePreset,
  onChangeFloor,
  onToggleVisibility,
  onChangeTimeOfDay,
  onSelectCameraPreset,
  onResetView,
}: ControlDockProps) {
  const [tab, setTab] = useState<DockTab>('devices');

  const floorOptions: { id: FloorLevel; label: string }[] = [
    { id: 'exterior', label: 'Exterior' },
    { id: 'main', label: 'Main Floor' },
    { id: 'basement', label: 'Basement' },
  ];

  const timeOptions: { id: TimeOfDay; label: string; icon: typeof Sun }[] = [
    { id: 'morning', label: 'Morning', icon: Sunrise },
    { id: 'daylight', label: 'Daylight', icon: Sun },
    { id: 'golden', label: 'Golden', icon: Sunset },
    { id: 'night', label: 'Night', icon: Moon },
  ];

  const layerOptions: { key: keyof VisibilitySettings; label: string; disabled?: boolean }[] = [
    { key: 'roof', label: 'Roof', disabled: floorLevel !== 'exterior' },
    { key: 'tree', label: 'Front Tree' },
    { key: 'fences', label: 'Fences' },
    { key: 'surroundings', label: 'Surroundings' },
    { key: 'markers', label: '3D Markers' },
  ];

  return (
    <div
      className={`fixed bottom-4 left-1/2 z-20 w-[min(940px,95vw)] -translate-x-1/2 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        collapsed ? 'translate-y-[calc(100%+16px)]' : 'translate-y-0'
      }`}
    >
      {/* Top-edge collapse / expand toggle */}
      <div className="flex justify-center">
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={!collapsed}
          className={`flex items-center gap-1.5 rounded-t-lg border border-b-0 border-white/12 bg-[#131820]/95 px-3.5 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:bg-[#1a212c] hover:text-white focus-visible:outline-2 focus-visible:outline-teal-400 whitespace-nowrap ${
            collapsed
              ? '-translate-y-[32px] rounded-b-lg border-b shadow-[0_8px_24px_rgba(0,0,0,0.45)]'
              : ''
          }`}
        >
          {collapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              <span>Show Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              <span>Hide Controls</span>
            </>
          )}
        </button>
      </div>

      {/* Compact single-strip dock (never covers the central 3D model on any viewport size) */}
      <section
        aria-label="Home automation controls"
        className="rounded-xl border border-white/12 bg-[#12161d]/95 px-3 py-2.5 shadow-[0_20px_50px_rgba(0,0,0,0.55)]"
      >
        {/* Dock navigation row */}
        <div className="flex items-center justify-between gap-2 overflow-x-auto dock-scroll border-b border-white/8 pb-2">
          <div className="flex items-center gap-1 rounded-lg bg-[#0c0f14] p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setTab('devices')}
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                tab === 'devices'
                  ? 'bg-[#1d2530] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Home className="h-3.5 w-3.5" />
              <span>Devices</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('levels')}
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                tab === 'levels'
                  ? 'bg-[#1d2530] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Levels</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('atmosphere')}
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                tab === 'atmosphere'
                  ? 'bg-[#1d2530] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Camera className="h-3.5 w-3.5" />
              <span>Views & Lighting</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {tab === 'devices' ? (
              SCENE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onApplyScenePreset(preset)}
                  className="rounded-md border border-white/10 bg-[#181e27] px-2 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:border-teal-400/40 hover:bg-[#1e2733] hover:text-white whitespace-nowrap shrink-0"
                >
                  {preset.label}
                </button>
              ))
            ) : (
              <button
                type="button"
                onClick={onResetView}
                className="flex items-center gap-1.5 rounded-md border border-white/10 bg-[#181e27] px-2.5 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:border-white/25 hover:text-white whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset View</span>
              </button>
            )}
          </div>
        </div>

        {/* Single-row horizontal control strip */}
        <div className="pt-2">
          {tab === 'devices' && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 dock-scroll">
              {DEVICE_ORDER.map((id) => {
                const isOn = deviceStates[id];
                const meta = deviceMeta[id];
                const stateText = isOn ? meta.labels[1] : meta.labels[0];
                const isFocused = activeDeviceId === id;

                return (
                  <div
                    key={id}
                    className={`flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1.5 transition-colors ${
                      isOn
                        ? 'border-teal-500/45 bg-[#152427]'
                        : 'border-white/8 bg-[#161b23] hover:border-white/18'
                    } ${isFocused ? 'ring-1 ring-teal-400/60' : ''}`}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleDevice(id)}
                      className="flex items-center gap-2 text-left focus-visible:outline-2 focus-visible:outline-teal-400 rounded"
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded ${
                          isOn
                            ? 'bg-teal-500/20 text-teal-300'
                            : 'bg-white/5 text-slate-400'
                        }`}
                      >
                        <DeviceIcon id={id} isOn={isOn} />
                      </span>
                      <span className="leading-tight">
                        <span className="block text-xs font-medium text-slate-100 whitespace-nowrap">
                          {meta.label}
                        </span>
                        <span
                          className={`block text-[10px] font-mono tabular-nums ${
                            isOn ? 'text-teal-300' : 'text-slate-400'
                          }`}
                        >
                          {stateText}
                        </span>
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onFocusDevice(id)}
                      title={`Focus camera on ${meta.label}`}
                      aria-label={`Focus camera on ${meta.label}`}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-slate-400 transition-colors hover:bg-white/8 hover:text-white focus-visible:outline-2 focus-visible:outline-teal-400"
                    >
                      <Crosshair className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'levels' && (
            <div className="flex items-center gap-3 overflow-x-auto pb-0.5 dock-scroll">
              <div className="flex items-center gap-1 rounded-lg bg-[#0c0f14] p-0.5 shrink-0">
                {floorOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeFloor(opt.id)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      floorLevel === opt.id
                        ? 'bg-teal-500 text-[#081314] font-semibold'
                        : 'text-slate-300 hover:bg-white/6 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="h-5 w-px bg-white/10 shrink-0" aria-hidden="true" />

              <div className="flex items-center gap-1.5 shrink-0">
                {layerOptions.map((layer) => {
                  const active = visibility[layer.key];
                  return (
                    <button
                      key={layer.key}
                      type="button"
                      disabled={layer.disabled}
                      onClick={() => onToggleVisibility(layer.key)}
                      className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                        active
                          ? 'border-teal-500/50 bg-[#152427] text-teal-100'
                          : 'border-white/10 bg-[#161b23] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {layer.key === 'tree' && <Trees className="h-3.5 w-3.5" />}
                      <span>{layer.label}</span>
                      <span className="font-mono text-[10px] opacity-75">
                        {active ? 'On' : 'Off'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'atmosphere' && (
            <div className="flex items-center gap-3 overflow-x-auto pb-0.5 dock-scroll">
              <div className="flex items-center gap-1 rounded-lg bg-[#0c0f14] p-0.5 shrink-0">
                {timeOptions.map((opt) => {
                  const Icon = opt.icon;
                  const active = timeOfDay === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeTimeOfDay(opt.id)}
                      className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-teal-500 text-[#081314] font-semibold'
                          : 'text-slate-300 hover:bg-white/6 hover:text-white'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="h-5 w-px bg-white/10 shrink-0" aria-hidden="true" />

              <div className="flex items-center gap-1.5 shrink-0">
                {CAMERA_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onSelectCameraPreset(preset)}
                    className="rounded-md border border-white/10 bg-[#161b23] px-2.5 py-1.5 text-xs font-medium text-slate-200 whitespace-nowrap transition-colors hover:border-teal-400/45 hover:bg-[#1b242f] hover:text-white"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
