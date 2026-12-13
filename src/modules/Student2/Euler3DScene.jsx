import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import ChartBox from '../../components/platform/ChartBox.jsx';
import { computeEuler, formatComplex } from './eulerMath.js';

// Pre-allocated scratch helpers (zero GC inside animation loop)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vDir = new THREE.Vector3();
const _vUp = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();

const HELIX_TUBULAR_PER_REV = 180;
const TUBE_RADIAL_SEGS = 10;

function createAxisLabelSprite(text, color = '#0F0F0D', fontSize = 30, canvasWidth = 280) {
  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth;
  canvas.height = 68;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = `500 ${fontSize}px "Inter", system-ui, sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set((canvasWidth / 280) * 0.96, 0.23, 1);
  return sprite;
}

function disposeObjectTree(root) {
  root.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (m.map) m.map.dispose();
        m.dispose();
      });
    }
  });
}

/**
 * Interactive 3D visualization of Euler's Formula & the Complex Exponential Helix:
 * e^(jθ) = cos(θ) + j·sin(θ), x(θ)=cos(θ), y(θ)=sin(θ), z(θ)=θ.
 */
export default function Euler3DScene({
  angleDeg = 45,
  revolutions = 1,
  cameraView = 'isometric',
  onCameraViewChange,
  projectionMode = 'perspective',
  onProjectionModeChange,
}) {
  const mountRef = useRef(null);
  const rendererRef = useRef(null);
  const sceneRef = useRef(null);
  const perspCamRef = useRef(null);
  const orthoCamRef = useRef(null);
  const activeCamRef = useRef(null);
  const controlsRef = useRef(null);
  const animFrameIdRef = useRef(null);
  const cameraTransitionRef = useRef(null);
  const orthoHalfHeightRef = useRef(1.65);

  // Refs synced from React props without rebuilding the WebGL scene
  const targetAngleRef = useRef(angleDeg);
  const revolutionsRef = useRef(revolutions);
  const projectionModeRef = useRef(projectionMode);

  const [localProj, setLocalProj] = useState(projectionMode);

  useEffect(() => {
    targetAngleRef.current = angleDeg;
  }, [angleDeg]);

  useEffect(() => {
    setLocalProj(projectionMode);
    projectionModeRef.current = projectionMode;
  }, [projectionMode]);

  const spanZ = revolutions * Math.PI * 2;
  const centerZ = spanZ * 0.5;

  const getPresetPose = useCallback((preset, revCount) => {
    const totalZ = revCount * Math.PI * 2;
    const midZ = totalZ * 0.5;
    const distScale = 1 + (revCount - 1) * 0.52;

    const targetPos = new THREE.Vector3();
    const targetLook = new THREE.Vector3(0, 0, midZ);
    const targetUp = new THREE.Vector3(0, 1, 0);

    switch (preset) {
      case 'circle':
        targetPos.set(0, 0, -3.2 * distScale);
        targetLook.set(0, 0, Math.min(0.6, midZ * 0.2));
        break;
      case 'back':
        targetPos.set(0, 0, totalZ + 3.4 * distScale);
        break;
      case 'cosine':
        targetPos.set(0, 4.6 * distScale, midZ);
        targetUp.set(0, 0, -1);
        break;
      case 'bottom':
        targetPos.set(0, -4.6 * distScale, midZ);
        targetUp.set(0, 0, 1);
        break;
      case 'sine':
        targetPos.set(4.6 * distScale, 0, midZ);
        break;
      case 'left':
        targetPos.set(-4.6 * distScale, 0, midZ);
        break;
      case 'isometric':
      default:
        targetPos.set(2.75 * distScale, 1.85 * distScale, -0.9 - (revCount - 1) * 0.85);
        break;
    }

    return { targetPos, targetLook, targetUp };
  }, []);

  const setCameraPreset = useCallback(
    (preset) => {
      if (!controlsRef.current || !activeCamRef.current) return;
      const pose = getPresetPose(preset, revolutionsRef.current);
      cameraTransitionRef.current = pose;
    },
    [getPresetPose]
  );

  useEffect(() => {
    if (cameraView && cameraView !== 'custom') {
      setCameraPreset(cameraView);
    }
  }, [cameraView, setCameraPreset]);

  const handleResetCamera = useCallback(() => {
    if (onCameraViewChange) {
      onCameraViewChange('isometric');
    }
    setCameraPreset('isometric');
  }, [onCameraViewChange, setCameraPreset]);

  const handleZoomCamera = useCallback((factor) => {
    const cam = activeCamRef.current;
    const controls = controlsRef.current;
    if (!cam || !controls) return;
    if (cam.isOrthographicCamera) {
      cam.zoom = Math.max(0.35, Math.min(6, cam.zoom * factor));
      cam.updateProjectionMatrix();
    } else {
      _vDir.copy(cam.position).sub(controls.target);
      const dist = _vDir.length();
      const nextDist = Math.max(1.1, Math.min(28, dist / factor));
      _vDir.normalize().multiplyScalar(nextDist);
      cam.position.copy(controls.target).add(_vDir);
      cam.updateProjectionMatrix();
    }
    controls.update();
  }, []);

  const applyProjectionMode = useCallback((mode) => {
    const persp = perspCamRef.current;
    const ortho = orthoCamRef.current;
    const controls = controlsRef.current;
    const container = mountRef.current;
    if (!persp || !ortho || !controls || !container) return;

    const w = container.clientWidth || 720;
    const h = container.clientHeight || 400;
    const aspect = w / h;

    if (mode === 'orthographic' && activeCamRef.current !== ortho) {
      const dist = persp.position.distanceTo(controls.target);
      const halfH = Math.max(1.4, Math.tan(THREE.MathUtils.degToRad(persp.fov / 2)) * dist);
      orthoHalfHeightRef.current = halfH;
      ortho.left = -halfH * aspect;
      ortho.right = halfH * aspect;
      ortho.top = halfH;
      ortho.bottom = -halfH;
      ortho.zoom = 1;
      ortho.position.copy(persp.position);
      ortho.up.copy(persp.up);
      ortho.updateProjectionMatrix();

      activeCamRef.current = ortho;
      controls.object = ortho;
      controls.minZoom = 0.25;
      controls.maxZoom = 8.0;
      controls.update();
    } else if (mode === 'perspective' && activeCamRef.current !== persp) {
      const effectiveHalfH = orthoHalfHeightRef.current / Math.max(0.25, ortho.zoom);
      const dist = effectiveHalfH / Math.tan(THREE.MathUtils.degToRad(persp.fov / 2));
      _vDir.copy(ortho.position).sub(controls.target).normalize();
      if (_vDir.lengthSq() < 1e-6) _vDir.set(0.6, 0.4, -0.7).normalize();
      persp.position.copy(controls.target).addScaledVector(_vDir, dist);
      persp.up.copy(ortho.up);
      persp.aspect = aspect;
      persp.updateProjectionMatrix();

      activeCamRef.current = persp;
      controls.object = persp;
      controls.update();
    }
  }, []);

  useEffect(() => {
    applyProjectionMode(localProj);
  }, [localProj, applyProjectionMode]);

  const handleToggleProjection = useCallback(() => {
    const next = localProj === 'perspective' ? 'orthographic' : 'perspective';
    setLocalProj(next);
    projectionModeRef.current = next;
    if (onProjectionModeChange) onProjectionModeChange(next);
  }, [localProj, onProjectionModeChange]);

  // Ref for rebuilding revolution-dependent static geometry without recreating WebGL context
  const staticSceneBuilderRef = useRef(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    const isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 400;
    const aspect = width / height;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const perspCam = new THREE.PerspectiveCamera(34, aspect, 0.1, 140);
    const initialPose = getPresetPose('isometric', revolutionsRef.current);
    perspCam.position.copy(initialPose.targetPos);
    perspCamRef.current = perspCam;

    const halfH = 1.65;
    orthoHalfHeightRef.current = halfH;
    const orthoCam = new THREE.OrthographicCamera(
      -halfH * aspect,
      halfH * aspect,
      halfH,
      -halfH,
      0.1,
      140
    );
    orthoCam.position.copy(initialPose.targetPos);
    orthoCamRef.current = orthoCam;

    const startCam = projectionModeRef.current === 'orthographic' ? orthoCam : perspCam;
    activeCamRef.current = startCam;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: true,
      preserveDrawingBuffer: true,
    });
    renderer.setClearColor(0x000000, 0);
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Procedural studio reflection environment for crisp PBR surfaces
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const controls = new OrbitControls(startCam, renderer.domElement);
    controls.target.copy(initialPose.targetLook);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minPolarAngle = 0.001;
    controls.maxPolarAngle = Math.PI - 0.001;
    controls.enableZoom = true;
    controls.minDistance = 0.8;
    controls.maxDistance = 48.0;
    controls.enablePan = true;
    controls.screenSpacePanning = true;
    controls.rotateSpeed = 0.85;
    controls.zoomSpeed = 1.05;
    controls.panSpeed = 0.85;
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    controls.update();
    controlsRef.current = controls;

    controls.addEventListener('start', () => {
      cameraTransitionRef.current = null;
    });

    // Warm/cool 3-point studio lighting rig
    const hemiLight = new THREE.HemisphereLight(0xfef9f3, 0xd4c8bc, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.35);
    keyLight.position.set(6, 9, 4);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 0.65);
    rimLight.position.set(-6, 4, -5);
    scene.add(rimLight);

    // Group holding revolution-dependent static axes, planes, guides, and progressive tubes
    const staticGroup = new THREE.Group();
    scene.add(staticGroup);

    // Group holding per-frame animated elements (moving helix point, radius vector, slice ring, projections)
    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);

    // Dynamic moving meshes (created once, updated in-place every frame)
    // 1. Moving point on the 3D helix: (cos θ, sin θ, θ)
    const helixPointGroup = new THREE.Group();
    const helixPointCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.082, 24, 24),
      new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        emissive: 0x0284c7,
        emissiveIntensity: 0.25,
        roughness: 0.22,
        metalness: 0.15,
      })
    );
    const helixPointHalo = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 20, 20),
      new THREE.MeshBasicMaterial({
        color: 0x0284c7,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      })
    );
    helixPointGroup.add(helixPointCore, helixPointHalo);
    dynamicGroup.add(helixPointGroup);

    // Central Z-axis hub dot at (0, 0, θ)
    const axisHubDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.042, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 })
    );
    dynamicGroup.add(axisHubDot);

    // Radius vector shaft + arrowhead from (0, 0, θ) to (cos θ, sin θ, θ)
    const vectorGroup = new THREE.Group();
    const vectorShaftMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      emissive: 0x0284c7,
      emissiveIntensity: 0.18,
      roughness: 0.3,
      metalness: 0.2,
    });
    const vectorShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 1, 14),
      vectorShaftMat
    );
    const vectorHead = new THREE.Mesh(
      new THREE.ConeGeometry(0.056, 0.15, 16),
      vectorShaftMat
    );
    vectorGroup.add(vectorShaft, vectorHead);
    dynamicGroup.add(vectorGroup);

    // Moving unit circle slice ring at z = θ
    const sliceRingPts = [];
    for (let i = 0; i <= 72; i++) {
      const p = (i / 72) * Math.PI * 2;
      sliceRingPts.push(new THREE.Vector3(Math.cos(p), Math.sin(p), 0));
    }
    const sliceRing = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(sliceRingPts),
      new THREE.LineBasicMaterial({ color: 0x0284c7, transparent: true, opacity: 0.28 })
    );
    dynamicGroup.add(sliceRing);

    // Angle arc at z = θ (pre-allocated 48 vertices)
    const ARC_SEGS = 48;
    const angleArcPos = new Float32Array((ARC_SEGS + 1) * 3);
    const angleArcGeom = new THREE.BufferGeometry();
    angleArcGeom.setAttribute('position', new THREE.BufferAttribute(angleArcPos, 3));
    const angleArcLine = new THREE.Line(
      angleArcGeom,
      new THREE.LineBasicMaterial({ color: 0x0284c7, transparent: true, opacity: 0.92 })
    );
    dynamicGroup.add(angleArcLine);

    // Angle sector wedge at z = θ (pre-allocated triangle fan)
    const sectorPos = new Float32Array(ARC_SEGS * 3 * 3);
    const sectorGeom = new THREE.BufferGeometry();
    sectorGeom.setAttribute('position', new THREE.BufferAttribute(sectorPos, 3));
    const angleSectorMesh = new THREE.Mesh(
      sectorGeom,
      new THREE.MeshBasicMaterial({
        color: 0x0284c7,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    dynamicGroup.add(angleSectorMesh);

    // Cosine marker on XZ plane (cos θ, 0, θ) & Sine marker on YZ plane (0, sin θ, θ)
    const markerGeom = new THREE.SphereGeometry(0.068, 20, 20);
    const markerCos = new THREE.Mesh(
      markerGeom,
      new THREE.MeshStandardMaterial({
        color: 0x7c3aed,
        emissive: 0x7c3aed,
        emissiveIntensity: 0.3,
        roughness: 0.25,
      })
    );
    const markerSin = new THREE.Mesh(
      markerGeom,
      new THREE.MeshStandardMaterial({
        color: 0x0d9488,
        emissive: 0x0d9488,
        emissiveIntensity: 0.3,
        roughness: 0.25,
      })
    );
    dynamicGroup.add(markerCos, markerSin);

    // Real & Imaginary axis component bars at z = θ
    const xBarAttr = new THREE.BufferAttribute(new Float32Array(6), 3);
    const xBarGeom = new THREE.BufferGeometry();
    xBarGeom.setAttribute('position', xBarAttr);
    const xBar = new THREE.Line(xBarGeom, new THREE.LineBasicMaterial({ color: 0x7c3aed }));

    const yBarAttr = new THREE.BufferAttribute(new Float32Array(6), 3);
    const yBarGeom = new THREE.BufferGeometry();
    yBarGeom.setAttribute('position', yBarAttr);
    const yBar = new THREE.Line(yBarGeom, new THREE.LineBasicMaterial({ color: 0x0d9488 }));
    dynamicGroup.add(xBar, yBar);

    // Thin dashed projection lines from helix point (cos θ, sin θ, θ) to XZ and YZ planes
    const makeDashedLine = (color, opacity = 0.85) => {
      const attr = new THREE.BufferAttribute(new Float32Array(6), 3);
      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', attr);
      const mat = new THREE.LineDashedMaterial({
        color,
        dashSize: 0.08,
        gapSize: 0.05,
        transparent: true,
        opacity,
      });
      const line = new THREE.Line(geom, mat);
      return { line, attr, geom };
    };

    const projToCosXZ = makeDashedLine(0x7c3aed, 0.88);
    const projToSinYZ = makeDashedLine(0x0d9488, 0.88);
    const projToPlaneXY = makeDashedLine(0x64748b, 0.35);
    dynamicGroup.add(projToCosXZ.line, projToSinYZ.line, projToPlaneXY.line);

    // Reference dot on z=0 Complex Plane
    const planeRefDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.044, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0x0284c7, transparent: true, opacity: 0.65 })
    );
    dynamicGroup.add(planeRefDot);

    // Progressive tubes refs (rebuilt only when `revolutions` changes)
    const progressiveRefs = {
      helixMesh: null,
      helixMaxIdx: 0,
      cosMesh: null,
      cosMaxIdx: 0,
      sinMesh: null,
      sinMaxIdx: 0,
      totalSegs: HELIX_TUBULAR_PER_REV,
      totalSpanZ: Math.PI * 2,
    };

    const buildStaticForRevolutions = (revCount) => {
      disposeObjectTree(staticGroup);
      staticGroup.clear();

      const totalSpanZ = revCount * Math.PI * 2;
      const totalSegs = HELIX_TUBULAR_PER_REV * revCount;
      progressiveRefs.totalSegs = totalSegs;
      progressiveRefs.totalSpanZ = totalSpanZ;

      // Axes lines (#64748B)
      const axisMat = new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.92 });
      staticGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(-1.45, 0, 0),
            new THREE.Vector3(1.62, 0, 0),
          ]),
          axisMat
        ),
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(0, -1.45, 0),
            new THREE.Vector3(0, 1.62, 0),
          ]),
          axisMat
        ),
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(0, 0, -0.35),
            new THREE.Vector3(0, 0, totalSpanZ + 0.85),
          ]),
          axisMat
        )
      );

      // Axis arrowheads
      const coneGeom = new THREE.ConeGeometry(0.042, 0.13, 16);
      const coneX = new THREE.Mesh(coneGeom, new THREE.MeshBasicMaterial({ color: 0x7c3aed }));
      coneX.position.set(1.62, 0, 0);
      coneX.rotation.z = -Math.PI / 2;

      const coneY = new THREE.Mesh(coneGeom, new THREE.MeshBasicMaterial({ color: 0x0d9488 }));
      coneY.position.set(0, 1.62, 0);

      const coneZ = new THREE.Mesh(coneGeom, new THREE.MeshBasicMaterial({ color: 0x64748b }));
      coneZ.position.set(0, 0, totalSpanZ + 0.85);
      coneZ.rotation.x = Math.PI / 2;
      staticGroup.add(coneX, coneY, coneZ);

      // Axis ticks
      const tickMat = new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.8 });
      const addTick = (p1, p2) => {
        staticGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([p1, p2]), tickMat));
      };
      addTick(new THREE.Vector3(1, -0.06, 0), new THREE.Vector3(1, 0.06, 0));
      addTick(new THREE.Vector3(-1, -0.06, 0), new THREE.Vector3(-1, 0.06, 0));
      addTick(new THREE.Vector3(-0.06, 1, 0), new THREE.Vector3(0.06, 1, 0));
      addTick(new THREE.Vector3(-0.06, -1, 0), new THREE.Vector3(0.06, -1, 0));

      for (let r = 1; r <= revCount * 4; r++) {
        const tz = (r * Math.PI) / 2;
        const tickLen = r % 2 === 0 ? 0.07 : 0.045;
        addTick(new THREE.Vector3(-tickLen, 0, tz), new THREE.Vector3(tickLen, 0, tz));
        addTick(new THREE.Vector3(0, -tickLen, tz), new THREE.Vector3(0, tickLen, tz));
        if (r % 2 === 0) {
          const piMult = r / 2;
          const lbl = piMult === 1 ? 'π' : `${piMult}π`;
          const s = createAxisLabelSprite(lbl, '#0F172A', 28, 128);
          s.scale.set(0.45, 0.19, 1);
          s.position.set(-0.22, -0.16, tz);
          staticGroup.add(s);
        }
      }

      // Main Axis Labels
      const lblX = createAxisLabelSprite('X: Re (cos θ)', '#7C3AED', 30, 300);
      lblX.position.set(1.98, 0, 0);
      const lblY = createAxisLabelSprite('Y: Im (sin θ)', '#0D9488', 30, 300);
      lblY.position.set(0, 1.88, 0);
      const lblZ = createAxisLabelSprite('Z: θ', '#0F172A', 32, 180);
      lblZ.scale.set(0.62, 0.22, 1);
      lblZ.position.set(0, 0, totalSpanZ + 1.12);
      staticGroup.add(lblX, lblY, lblZ);

      // Subtle translucent XZ (Cosine) and YZ (Sine) projection planes
      const xzPlaneGeom = new THREE.PlaneGeometry(2.2, totalSpanZ);
      xzPlaneGeom.rotateX(-Math.PI / 2);
      const xzPlane = new THREE.Mesh(
        xzPlaneGeom,
        new THREE.MeshBasicMaterial({
          color: 0x7c3aed,
          transparent: true,
          opacity: 0.04,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      xzPlane.position.set(0, 0, totalSpanZ * 0.5);
      staticGroup.add(xzPlane);

      const yzPlaneGeom = new THREE.PlaneGeometry(totalSpanZ, 2.2);
      yzPlaneGeom.rotateY(Math.PI / 2);
      const yzPlane = new THREE.Mesh(
        yzPlaneGeom,
        new THREE.MeshBasicMaterial({
          color: 0x0d9488,
          transparent: true,
          opacity: 0.04,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      yzPlane.position.set(0, 0, totalSpanZ * 0.5);
      staticGroup.add(yzPlane);

      // Plane boundary hairlines at ±1
      const xzBoundMat = new THREE.LineBasicMaterial({ color: 0x7c3aed, transparent: true, opacity: 0.24 });
      const yzBoundMat = new THREE.LineBasicMaterial({ color: 0x0d9488, transparent: true, opacity: 0.24 });
      [-1, 1].forEach((s) => {
        staticGroup.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([
              new THREE.Vector3(s, 0, 0),
              new THREE.Vector3(s, 0, totalSpanZ),
            ]),
            xzBoundMat
          ),
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([
              new THREE.Vector3(0, s, 0),
              new THREE.Vector3(0, s, totalSpanZ),
            ]),
            yzBoundMat
          )
        );
      });

      // Unit Circle at z = 0
      const circlePts = [];
      for (let i = 0; i <= 128; i++) {
        const phi = (i / 128) * Math.PI * 2;
        circlePts.push(new THREE.Vector3(Math.cos(phi), Math.sin(phi), 0));
      }
      const circleCurve = new THREE.CatmullRomCurve3(circlePts, true);
      staticGroup.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(circleCurve, 128, 0.017, 8, true),
          new THREE.MeshStandardMaterial({
            color: 0x64748b,
            roughness: 0.45,
            metalness: 0.1,
            transparent: true,
            opacity: 0.8,
          })
        ),
        new THREE.Mesh(
          new THREE.CircleGeometry(1.0, 64),
          new THREE.MeshBasicMaterial({
            color: 0x0284c7,
            transparent: true,
            opacity: 0.04,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        )
      );

      // Parametric points for Helix, Cosine (XZ), and Sine (YZ)
      const helixPts = [];
      const cosPts = [];
      const sinPts = [];
      const sampleCount = 160 * revCount;
      for (let i = 0; i <= sampleCount; i++) {
        const t = (i / sampleCount) * totalSpanZ;
        const c = Math.cos(t);
        const s = Math.sin(t);
        helixPts.push(new THREE.Vector3(c, s, t));
        cosPts.push(new THREE.Vector3(c, 0, t));
        sinPts.push(new THREE.Vector3(0, s, t));
      }

      const helixCurve = new THREE.CatmullRomCurve3(helixPts);
      const cosCurve = new THREE.CatmullRomCurve3(cosPts);
      const sinCurve = new THREE.CatmullRomCurve3(sinPts);

      // Upcoming / full guide curves (faint)
      staticGroup.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(helixCurve, totalSegs, 0.012, 6, false),
          new THREE.MeshBasicMaterial({ color: 0x0284c7, transparent: true, opacity: 0.25, depthWrite: false })
        ),
        new THREE.Mesh(
          new THREE.TubeGeometry(cosCurve, totalSegs, 0.01, 6, false),
          new THREE.MeshBasicMaterial({ color: 0x7c3aed, transparent: true, opacity: 0.25, depthWrite: false })
        ),
        new THREE.Mesh(
          new THREE.TubeGeometry(sinCurve, totalSegs, 0.01, 6, false),
          new THREE.MeshBasicMaterial({ color: 0x0d9488, transparent: true, opacity: 0.25, depthWrite: false })
        )
      );

      // Completed progressive tubes (pre-built, drawn via setDrawRange at 0 GC!)
      const helixProgGeom = new THREE.TubeGeometry(helixCurve, totalSegs, 0.032, TUBE_RADIAL_SEGS, false);
      const helixProgMesh = new THREE.Mesh(
        helixProgGeom,
        new THREE.MeshStandardMaterial({
          color: 0x0284c7,
          emissive: 0x0284c7,
          emissiveIntensity: 0.18,
          roughness: 0.25,
          metalness: 0.15,
        })
      );
      staticGroup.add(helixProgMesh);

      const cosProgGeom = new THREE.TubeGeometry(cosCurve, totalSegs, 0.022, TUBE_RADIAL_SEGS, false);
      const cosProgMesh = new THREE.Mesh(
        cosProgGeom,
        new THREE.MeshStandardMaterial({
          color: 0x7c3aed,
          emissive: 0x7c3aed,
          emissiveIntensity: 0.2,
          roughness: 0.28,
          metalness: 0.12,
        })
      );
      staticGroup.add(cosProgMesh);

      const sinProgGeom = new THREE.TubeGeometry(sinCurve, totalSegs, 0.022, TUBE_RADIAL_SEGS, false);
      const sinProgMesh = new THREE.Mesh(
        sinProgGeom,
        new THREE.MeshStandardMaterial({
          color: 0x0d9488,
          emissive: 0x0d9488,
          emissiveIntensity: 0.2,
          roughness: 0.28,
          metalness: 0.12,
        })
      );
      staticGroup.add(sinProgMesh);

      progressiveRefs.helixMesh = helixProgMesh;
      progressiveRefs.helixMaxIdx = helixProgGeom.index ? helixProgGeom.index.count : 0;
      progressiveRefs.cosMesh = cosProgMesh;
      progressiveRefs.cosMaxIdx = cosProgGeom.index ? cosProgGeom.index.count : 0;
      progressiveRefs.sinMesh = sinProgMesh;
      progressiveRefs.sinMaxIdx = sinProgGeom.index ? sinProgGeom.index.count : 0;
    };

    staticSceneBuilderRef.current = buildStaticForRevolutions;
    buildStaticForRevolutions(revolutionsRef.current);

    const updateDynamicElements = (deg) => {
      const totalSpanZ = progressiveRefs.totalSpanZ;
      const clampedRad = Math.max(0, Math.min(totalSpanZ, (deg * Math.PI) / 180));
      const cosVal = Math.cos(clampedRad);
      const sinVal = Math.sin(clampedRad);
      const zPos = clampedRad;

      // Moving point on the 3D helix
      helixPointGroup.position.set(cosVal, sinVal, zPos);
      axisHubDot.position.set(0, 0, zPos);
      sliceRing.position.set(0, 0, zPos);
      planeRefDot.position.set(cosVal, sinVal, 0);

      // Radius vector from (0, 0, zPos) to (cos θ, sin θ, zPos)
      const headLen = 0.15;
      const shaftLen = Math.max(0.01, 1.0 - headLen);
      _vA.set(0, 0, zPos);
      _vB.set(cosVal, sinVal, zPos);
      _vDir.copy(_vB).sub(_vA).normalize();
      _quat.setFromUnitVectors(_vUp, _vDir);

      vectorShaft.scale.set(1, shaftLen, 1);
      vectorShaft.position.copy(_vA).addScaledVector(_vDir, shaftLen * 0.5);
      vectorShaft.quaternion.copy(_quat);

      vectorHead.position.copy(_vA).addScaledVector(_vDir, shaftLen + headLen * 0.5);
      vectorHead.quaternion.copy(_quat);

      // Angle arc & sector at z = zPos (modulo 2π so full revolutions stay clean)
      const twoPi = Math.PI * 2;
      const modRad = clampedRad % twoPi;
      const isExactFullTurn =
        clampedRad > 0.05 &&
        Math.abs(clampedRad / twoPi - Math.round(clampedRad / twoPi)) < 0.002;
      const displayRad = isExactFullTurn ? twoPi : modRad;
      const arcR = 0.34;
      const activeArcSteps = displayRad > 0.02 ? Math.max(2, Math.round((displayRad / twoPi) * ARC_SEGS)) : 0;

      if (activeArcSteps >= 2) {
        for (let i = 0; i <= activeArcSteps; i++) {
          const phi = (i / activeArcSteps) * displayRad;
          const ax = Math.cos(phi) * arcR;
          const ay = Math.sin(phi) * arcR;
          angleArcPos[i * 3] = ax;
          angleArcPos[i * 3 + 1] = ay;
          angleArcPos[i * 3 + 2] = zPos;

          if (i < activeArcSteps) {
            const nextPhi = ((i + 1) / activeArcSteps) * displayRad;
            const bx = Math.cos(nextPhi) * arcR;
            const by = Math.sin(nextPhi) * arcR;
            const base = i * 9;
            sectorPos[base] = 0;
            sectorPos[base + 1] = 0;
            sectorPos[base + 2] = zPos;
            sectorPos[base + 3] = ax;
            sectorPos[base + 4] = ay;
            sectorPos[base + 5] = zPos;
            sectorPos[base + 6] = bx;
            sectorPos[base + 7] = by;
            sectorPos[base + 8] = zPos;
          }
        }
        angleArcGeom.attributes.position.needsUpdate = true;
        angleArcGeom.setDrawRange(0, activeArcSteps + 1);
        angleArcLine.visible = true;

        sectorGeom.attributes.position.needsUpdate = true;
        sectorGeom.setDrawRange(0, activeArcSteps * 3);
        angleSectorMesh.visible = true;
      } else {
        angleArcLine.visible = false;
        angleSectorMesh.visible = false;
      }

      // Projection markers on XZ and YZ planes
      markerCos.position.set(cosVal, 0, zPos);
      markerSin.position.set(0, sinVal, zPos);

      // Component legs at z = zPos
      xBarAttr.setXYZ(0, 0, 0, zPos);
      xBarAttr.setXYZ(1, cosVal, 0, zPos);
      xBarAttr.needsUpdate = true;

      yBarAttr.setXYZ(0, 0, 0, zPos);
      yBarAttr.setXYZ(1, 0, sinVal, zPos);
      yBarAttr.needsUpdate = true;

      // Dashed projections from helix point (cos θ, sin θ, θ) to XZ & YZ planes & z=0 reference
      projToCosXZ.attr.setXYZ(0, cosVal, sinVal, zPos);
      projToCosXZ.attr.setXYZ(1, cosVal, 0, zPos);
      projToCosXZ.attr.needsUpdate = true;
      projToCosXZ.line.computeLineDistances();

      projToSinYZ.attr.setXYZ(0, cosVal, sinVal, zPos);
      projToSinYZ.attr.setXYZ(1, 0, sinVal, zPos);
      projToSinYZ.attr.needsUpdate = true;
      projToSinYZ.line.computeLineDistances();

      projToPlaneXY.attr.setXYZ(0, cosVal, sinVal, zPos);
      projToPlaneXY.attr.setXYZ(1, cosVal, sinVal, 0);
      projToPlaneXY.attr.needsUpdate = true;
      projToPlaneXY.line.computeLineDistances();

      // Update progressive draw ranges (zero allocation!)
      const frac = totalSpanZ > 0 ? clampedRad / totalSpanZ : 0;
      const activeSegs = Math.min(
        progressiveRefs.totalSegs,
        Math.round(frac * progressiveRefs.totalSegs)
      );
      const idxCount = activeSegs * TUBE_RADIAL_SEGS * 6;
      const showProg = activeSegs >= 1;

      if (progressiveRefs.helixMesh) {
        progressiveRefs.helixMesh.visible = showProg;
        progressiveRefs.helixMesh.geometry.setDrawRange(
          0,
          Math.min(progressiveRefs.helixMaxIdx, idxCount)
        );
      }
      if (progressiveRefs.cosMesh) {
        progressiveRefs.cosMesh.visible = showProg;
        progressiveRefs.cosMesh.geometry.setDrawRange(
          0,
          Math.min(progressiveRefs.cosMaxIdx, idxCount)
        );
      }
      if (progressiveRefs.sinMesh) {
        progressiveRefs.sinMesh.visible = showProg;
        progressiveRefs.sinMesh.geometry.setDrawRange(
          0,
          Math.min(progressiveRefs.sinMaxIdx, idxCount)
        );
      }
    };

    let lastRenderedAngle = -1;
    let lastBuiltRevs = revolutionsRef.current;

    const tick = () => {
      if (lastBuiltRevs !== revolutionsRef.current) {
        buildStaticForRevolutions(revolutionsRef.current);
        lastBuiltRevs = revolutionsRef.current;
        lastRenderedAngle = -1;
      }

      const activeCam = activeCamRef.current || perspCam;

      if (cameraTransitionRef.current) {
        const trans = cameraTransitionRef.current;
        activeCam.position.lerp(trans.targetPos, 0.12);
        controls.target.lerp(trans.targetLook, 0.12);
        if (trans.targetUp) activeCam.up.lerp(trans.targetUp, 0.12).normalize();
        if (activeCam.isOrthographicCamera) {
          activeCam.zoom = THREE.MathUtils.lerp(activeCam.zoom, 1, 0.12);
          activeCam.updateProjectionMatrix();
        }

        if (
          activeCam.position.distanceTo(trans.targetPos) < 0.04 &&
          controls.target.distanceTo(trans.targetLook) < 0.04
        ) {
          activeCam.position.copy(trans.targetPos);
          controls.target.copy(trans.targetLook);
          if (trans.targetUp) activeCam.up.copy(trans.targetUp);
          if (activeCam.isOrthographicCamera) {
            activeCam.zoom = 1;
            activeCam.updateProjectionMatrix();
          }
          cameraTransitionRef.current = null;
        }
      }

      controls.update();

      const currentAngle = targetAngleRef.current;
      if (Math.abs(currentAngle - lastRenderedAngle) > 0.001) {
        updateDynamicElements(currentAngle);
        lastRenderedAngle = currentAngle;
      }

      renderer.render(scene, activeCam);
      animFrameIdRef.current = requestAnimationFrame(tick);
    };

    animFrameIdRef.current = requestAnimationFrame(tick);

    const handleResize = () => {
      if (!container || !rendererRef.current) return;
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 400;
      const asp = w / h;
      perspCam.aspect = asp;
      perspCam.updateProjectionMatrix();

      const hh = orthoHalfHeightRef.current;
      orthoCam.left = -hh * asp;
      orthoCam.right = hh * asp;
      orthoCam.top = hh;
      orthoCam.bottom = -hh;
      orthoCam.updateProjectionMatrix();

      renderer.setSize(w, h, false);
    };

    let resizeRafId = null;
    const scheduleResize = () => {
      if (resizeRafId !== null) cancelAnimationFrame(resizeRafId);
      resizeRafId = requestAnimationFrame(() => {
        resizeRafId = null;
        handleResize();
      });
    };

    const resizeObserver = new ResizeObserver(scheduleResize);
    resizeObserver.observe(container);
    scheduleResize();

    return () => {
      if (animFrameIdRef.current) cancelAnimationFrame(animFrameIdRef.current);
      if (resizeRafId !== null) cancelAnimationFrame(resizeRafId);
      resizeObserver.disconnect();
      controls.dispose();
      disposeObjectTree(scene);
      envTex.dispose();
      renderer.dispose();
      container.innerHTML = '';
    };
  }, [getPresetPose]);

  // Rebuild static helix/axes & adjust default view framing when revolutions changes
  useEffect(() => {
    revolutionsRef.current = revolutions;
    if (staticSceneBuilderRef.current) {
      staticSceneBuilderRef.current(revolutions);
    }
    if (cameraView && cameraView !== 'custom') {
      setCameraPreset(cameraView);
    }
  }, [revolutions, cameraView, setCameraPreset]);

  // Live mathematical values for readout strip
  const thetaRad = (angleDeg * Math.PI) / 180;
  const euler = computeEuler(thetaRad, 1);
  const cosStr = (euler.real >= 0 ? '+' : '−') + Math.abs(euler.real).toFixed(4);
  const sinStr = (euler.imag >= 0 ? '+' : '−') + Math.abs(euler.imag).toFixed(4);
  const zComplexStr = formatComplex(euler.real, euler.imag, 3);

  return (
    <ChartBox
      title="3D Complex Helix e^(jθ)"
      disablePanZoom={true}
      onResetCustom={handleResetCamera}
      onCustomZoomIn={() => handleZoomCamera(1.25)}
      onCustomZoomOut={() => handleZoomCamera(0.8)}
      minHeightClass="h-[370px] sm:h-[420px] lg:h-[465px]"
      legend={
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-sans text-[12px] font-medium text-[#334155]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-[2.5px] rounded-full bg-[#0284C7] inline-block" />
            <span>e^(jθ) Helix</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-[2.5px] rounded-full bg-[#7C3AED] inline-block" />
            <span>Re cos θ</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-[2.5px] rounded-full bg-[#0D9488] inline-block" />
            <span>Im sin θ</span>
          </span>
        </div>
      }
      headerMeta={
        <span className="font-mono text-[12px] font-semibold text-[#6D28D9] tabular-nums">
          z = {zComplexStr}
        </span>
      }
    >
      <div
        className="relative w-full h-full min-h-[240px] select-none overflow-hidden"
        style={{ touchAction: 'none' }}
      >
        <div
          ref={mountRef}
          className="w-full h-full cursor-grab active:cursor-grabbing"
          style={{ touchAction: 'none' }}
        />
      </div>
    </ChartBox>
  );
}
