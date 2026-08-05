import { useEffect, useRef } from 'react';
import {
  getHeightColorComponents,
  getHeightRange,
  getLegacyIsoBasis,
  getRenderablePoints,
  restoreMetricPoints,
} from '../lib/pointCloudGeometry';
import {
  POINT_CLOUD_BACKGROUND_BOTTOM,
  POINT_CLOUD_GRID_MAJOR,
  POINT_CLOUD_GRID_MINOR,
} from '../lib/pointCloudTheme';
import styles from '../styles/PointCloudViewer.module.css';

function fitHeightForPreset(preset, size, aspect) {
  if (preset === 'top') return Math.max(size[0], size[2] / aspect) * 1.22;
  if (preset === 'front') return Math.max(size[1], size[2] / aspect) * 1.28;
  if (preset === 'side') return Math.max(size[1], size[0] / aspect) * 1.28;
  return Math.max(size[1] + size[0] * 0.28, size[0] / aspect, size[2] / aspect) * 1.18;
}

function pointMaterial(THREE) {
  let spriteTexture;
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const context = canvas.getContext('2d');
    if (context) {
      const gradient = context.createRadialGradient(16, 16, 1, 16, 16, 16);
      gradient.addColorStop(0, 'rgba(255,255,255,1)');
      gradient.addColorStop(0.6, 'rgba(255,255,255,0.98)');
      gradient.addColorStop(0.78, 'rgba(13,35,46,0.92)');
      gradient.addColorStop(1, 'rgba(255,255,255,0)');
      context.fillStyle = gradient;
      context.fillRect(0, 0, 32, 32);
      spriteTexture = new THREE.CanvasTexture(canvas);
      spriteTexture.colorSpace = THREE.SRGBColorSpace;
    }
  }
  return new THREE.PointsMaterial({
    color: 0xffffff,
    size: 2.6,
    sizeAttenuation: false,
    vertexColors: true,
    map: spriteTexture,
    alphaTest: 0.08,
    transparent: true,
    opacity: 0.96,
    depthTest: true,
    depthWrite: true,
  });
}

function shadowMaterial(THREE) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 surfaceUv;
      void main() {
        surfaceUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 surfaceUv;
      void main() {
        vec2 centered = (surfaceUv - vec2(0.5)) * vec2(1.0, 1.5);
        float fade = 1.0 - smoothstep(0.08, 0.58, length(centered));
        gl_FragColor = vec4(0.0, 0.0, 0.0, fade * 0.34);
      }
    `,
  });
}

function presetDirection(THREE, preset, cameraSide = 'front') {
  // The sensor's longitudinal axis is ordered from the rear toward the cab
  // for the current lane feed. Start ISO at the cab-facing end; OrbitControls
  // still lets the operator inspect the opposite end interactively.
  const longitudinalSign = cameraSide === 'rear' ? 1 : -1;
  if (preset === 'top') return new THREE.Vector3(0.0001, 1, 0);
  if (preset === 'front') return new THREE.Vector3(longitudinalSign, 0.08, 0);
  if (preset === 'side') return new THREE.Vector3(0, 0.08, 1);
  return new THREE.Vector3(longitudinalSign * 1.18, 0.72, 1).normalize();
}

export function canUseWebGL() {
  if (typeof window === 'undefined' || typeof document === 'undefined' || !window.WebGLRenderingContext) return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl'));
  } catch {
    return false;
  }
}

export default function PointCloudThreeRenderer({
  points,
  hostRef,
  mode = 'measurement',
  preset = 'iso',
  cameraSide = 'rear',
  command,
  label = '',
  onReady,
  onUnavailable,
}) {
  const mountRef = useRef(null);
  const apiRef = useRef(null);
  const modeRef = useRef(mode);
  const presetRef = useRef(preset);
  const cameraSideRef = useRef(cameraSide);
  modeRef.current = mode;
  presetRef.current = preset;
  cameraSideRef.current = cameraSide;

  useEffect(() => {
    let cancelled = false;
    let cleanup = () => {};

    Promise.all([
      import('three'),
      import('three/examples/jsm/controls/OrbitControls.js'),
    ]).then(([THREE, controlsModule]) => {
      if (cancelled || !mountRef.current) return;
      const OrbitControls = controlsModule.OrbitControls;
      const mount = mountRef.current;
      const renderPoints = getRenderablePoints(points);
      const metricPoints = restoreMetricPoints(renderPoints);
      if (!metricPoints.length) {
        onUnavailable?.();
        return;
      }

      let disposed = false;
      let activeMode = modeRef.current;
      let activePreset = presetRef.current;
      let activeCameraSide = cameraSideRef.current;
      let camera;
      let controls;
      let controlsChangeHandler;
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(POINT_CLOUD_BACKGROUND_BOTTOM);
      const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' });
      // Keep the interactive viewport sharp while avoiding a second 2x/3x
      // framebuffer on high-DPI laptops. The point cloud itself is unchanged.
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.domElement.setAttribute('role', 'img');
      renderer.domElement.setAttribute('aria-label', label);
      renderer.domElement.className = styles.webglCanvas;
      mount.appendChild(renderer.domElement);

      const positions = new Float32Array(metricPoints.length * 3);
      const colors = new Float32Array(metricPoints.length * 3);
      const heightRange = getHeightRange(renderPoints);
      metricPoints.forEach((point, index) => {
        const offset = index * 3;
        positions[offset] = point[0];
        positions[offset + 1] = point[1];
        positions[offset + 2] = point[2];
        const ratio = Math.min(1, Math.max(0, (point[1] - heightRange.min) / heightRange.range));
        const color = getHeightColorComponents(ratio);
        colors[offset] = color[0] / 255;
        colors[offset + 1] = color[1] / 255;
        colors[offset + 2] = color[2] / 255;
      });

      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
      const material = pointMaterial(THREE);
      const cloud = new THREE.Points(geometry, material);
      scene.add(cloud);

      const box = geometry.boundingBox.clone();
      const boxSizeVector = box.getSize(new THREE.Vector3());
      const boxCenterVector = box.getCenter(new THREE.Vector3());
      const size = [boxSizeVector.x, boxSizeVector.y, boxSizeVector.z];
      const center = [boxCenterVector.x, boxCenterVector.y, boxCenterVector.z];
      const maxDimension = Math.max(...size, 1);
      const isoBasis = getLegacyIsoBasis();
      const isoScreenBounds = metricPoints.reduce((bounds, point) => {
        const x = point[0] * isoBasis.right[0] + point[1] * isoBasis.right[1] + point[2] * isoBasis.right[2];
        const y = point[0] * isoBasis.up[0] + point[1] * isoBasis.up[1] + point[2] * isoBasis.up[2];
        bounds.minX = Math.min(bounds.minX, x);
        bounds.maxX = Math.max(bounds.maxX, x);
        bounds.minY = Math.min(bounds.minY, y);
        bounds.maxY = Math.max(bounds.maxY, y);
        return bounds;
      }, { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity });
      const isoScreenSize = [
        Math.max(isoScreenBounds.maxX - isoScreenBounds.minX, 0.01),
        Math.max(isoScreenBounds.maxY - isoScreenBounds.minY, 0.01),
      ];

      const gridSize = Math.max(10, Math.ceil(Math.max(size[0], size[2]) * 1.45));
      const grid = new THREE.GridHelper(gridSize, Math.min(40, Math.max(12, Math.round(gridSize * 2))), POINT_CLOUD_GRID_MAJOR, POINT_CLOUD_GRID_MINOR);
      grid.position.set(center[0], box.min.y - 0.025, center[2]);
      grid.material.transparent = true;
      grid.material.opacity = 0.58;
      scene.add(grid);

      const boxHelper = new THREE.Box3Helper(box, new THREE.Color('#3bc9e8'));
      boxHelper.material.transparent = true;
      boxHelper.material.opacity = 0.64;
      scene.add(boxHelper);

      const axes = new THREE.AxesHelper(Math.max(1.2, maxDimension * 0.14));
      axes.position.set(box.min.x, box.min.y, box.min.z);
      scene.add(axes);

      const forwardArrow = new THREE.ArrowHelper(
        new THREE.Vector3(1, 0, 0),
        new THREE.Vector3(box.min.x, box.min.y + 0.04, center[2]),
        Math.max(1.5, size[0] * 0.22),
        '#f2b84b',
        Math.max(0.28, size[0] * 0.035),
        Math.max(0.16, size[0] * 0.022),
      );
      scene.add(forwardArrow);

      const shadowGeometry = new THREE.PlaneGeometry(Math.max(1, size[0] * 1.04), Math.max(1, size[2] * 1.18));
      const groundShadow = new THREE.Mesh(shadowGeometry, shadowMaterial(THREE));
      groundShadow.rotation.x = -Math.PI / 2;
      groundShadow.position.set(center[0], box.min.y - 0.012, center[2]);
      scene.add(groundShadow);

      let renderFrameId = 0;
      const render = () => {
        if (disposed || !camera || renderFrameId) return;
        renderFrameId = window.requestAnimationFrame(() => {
          renderFrameId = 0;
          if (!disposed && camera) renderer.render(scene, camera);
        });
      };

      function disposeControls() {
        if (!controls) return;
        if (controlsChangeHandler) controls.removeEventListener('change', controlsChangeHandler);
        controls.dispose();
        controls = null;
      }

      function configureControls() {
        disposeControls();
        controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = false;
        controls.screenSpacePanning = true;
        controls.rotateSpeed = 0.62;
        controls.panSpeed = 0.72;
        controls.zoomSpeed = 0.8;
        controls.target.set(center[0], center[1], center[2]);
        controlsChangeHandler = render;
        controls.addEventListener('change', controlsChangeHandler);
        controls.update();
      }

      function applyPreset(nextPreset = activePreset) {
        activePreset = nextPreset;
        const width = Math.max(1, mount.clientWidth);
        const height = Math.max(1, mount.clientHeight);
        const aspect = width / height;
        const direction = activePreset === 'iso'
          ? new THREE.Vector3(...isoBasis.view)
          : presetDirection(THREE, activePreset, activeCameraSide);
        if (activePreset === 'iso' && activeCameraSide === 'rear') direction.negate();
        const fitHeight = Math.max(0.1, activePreset === 'iso'
          ? Math.max(isoScreenSize[1], isoScreenSize[0] / aspect) * 1.18
          : fitHeightForPreset(activePreset, size, aspect));
        const target = new THREE.Vector3(center[0], center[1], center[2]);

        if (camera.isOrthographicCamera) {
          camera.left = -fitHeight * aspect / 2;
          camera.right = fitHeight * aspect / 2;
          camera.top = fitHeight / 2;
          camera.bottom = -fitHeight / 2;
          camera.near = 0.01;
          camera.far = maxDimension * 20 + 100;
          camera.zoom = 1;
          camera.position.copy(target).add(direction.multiplyScalar(maxDimension * 3 + 10));
        } else {
          const distance = Math.max(maxDimension * 1.35, (fitHeight / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.22);
          camera.aspect = aspect;
          camera.near = Math.max(0.01, distance / 500);
          camera.far = distance * 12 + maxDimension;
          camera.position.copy(target).add(direction.multiplyScalar(distance));
        }

        camera.up.set(0, 1, 0);
        if (activePreset === 'iso') camera.up.fromArray(isoBasis.up);
        if (activePreset === 'top') camera.up.set(1, 0, 0);
        camera.lookAt(target);
        camera.updateProjectionMatrix();
        if (controls) {
          controls.target.copy(target);
          controls.update();
        }
        render();
      }

      function setMode(nextMode) {
        activeMode = nextMode;
        const width = Math.max(1, mount.clientWidth);
        const height = Math.max(1, mount.clientHeight);
        if (activeMode === 'realistic') {
          camera = new THREE.PerspectiveCamera(26, width / height, 0.01, 1000);
          material.size = 3.5;
          groundShadow.visible = true;
          boxHelper.visible = false;
        } else {
          camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 1000);
          material.size = 3.0;
          groundShadow.visible = false;
          boxHelper.visible = true;
        }
        material.needsUpdate = true;
        configureControls();
        applyPreset(activePreset);
      }

      function setCameraSide(nextSide) {
        activeCameraSide = nextSide === 'rear' ? 'rear' : 'front';
        applyPreset(activePreset);
      }

      function zoomBy(factor) {
        if (camera.isOrthographicCamera) {
          camera.zoom = Math.min(8, Math.max(0.35, camera.zoom * factor));
          camera.updateProjectionMatrix();
        } else {
          const target = controls?.target || new THREE.Vector3(...center);
          camera.position.sub(target).multiplyScalar(1 / factor).add(target);
        }
        render();
      }

      function runCommand(type) {
        if (type === 'zoomIn') zoomBy(1.2);
        if (type === 'zoomOut') zoomBy(1 / 1.2);
        if (type === 'fit' || type === 'home') applyPreset(activePreset);
      }

      const resize = () => {
        const width = Math.max(1, mount.clientWidth);
        const height = Math.max(1, mount.clientHeight);
        renderer.setSize(width, height, false);
        if (!camera) return;
        if (camera.isPerspectiveCamera) camera.aspect = width / height;
        if (camera.isOrthographicCamera) {
          const aspect = width / height;
          const fitHeight = fitHeightForPreset(activePreset, size, aspect);
          camera.left = -fitHeight * aspect / 2;
          camera.right = fitHeight * aspect / 2;
          camera.top = fitHeight / 2;
          camera.bottom = -fitHeight / 2;
        }
        camera.updateProjectionMatrix();
        render();
      };

      const observer = new ResizeObserver(resize);
      observer.observe(mount);
      setMode(activeMode);
      resize();
      onReady?.();

      apiRef.current = {
        setMode,
        setCameraSide,
        setPreset: applyPreset,
        runCommand,
      };

      cleanup = () => {
        disposed = true;
        if (renderFrameId) window.cancelAnimationFrame(renderFrameId);
        apiRef.current = null;
        observer.disconnect();
        disposeControls();
        scene.remove(cloud, grid, boxHelper, axes, forwardArrow, groundShadow);
        geometry.dispose();
        material.dispose();
        material.map?.dispose();
        grid.geometry.dispose();
        grid.material.dispose();
        boxHelper.geometry.dispose();
        boxHelper.material.dispose();
        axes.geometry.dispose();
        axes.material.dispose();
        forwardArrow.line.geometry.dispose();
        forwardArrow.line.material.dispose();
        forwardArrow.cone.geometry.dispose();
        forwardArrow.cone.material.dispose();
        shadowGeometry.dispose();
        groundShadow.material.dispose();
        renderer.dispose();
        renderer.forceContextLoss?.();
        if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
      };
    }).catch(() => {
      if (!cancelled) onUnavailable?.();
    });

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [hostRef, label, onReady, onUnavailable, points]);

  useEffect(() => {
    apiRef.current?.setMode(mode);
  }, [mode]);

  useEffect(() => {
    apiRef.current?.setCameraSide(cameraSide);
  }, [cameraSide]);

  useEffect(() => {
    apiRef.current?.setPreset(preset);
  }, [preset]);

  useEffect(() => {
    if (command?.id) apiRef.current?.runCommand(command.type);
  }, [command]);

  return <div ref={mountRef} className={styles.webglLayer}/>;
}
