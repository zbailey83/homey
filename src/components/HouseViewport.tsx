import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CameraTarget,
  DEVICE_ORDER,
  DeviceId,
  FloorLevel,
  HouseModel,
  TIME_ATMOSPHERES,
  TimeOfDay,
  VisibilitySettings,
} from '../types/house';

interface HouseViewportProps {
  floorLevel: FloorLevel;
  timeOfDay: TimeOfDay;
  visibility: VisibilitySettings;
  deviceStates: Record<DeviceId, boolean>;
  cameraCommand: { id: number; target: CameraTarget } | null;
  activeDeviceId: DeviceId | null;
  onToggleDevice: (id: DeviceId) => void;
  onSelectDevice: (id: DeviceId) => void;
  onModelMeta?: (labels: Record<DeviceId, { label: string; labels: [string, string] }>) => void;
}

// Module-scope reusable math objects for zero per-frame GC
const _projVec = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _targetSky = new THREE.Color();
const _targetFog = new THREE.Color();
const _targetSun = new THREE.Color();
const _targetHemiSky = new THREE.Color();
const _targetHemiGround = new THREE.Color();
const _targetRim = new THREE.Color();
const _targetSunPos = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function HouseViewport({
  floorLevel,
  timeOfDay,
  visibility,
  deviceStates,
  cameraCommand,
  activeDeviceId,
  onToggleDevice,
  onSelectDevice,
  onModelMeta,
}: HouseViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const markerLayerRef = useRef<HTMLDivElement | null>(null);
  const markerNodesRef = useRef<Partial<Record<DeviceId, HTMLButtonElement | null>>>({});

  const [webglError, setWebglError] = useState<string | null>(null);
  const [modelReady, setModelReady] = useState(false);

  // Mutable refs for latest React props inside the single WebGL lifecycle
  const floorRef = useRef(floorLevel);
  const timeRef = useRef(timeOfDay);
  const visibilityRef = useRef(visibility);
  const deviceStatesRef = useRef(deviceStates);
  const onModelMetaRef = useRef(onModelMeta);

  const houseRef = useRef<HouseModel | null>(null);
  const wakeRenderRef = useRef<() => void>(() => {});
  const cameraGoalRef = useRef<{
    position: THREE.Vector3;
    target: THREE.Vector3;
    active: boolean;
  }>({
    position: new THREE.Vector3(-28, 22, 54),
    target: new THREE.Vector3(1, 3, 2),
    active: false,
  });

  floorRef.current = floorLevel;
  timeRef.current = timeOfDay;
  visibilityRef.current = visibility;
  deviceStatesRef.current = deviceStates;
  onModelMetaRef.current = onModelMeta;

  // Sync floor level & visibility into the Three.js house model
  useEffect(() => {
    const house = houseRef.current;
    if (!house) return;
    house.setLevel(floorLevel);
    house.setRoofVisible(visibility.roof);
    house.treeGroup.visible = visibility.tree;
    house.fenceGroup.visible = visibility.fences;
    house.sceneryGroup.visible = visibility.surroundings;
    wakeRenderRef.current();
  }, [floorLevel, visibility]);

  // Sync device on/off toggles into the Three.js house model
  useEffect(() => {
    const house = houseRef.current;
    if (!house) return;
    for (const id of DEVICE_ORDER) {
      const dev = house.devices[id];
      if (dev && dev.on !== deviceStates[id]) {
        dev.set(deviceStates[id]);
      }
    }
    wakeRenderRef.current();
  }, [deviceStates]);

  // Wake renderer on atmosphere changes and once 3D marker DOM nodes mount
  useEffect(() => {
    wakeRenderRef.current();
  }, [timeOfDay, modelReady]);

  // Apply smooth camera preset command
  useEffect(() => {
    if (!cameraCommand) return;
    cameraGoalRef.current.position.set(...cameraCommand.target.position);
    cameraGoalRef.current.target.set(...cameraCommand.target.target);
    cameraGoalRef.current.active = true;
    wakeRenderRef.current();
  }, [cameraCommand]);

  // Single WebGL scene lifecycle
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL is unavailable in this browser context.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = TIME_ATMOSPHERES[timeRef.current].exposure;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    // WebGL context loss safety
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('3D graphics context was paused. Waiting to restore...');
    };
    const onContextRestored = () => {
      setWebglError(null);
      wakeRender();
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    // Scene & initial atmosphere
    const initAtm = TIME_ATMOSPHERES[timeRef.current];
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(initAtm.skyColor);
    scene.fog = new THREE.Fog(initAtm.fogColor, 115, 270);

    // Studio IBL environment map (RoomEnvironment)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = initAtm.envIntensity;
    pmremGenerator.dispose();

    // Camera & OrbitControls
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 550);
    camera.position.set(-28, 22, 54);

    const controls = new OrbitControls(camera, canvas);
    controls.target.set(1, 3, 2);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 14;
    controls.maxDistance = 155;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minPolarAngle = 0.08;
    controls.update();

    // 3-point architectural lighting rig
    const hemiLight = new THREE.HemisphereLight(
      initAtm.hemiSky,
      initAtm.hemiGround,
      initAtm.hemiIntensity
    );
    hemiLight.position.set(0, 80, 0);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(initAtm.sunColor, initAtm.sunIntensity);
    sunLight.position.set(...initAtm.sunPosition);
    sunLight.target.position.set(0, 0, 0);
    scene.add(sunLight.target);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 5;
    sunLight.shadow.camera.far = 190;
    const d = 58;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.04;
    sunLight.shadow.radius = 2.5;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(initAtm.rimColor, initAtm.rimIntensity);
    rimLight.position.set(-48, 30, -52);
    scene.add(rimLight);

    // Collect point lights created inside house-model.js so we can calibrate
    // physical r160+ intensity without modifying the user's attached script.
    const modelPointLights: THREE.PointLight[] = [];

    const mountHouseModel = (createFn: NonNullable<Window['createHouse']>) => {
      const house = createFn(THREE, { particles: true });
      houseRef.current = house;
      scene.add(house.group);

      house.group.traverse((obj) => {
        if ((obj as THREE.PointLight).isPointLight) {
          const pl = obj as THREE.PointLight;
          pl.decay = 1.25;
          modelPointLights.push(pl);
        }
      });

      // Apply initial React state to model
      house.setLevel(floorRef.current);
      house.setRoofVisible(visibilityRef.current.roof);
      house.treeGroup.visible = visibilityRef.current.tree;
      house.fenceGroup.visible = visibilityRef.current.fences;
      house.sceneryGroup.visible = visibilityRef.current.surroundings;

      const meta = {} as Record<DeviceId, { label: string; labels: [string, string] }>;
      for (const id of DEVICE_ORDER) {
        const dev = house.devices[id];
        if (dev) {
          dev.set(deviceStatesRef.current[id]);
          meta[id] = { label: dev.label, labels: dev.labels };
        }
      }
      onModelMetaRef.current?.(meta);

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }
      renderer.render(scene, camera);
      setModelReady(true);
      wakeRender();
    };

    // Cancel scripted camera transition when the user grabs OrbitControls
    const onControlStart = () => {
      cameraGoalRef.current.active = false;
      wakeRender();
    };
    const onControlChange = () => {
      wakeRender();
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('change', onControlChange);

    // Resize listener + ResizeObserver for iframe / split-pane layout changes
    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      wakeRender();
    };
    window.addEventListener('resize', onResize);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    resizeObserver?.observe(container);

    // Render loop with software-WebGL fenceSync pacing & automatic idle sleep
    let disposed = false;
    let frameId = 0;
    let running = false;
    let lastTimeMs = performance.now();
    let elapsedSec = 0;
    let lastOcclusionCheckMs = 0;
    const occludedMap: Partial<Record<DeviceId, boolean>> = {};

    const updateMarkers = (nowMs: number) => {
      const house = houseRef.current;
      const layer = markerLayerRef.current;
      if (!house || !layer) return;

      if (!visibilityRef.current.markers) {
        layer.style.visibility = 'hidden';
        return;
      }
      layer.style.visibility = 'visible';

      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      const checkOcclusion =
        floorRef.current === 'exterior' && nowMs - lastOcclusionCheckMs > 180;
      if (checkOcclusion) lastOcclusionCheckMs = nowMs;

      for (const id of DEVICE_ORDER) {
        const btn = markerNodesRef.current[id];
        const dev = house.devices[id];
        if (!btn || !dev) continue;

        _projVec.copy(dev.anchor).project(camera);
        const behind = _projVec.z > 1 || _projVec.z < -1;
        if (behind) {
          btn.style.opacity = '0';
          btn.style.pointerEvents = 'none';
          continue;
        }

        const x = (_projVec.x * 0.5 + 0.5) * w;
        const y = (-_projVec.y * 0.5 + 0.5) * h;

        if (checkOcclusion) {
          _rayDir.copy(dev.anchor).sub(camera.position);
          const dist = _rayDir.length();
          _rayDir.divideScalar(dist || 1);
          _raycaster.set(camera.position, _rayDir);
          _raycaster.far = Math.max(0.1, dist - 2.2);
          const hits = _raycaster.intersectObjects(house.occluders, false);
          occludedMap[id] = hits.length > 0;
        } else if (floorRef.current !== 'exterior') {
          occludedMap[id] = false;
        }

        const isOccluded = !!occludedMap[id];
        btn.dataset.positioned = '1';
        btn.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
        btn.style.opacity = isOccluded ? '0.35' : '1';
        btn.style.pointerEvents = 'auto';
      }
    };

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const step = () => {
      if (disposed) return;

      const nowMs = performance.now();
      const dt = Math.min(0.1, Math.max(0.001, (nowMs - lastTimeMs) / 1000));
      lastTimeMs = nowMs;
      elapsedSec += dt;

      let needsMoreFrames = false;

      // 1. Smoothly damp camera preset transitions
      const goal = cameraGoalRef.current;
      if (goal.active) {
        const lambda = 6.5;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, goal.position.x, lambda, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, goal.position.y, lambda, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, goal.position.z, lambda, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, goal.target.x, lambda, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, goal.target.y, lambda, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, goal.target.z, lambda, dt);

        const posDist = camera.position.distanceTo(goal.position);
        const tgtDist = controls.target.distanceTo(goal.target);
        if (posDist < 0.08 && tgtDist < 0.08) {
          camera.position.copy(goal.position);
          controls.target.copy(goal.target);
          goal.active = false;
        } else {
          needsMoreFrames = true;
        }
      }

      const prevCamX = camera.position.x;
      const prevCamY = camera.position.y;
      const prevCamZ = camera.position.z;
      controls.update();
      if (
        !isSoftwareGl &&
        (Math.abs(camera.position.x - prevCamX) > 0.0005 ||
          Math.abs(camera.position.y - prevCamY) > 0.0005 ||
          Math.abs(camera.position.z - prevCamZ) > 0.0005)
      ) {
        needsMoreFrames = true;
      }

      // 2. Smoothly damp atmosphere / time-of-day lighting
      const atm = TIME_ATMOSPHERES[timeRef.current];
      const atmLambda = 4.5;
      const alpha = 1 - Math.exp(-atmLambda * dt);

      _targetSky.setHex(atm.skyColor);
      _targetFog.setHex(atm.fogColor);
      _targetSun.setHex(atm.sunColor);
      _targetHemiSky.setHex(atm.hemiSky);
      _targetHemiGround.setHex(atm.hemiGround);
      _targetRim.setHex(atm.rimColor);
      _targetSunPos.set(...atm.sunPosition);

      const bgColor = scene.background as THREE.Color;
      const fog = scene.fog as THREE.Fog;
      bgColor.lerp(_targetSky, alpha);
      fog.color.lerp(_targetFog, alpha);
      sunLight.color.lerp(_targetSun, alpha);
      hemiLight.color.lerp(_targetHemiSky, alpha);
      hemiLight.groundColor.lerp(_targetHemiGround, alpha);
      rimLight.color.lerp(_targetRim, alpha);

      sunLight.intensity = THREE.MathUtils.damp(sunLight.intensity, atm.sunIntensity, atmLambda, dt);
      sunLight.position.lerp(_targetSunPos, alpha);
      hemiLight.intensity = THREE.MathUtils.damp(hemiLight.intensity, atm.hemiIntensity, atmLambda, dt);
      rimLight.intensity = THREE.MathUtils.damp(rimLight.intensity, atm.rimIntensity, atmLambda, dt);
      renderer.toneMappingExposure = THREE.MathUtils.damp(
        renderer.toneMappingExposure,
        atm.exposure,
        atmLambda,
        dt
      );
      scene.environmentIntensity = THREE.MathUtils.damp(
        scene.environmentIntensity,
        atm.envIntensity,
        atmLambda,
        dt
      );

      if (
        Math.abs(sunLight.intensity - atm.sunIntensity) > 0.005 ||
        Math.abs(bgColor.r - _targetSky.r) > 0.003 ||
        Math.abs(bgColor.g - _targetSky.g) > 0.003 ||
        Math.abs(bgColor.b - _targetSky.b) > 0.003 ||
        sunLight.position.distanceTo(_targetSunPos) > 0.08
      ) {
        needsMoreFrames = true;
      }

      // 3. Advance the 3D house devices
      const house = houseRef.current;
      if (house) {
        house.update(dt, elapsedSec);

        // Calibrate point light intensities for r160+ physical lighting
        const lightBoost = timeRef.current === 'night' ? 28 : timeRef.current === 'golden' ? 18 : 10;
        for (let i = 0; i < modelPointLights.length; i++) {
          modelPointLights[i].intensity *= lightBoost;
        }

        // Check if any device is still transitioning or continuously animated
        for (let i = 0; i < house.deviceList.length; i++) {
          const d = house.deviceList[i];
          const target = d.on ? 1 : 0;
          if (Math.abs(d.level - target) > 0.002) {
            needsMoreFrames = true;
          }
          if (
            d.level > 0.01 &&
            (d.id === 'sprinklers' || d.id === 'hvac' || d.id === 'doorbellCam')
          ) {
            needsMoreFrames = true;
          }
        }
      }

      // 4. Render & project 3D markers
      renderer.render(scene, camera);
      updateMarkers(nowMs);

      if (needsMoreFrames) {
        if (isSoftwareGl) {
          afterDraw(step);
        } else {
          frameId = requestAnimationFrame(step);
        }
      } else {
        running = false;
      }
    };

    const wakeRender = () => {
      if (disposed) return;
      if (running) return;
      running = true;
      lastTimeMs = performance.now();
      frameId = requestAnimationFrame(step);
    };

    wakeRenderRef.current = wakeRender;

    if (typeof window.createHouse === 'function') {
      mountHouseModel(window.createHouse);
    } else {
      // Fallback: dynamically load the attached script if it hasn't executed yet
      const script = document.createElement('script');
      script.src = '/assets/aistudio/house-model__1__16d44662.js';
      script.onload = () => {
        if (disposed) return;
        if (typeof window.createHouse === 'function') {
          mountHouseModel(window.createHouse);
        } else {
          setWebglError('Unable to initialize createHouse from house-model__1__16d44662.js.');
        }
      };
      script.onerror = () => {
        if (disposed) return;
        setWebglError('Failed to load /assets/aistudio/house-model__1__16d44662.js.');
      };
      document.head.appendChild(script);
    }

    wakeRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      resizeObserver?.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      envTarget.dispose();

      // Dispose geometries & materials
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((mt) => {
            const stdMat = mt as THREE.MeshStandardMaterial;
            if (stdMat.map) stdMat.map.dispose();
            mt.dispose();
          });
        }
      });

      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
      houseRef.current = null;
    };
  }, []);

  const markerLabels: Record<DeviceId, string> = {
    frontDoorLock: 'Front Lock',
    porchLight: 'Porch Light',
    livingRoom: 'Living Room',
    bedroom: 'Bedroom',
    garageDoor: 'Garage Door',
    yardLights: 'Yard Lights',
    doorbellCam: 'Doorbell Cam',
    sprinklers: 'Sprinklers',
    hvac: 'Air Cond.',
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0e1217]">
      {/* Isolated WebGL canvas mount */}
      <div ref={mountRef} className="absolute inset-0 cursor-grab active:cursor-grabbing" />

      {/* 3D projected interactive device pins (updated via refs with zero React per-frame rerenders) */}
      <div
        ref={markerLayerRef}
        className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
        aria-label="Interactive 3D smart home device markers"
      >
        {modelReady &&
          DEVICE_ORDER.map((id) => {
            const isOn = deviceStates[id];
            const isFocused = activeDeviceId === id;
            return (
              <button
                key={id}
                ref={(el) => {
                  markerNodesRef.current[id] = el;
                  if (el && !el.dataset.positioned) {
                    el.style.opacity = '0';
                  }
                }}
                type="button"
                onClick={() => {
                  onSelectDevice(id);
                  onToggleDevice(id);
                }}
                className={`pointer-events-auto absolute top-0 left-0 flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium tracking-tight whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-400 ${
                  isOn
                    ? 'bg-[#122626]/92 border-teal-400/70 text-teal-50 shadow-[0_6px_18px_rgba(0,0,0,0.45)]'
                    : 'bg-[#12161c]/88 border-white/15 text-slate-200 hover:border-white/35 hover:text-white shadow-[0_6px_18px_rgba(0,0,0,0.4)]'
                } ${isFocused ? 'ring-1 ring-teal-300/80' : ''}`}
              >
                <span>{markerLabels[id]}</span>
                <span className="text-[10px] font-mono tabular-nums opacity-75">
                  {id === 'frontDoorLock'
                    ? isOn
                      ? 'LOCKED'
                      : 'OPEN'
                    : id === 'garageDoor'
                      ? isOn
                        ? 'OPEN'
                        : 'SHUT'
                      : isOn
                        ? 'ON'
                        : 'OFF'}
                </span>
              </button>
            );
          })}
      </div>

      {/* Graceful fallback if WebGL fails */}
      {webglError && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0e1217]/95 p-6">
          <div className="max-w-md rounded-xl border border-white/10 bg-[#151a21] p-6 text-center">
            <h2 className="font-display text-lg font-semibold text-white">
              3D Viewport Unavailable
            </h2>
            <p className="mt-2 text-sm text-slate-300">{webglError}</p>
          </div>
        </div>
      )}
    </div>
  );
}
