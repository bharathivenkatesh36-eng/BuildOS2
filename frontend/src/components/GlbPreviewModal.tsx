import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface GlbPreviewModalProps {
  open: boolean;
  onClose: () => void;
  projectName: string;
  glbBlob: Blob | null;
  loading?: boolean;
  error?: string | null;
  onDownload: (format: 'glb' | 'gltf' | 'obj') => Promise<void> | void;
}

export const GlbPreviewModal: React.FC<GlbPreviewModalProps> = ({
  open,
  onClose,
  projectName,
  glbBlob,
  loading = false,
  error = null,
  onDownload,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [meshCount, setMeshCount] = useState(0);
  const [parseError, setParseError] = useState<string | null>(null);
  const [downloadingFmt, setDownloadingFmt] = useState<'glb' | 'gltf' | 'obj' | null>(null);

  useEffect(() => {
    if (!open || !glbBlob || !hostRef.current) return;

    const container = hostRef.current;
    const width = Math.max(320, container.clientWidth || 640);
    const height = Math.max(260, container.clientHeight || 360);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#F3F0EA');

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 250);
    camera.position.set(14, 10, 16);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;

    const hemi = new THREE.HemisphereLight('#F7FAFF', '#CBBFA8', 1.15);
    scene.add(hemi);
    const dir = new THREE.DirectionalLight('#FFF7EC', 1.9);
    dir.position.set(18, 24, 14);
    scene.add(dir);
    const fill = new THREE.DirectionalLight('#DCE8F5', 0.7);
    fill.position.set(-14, 10, -12);
    scene.add(fill);

    const grid = new THREE.GridHelper(32, 32, '#C8C1B4', '#E5E0D6');
    scene.add(grid);

    let disposed = false;
    let rafId = 0;
    let loadedRoot: THREE.Object3D | null = null;

    setParseError(null);
    setMeshCount(0);

    glbBlob
      .arrayBuffer()
      .then((buf) => {
        if (disposed) return;
        const loader = new GLTFLoader();
        loader.parse(
          buf,
          '',
          (gltf) => {
            if (disposed) return;
            loadedRoot = gltf.scene;
            let count = 0;
            loadedRoot.traverse((obj) => {
              if (obj instanceof THREE.Mesh) count++;
            });
            setMeshCount(count);
            scene.add(loadedRoot);

            const box = new THREE.Box3().setFromObject(loadedRoot);
            if (!box.isEmpty()) {
              const center = new THREE.Vector3();
              const size = new THREE.Vector3();
              box.getCenter(center);
              box.getSize(size);
              const radius = Math.max(6, size.length() * 0.85);
              controls.target.copy(center);
              camera.position.set(
                center.x + radius * 0.9,
                center.y + radius * 0.6,
                center.z + radius * 0.95
              );
              controls.update();
            }
          },
          () => {
            if (!disposed) setParseError('Unable to parse exported .glb preview.');
          }
        );
      })
      .catch(() => {
        if (!disposed) setParseError('Unable to read generated .glb binary buffer.');
      });

    const animate = () => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || disposed) return;
      const w = Math.max(240, entry.contentRect.width);
      const h = Math.max(220, entry.contentRect.height);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      if (loadedRoot) {
        loadedRoot.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry?.dispose();
          }
        });
      }
      renderer.dispose();
      container.innerHTML = '';
    };
  }, [open, glbBlob]);

  if (!open) return null;

  const sizeLabel = glbBlob
    ? glbBlob.size >= 1024 * 1024
      ? `${(glbBlob.size / (1024 * 1024)).toFixed(2)} MB`
      : `${Math.max(1, Math.round(glbBlob.size / 1024))} KB`
    : '—';

  const triggerDownload = async (fmt: 'glb' | 'gltf' | 'obj') => {
    setDownloadingFmt(fmt);
    try {
      await onDownload(fmt);
    } finally {
      setDownloadingFmt(null);
    }
  };

  return (
    <div className="fixed inset-0 bg-deep-navy/70 z-50 flex items-center justify-center p-gutter-md">
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs w-full max-w-3xl overflow-hidden shadow-2xl">
        <div className="px-gutter-md py-gutter-sm bg-light-primary text-light-on-primary flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px] text-bronze-80">view_in_ar</span>
            <span className="font-label text-label-md uppercase">
              3D Export &amp; Built-In .GLB Viewer · {projectName}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close 3D export preview"
            className="text-warm-ivory hover:text-white cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="relative h-[340px] bg-light-surface-container-low border-b border-light-outline-variant">
          <div ref={hostRef} className="w-full h-full" />
          {(loading || error || parseError) && (
            <div className="absolute inset-0 flex items-center justify-center bg-light-surface-container-low/90 p-6 text-center">
              <p className="font-mono text-mono-sm text-deep-navy">
                {loading
                  ? 'Building binary .GLB package...'
                  : error || parseError}
              </p>
            </div>
          )}
          {!loading && !error && !parseError && glbBlob && (
            <div className="absolute top-2.5 left-2.5 px-2 py-1 bg-deep-navy/90 text-white rounded-xs font-mono text-[10px] uppercase pointer-events-none">
              LIVE GLTF VERIFICATION · {meshCount} MESHES · {sizeLabel} · DRAG TO ORBIT
            </div>
          )}
        </div>

        <div className="p-gutter-md bg-light-surface-container-low space-y-3">
          <div className="px-3 py-2 bg-white border border-bronze-80/40 rounded-xs flex items-start gap-2">
            <span className="material-symbols-outlined text-[16px] text-bronze-40 shrink-0 mt-0.5">
              info
            </span>
            <p className="font-body text-[11px] text-deep-navy leading-relaxed">
              <strong className="font-semibold">Windows 3D Viewer note:</strong> Windows&apos; built-in
              &ldquo;3D Viewer&rdquo; app often gets stuck on &ldquo;needs an update&rdquo; when opening{' '}
              <code>.glb</code> files. You can inspect the verified 3D model directly above, download{' '}
              <code>.OBJ</code> for CAD software (Blender, Rhino, SketchUp, AutoCAD), or open{' '}
              <code>.GLB</code> in Blender or a web glTF viewer.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] text-light-on-surface uppercase">
              FORMAT: BINARY GLTF 2.0 / WAVEFRONT OBJ · SIZE {sizeLabel}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={loading || downloadingFmt !== null}
                onClick={() => void triggerDownload('obj')}
                className="px-3 py-1.5 bg-white border border-light-outline-variant text-deep-navy hover:bg-light-surface-container-high rounded-xs font-label text-label-sm uppercase cursor-pointer disabled:opacity-50"
              >
                {downloadingFmt === 'obj' ? 'Exporting...' : 'Download .OBJ'}
              </button>
              <button
                type="button"
                disabled={loading || downloadingFmt !== null}
                onClick={() => void triggerDownload('gltf')}
                className="px-3 py-1.5 bg-white border border-light-outline-variant text-deep-navy hover:bg-light-surface-container-high rounded-xs font-label text-label-sm uppercase cursor-pointer disabled:opacity-50"
              >
                {downloadingFmt === 'gltf' ? 'Exporting...' : 'Download .GLTF'}
              </button>
              <button
                type="button"
                disabled={loading || downloadingFmt !== null}
                onClick={() => void triggerDownload('glb')}
                className="px-4 py-1.5 bg-deep-navy text-white hover:bg-navy-20 rounded-xs font-label text-label-sm uppercase cursor-pointer disabled:opacity-50"
              >
                {downloadingFmt === 'glb' ? 'Exporting...' : 'Download .GLB'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
