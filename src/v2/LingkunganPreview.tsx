import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  CAMERA_PRESETS,
  ENVIRONMENT_COLLECTION,
  LIGHTING_PRESETS,
  getEnvironment,
  getLighting,
} from './catalog';
import {
  BuiltEnvironment,
  applyLightingToScene,
  buildEnvironment,
  detectSoftwareWebGL,
} from './threeEnvironments';
import { CameraPresetId, EnvironmentId, LightingPresetId } from './types';

export const LingkunganPreview: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [envId, setEnvId] = useState<EnvironmentId>('kamar_tidur');
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('tiga_perempat');
  const [lightingId, setLightingId] = useState<LightingPresetId>('pagi');
  const [webglError, setWebglError] = useState<string | null>(null);

  const envDef = getEnvironment(envId);
  const lightingDef = getLighting(lightingId);

  const sceneRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    keyLight: THREE.DirectionalLight;
    hemiLight: THREE.HemisphereLight;
    currentEnv: BuiltEnvironment | null;
    maxAniso: number;
    targetPos: THREE.Vector3;
    targetLook: THREE.Vector3;
    targetFov: number;
    transitioning: boolean;
    requestRender: () => void;
    disposeAll: () => void;
  } | null>(null);

  // Initialize Three.js renderer once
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
      setWebglError('WebGL tidak tersedia di perangkat ini.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.88;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const rect = container.getBoundingClientRect();
    const w = Math.max(300, Math.round(rect.width));
    const h = Math.max(260, Math.round(rect.height));
    renderer.setSize(w, h);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.42;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(46, w / h, 0.1, 140);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.minDistance = 1.8;
    controls.maxDistance = 18;

    const keyLight = new THREE.DirectionalLight('#FFD9A8', 1.55);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(isSoftwareGl ? 1024 : 2048, isSoftwareGl ? 1024 : 2048);
    keyLight.shadow.radius = 3.5;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 36;
    const d = 10;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight('#8ABCE6', '#5F4B3B', 0.65);
    scene.add(hemiLight);

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    const clock = new THREE.Clock();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter?.(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        renderDirty = false;
        const dt = Math.min(0.05, clock.getDelta() || 0.016);
        const s = sceneRef.current;
        if (s && s.transitioning) {
          const lambda = 7.5;
          camera.position.x = THREE.MathUtils.damp(camera.position.x, s.targetPos.x, lambda, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, s.targetPos.y, lambda, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, s.targetPos.z, lambda, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, s.targetLook.x, lambda, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, s.targetLook.y, lambda, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, s.targetLook.z, lambda, dt);
          camera.fov = THREE.MathUtils.damp(camera.fov, s.targetFov, lambda, dt);
          camera.updateProjectionMatrix();

          if (
            camera.position.distanceTo(s.targetPos) < 0.025 &&
            controls.target.distanceTo(s.targetLook) < 0.025
          ) {
            camera.position.copy(s.targetPos);
            controls.target.copy(s.targetLook);
            s.transitioning = false;
          } else {
            renderDirty = true;
          }
        }
        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    controls.addEventListener('start', () => {
      if (sceneRef.current) sceneRef.current.transitioning = false;
    });
    controls.addEventListener('change', requestRender);

    const onResize = () => {
      const r = container.getBoundingClientRect();
      const nw = Math.max(260, Math.round(r.width));
      const nh = Math.max(240, Math.round(r.height));
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      requestRender();
    };
    window.addEventListener('resize', onResize);

    const onLost = (e: Event) => {
      e.preventDefault();
      setWebglError('Konteks 3D terputus sementara.');
    };
    renderer.domElement.addEventListener('webglcontextlost', onLost);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    sceneRef.current = {
      renderer,
      scene,
      camera,
      controls,
      keyLight,
      hemiLight,
      currentEnv: null,
      maxAniso,
      targetPos: new THREE.Vector3(),
      targetLook: new THREE.Vector3(),
      targetFov: 46,
      transitioning: false,
      requestRender,
      disposeAll: () => {
        window.removeEventListener('resize', onResize);
        renderer.domElement.removeEventListener('webglcontextlost', onLost);
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        controls.dispose();
        sceneRef.current?.currentEnv?.dispose();
        renderer.dispose();
      },
    };

    return () => {
      sceneRef.current?.disposeAll();
      sceneRef.current = null;
    };
  }, []);

  // Swap 3D environment cleanly
  useEffect(() => {
    const s = sceneRef.current;
    if (!s) return;
    if (s.currentEnv) {
      s.scene.remove(s.currentEnv.group);
      s.currentEnv.dispose();
    }
    const built = buildEnvironment(envId, s.maxAniso);
    s.scene.add(built.group);
    s.currentEnv = built;

    applyLightingToScene(s.scene, built, s.keyLight, s.hemiLight, lightingId);

    const preset = built.getCameraPreset(cameraPreset, false);
    s.camera.position.set(...preset.pos);
    s.controls.target.set(...preset.look);
    s.camera.fov = preset.fov;
    s.camera.updateProjectionMatrix();
    s.targetPos.set(...preset.pos);
    s.targetLook.set(...preset.look);
    s.targetFov = preset.fov;
    s.transitioning = false;
    s.requestRender();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [envId]);

  // Update lighting dynamically
  useEffect(() => {
    const s = sceneRef.current;
    if (!s || !s.currentEnv) return;
    applyLightingToScene(s.scene, s.currentEnv, s.keyLight, s.hemiLight, lightingId);
    s.requestRender();
  }, [lightingId]);

  // Smoothly move camera on preset change
  const applyCameraPreset = (presetId: CameraPresetId) => {
    setCameraPreset(presetId);
    const s = sceneRef.current;
    if (!s || !s.currentEnv) return;
    const preset = s.currentEnv.getCameraPreset(presetId, false);
    s.targetPos.set(...preset.pos);
    s.targetLook.set(...preset.look);
    s.targetFov = preset.fov;
    s.transitioning = true;
    s.requestRender();
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        {/* Live 3D Viewport — NO characters so environment & props can be inspected */}
        <div className="space-y-3">
          <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#141720]">
            {webglError ? (
              <div className="flex h-[360px] items-center justify-center p-6 text-center text-sm text-[#C7CBD6] sm:h-[460px] lg:h-[520px]">
                {webglError}
              </div>
            ) : (
              <div
                ref={mountRef}
                className="h-[360px] w-full cursor-grab active:cursor-grabbing sm:h-[460px] lg:h-[520px]"
              />
            )}
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#F4F3EE]">
                {envDef.code}. {envDef.label}
              </h2>
              <span className="text-xs text-[#9EA3B3]">
                Lingkungan 3D · Geser untuk putar kamera · {lightingDef.label}
              </span>
            </div>
            <p className="text-xs text-[#9EA3B3]">{envDef.description}</p>
          </div>
        </div>

        {/* Controls */}
        <div className="space-y-5 rounded-xl border border-white/10 bg-[#11131A] p-4 sm:p-5">
          {/* 5 Locations */}
          <div>
            <span className="mb-2 block text-xs font-semibold text-[#F4F3EE]">5 Lokasi Pengujian</span>
            <div className="space-y-1.5">
              {ENVIRONMENT_COLLECTION.map((env) => {
                const active = env.id === envId;
                return (
                  <button
                    key={env.id}
                    type="button"
                    onClick={() => {
                      setEnvId(env.id);
                      setCameraPreset(env.defaultCamera);
                    }}
                    className={`flex min-h-[42px] w-full items-center justify-between rounded-lg px-3 text-left text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[#F6C453] text-[#090A0F]'
                        : 'bg-white/5 text-[#C7CBD6] hover:bg-white/10 hover:text-[#F4F3EE]'
                    }`}
                  >
                    <span className="truncate">{env.label}</span>
                    <span className={`font-mono-tabular text-[11px] ${active ? 'text-[#090A0F]/70' : 'text-[#8E94A6]'}`}>
                      {env.code}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4 Lighting Time-of-Day */}
          <div className="border-t border-white/10 pt-4">
            <span className="mb-2 block text-xs font-semibold text-[#F4F3EE]">Pencahayaan</span>
            <div className="grid grid-cols-4 gap-1.5">
              {LIGHTING_PRESETS.map((lp) => (
                <button
                  key={lp.id}
                  type="button"
                  onClick={() => setLightingId(lp.id)}
                  className={`min-h-[38px] rounded-lg px-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    lightingId === lp.id
                      ? 'bg-[#F6C453] text-[#090A0F]'
                      : 'bg-white/5 text-[#C7CBD6] hover:bg-white/10'
                  }`}
                >
                  {lp.label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-[#8E94A6]">{lightingDef.description}</p>
          </div>

          {/* Camera Angles */}
          <div className="border-t border-white/10 pt-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#F4F3EE]">Sudut Kamera</span>
              <button
                type="button"
                onClick={() => applyCameraPreset(envDef.defaultCamera)}
                className="flex items-center gap-1 text-[11px] text-[#D6AE5A] hover:text-[#FFD36E]"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {CAMERA_PRESETS.map((cp) => (
                <button
                  key={cp.id}
                  type="button"
                  onClick={() => applyCameraPreset(cp.id)}
                  className={`min-h-[36px] rounded-lg px-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    cameraPreset === cp.id
                      ? 'bg-[#F6C453] text-[#090A0F]'
                      : 'bg-white/5 text-[#C7CBD6] hover:bg-white/10'
                  }`}
                >
                  {cp.label}
                </button>
              ))}
            </div>
          </div>

          {/* Props List */}
          <div className="border-t border-white/10 pt-4">
            <span className="mb-2 block text-xs font-semibold text-[#F4F3EE]">Properti di Ruangan</span>
            <p className="text-[11px] leading-relaxed text-[#9EA3B3]">
              {envDef.requiredProps.join(' · ')}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
