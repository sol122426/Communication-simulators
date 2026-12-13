import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SIGNAL_STAGES } from './dsb3dCurriculum.js';

const SAMPLES_3D = 256;
const X_SPAN = 14.0;
const Y_SCALE = 1.2;
const RIBBON_HALF_THICK = 0.11;

const CAMERA_PRESETS = {
  overview: { pos: [11.5, 8.2, 14.5], target: [0, 0.2, 0] },
  modulation: { pos: [8.5, 5.2, -3.5], target: [0, 0.1, -4.5] },
  demod: { pos: [8.5, 5.2, 9.5], target: [0, 0.1, 4.5] },
  side: { pos: [0, 1.2, 18.5], target: [0, 0.1, 0] },
  top: { pos: [0.01, 20.5, 0.01], target: [0, 0, 0] },
};

function createDarkBadgeSprite(
  text,
  colorHex = '#38BDF8',
  fontSize = 46,
  { filled = false, scaleX = 3.8, scaleY = 0.88 } = {}
) {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 144;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = filled ? colorHex : 'rgba(7, 15, 30, 0.94)';
    ctx.strokeStyle = filled ? '#060D1A' : colorHex;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.roundRect(10, 12, canvas.width - 20, canvas.height - 24, 16);
    ctx.fill();
    ctx.stroke();
    ctx.font = `900 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillStyle = filled ? '#040914' : colorHex;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(scaleX, scaleY, 1);
  sprite.renderOrder = 25;
  return { sprite, texture, mat };
}

function buildRibbonGeometry(numSamples) {
  const vertCount = numSamples * 2;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const indices = new Uint16Array((numSamples - 1) * 6);

  for (let i = 0; i < numSamples; i++) {
    normals[i * 6 + 2] = 1;
    normals[i * 6 + 5] = 1;
  }

  let ptr = 0;
  for (let i = 0; i < numSamples - 1; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices[ptr++] = a;
    indices[ptr++] = b;
    indices[ptr++] = c;
    indices[ptr++] = b;
    indices[ptr++] = d;
    indices[ptr++] = c;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  return geo;
}

function updateStageGeometry(ribbonGeo, lineGeo, values, zPos, maxAbs) {
  const ribbonPos = ribbonGeo.attributes.position.array;
  const linePos = lineGeo.attributes.position.array;
  const safeMax = Math.max(0.5, maxAbs);
  const totalSrc = values.length;

  for (let i = 0; i < SAMPLES_3D; i++) {
    const u = i / (SAMPLES_3D - 1);
    const x = (u - 0.5) * X_SPAN;
    const srcIdx = Math.min(totalSrc - 1, Math.round(u * (totalSrc - 1)));
    const y = THREE.MathUtils.clamp((values[srcIdx] / safeMax) * Y_SCALE, -2.4, 2.4);

    linePos[i * 3] = x;
    linePos[i * 3 + 1] = y;
    linePos[i * 3 + 2] = zPos;

    const vIdx = i * 6;
    ribbonPos[vIdx] = x;
    ribbonPos[vIdx + 1] = y + RIBBON_HALF_THICK;
    ribbonPos[vIdx + 2] = zPos + 0.03;

    ribbonPos[vIdx + 3] = x;
    ribbonPos[vIdx + 4] = y - RIBBON_HALF_THICK;
    ribbonPos[vIdx + 5] = zPos - 0.03;
  }

  ribbonGeo.attributes.position.needsUpdate = true;
  ribbonGeo.computeVertexNormals();
  ribbonGeo.computeBoundingSphere();

  lineGeo.attributes.position.needsUpdate = true;
  lineGeo.computeBoundingSphere();
}

export default function Dsb3DInstructorViewport({
  simData,
  visibleStages,
  selectedStage,
  onSelectStage,
  showLabels = true,
  isPlaying = true,
  playbackSpeed = 1,
  cursorNorm = 0.25,
  cameraCommand,
  phiDeg = 0,
  deltaF = 0,
  animTime = 0,
  highlightStage = null,
}) {
  const mountRef = useRef(null);
  const fallbackCanvasRef = useRef(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const latestPropsRef = useRef({
    simData,
    visibleStages,
    selectedStage,
    showLabels,
    isPlaying,
    playbackSpeed,
    cursorNorm,
    phiDeg,
    deltaF,
    animTime,
    highlightStage,
    onSelectStage,
  });
  latestPropsRef.current = {
    simData,
    visibleStages,
    selectedStage,
    showLabels,
    isPlaying,
    playbackSpeed,
    cursorNorm,
    phiDeg,
    deltaF,
    animTime,
    highlightStage,
    onSelectStage,
  };

  const sceneHandleRef = useRef(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    let renderer;
    let scene;
    let camera;
    let controls;
    let pmremGenerator;
    let envRT;
    let rafId = 0;
    let resizeObserver;
    const disposables = [];

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglFailed(true);
      return undefined;
    }

    let isSoftwareGl = false;
    try {
      const gl = renderer.getContext();
      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      const rendererStr = debugInfo
        ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '')
        : String(gl.getParameter(gl.RENDERER) || '');
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
    } catch {
      isSoftwareGl = false;
    }

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(260, container.clientHeight);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x060d1a, 1);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    const handleContextLost = (ev) => {
      ev.preventDefault();
      setWebglFailed(true);
    };
    const handleContextRestored = () => {
      setWebglFailed(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060d1a);
    scene.fog = new THREE.FogExp2(0x060d1a, 0.015);

    camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 150);
    camera.position.set(...CAMERA_PRESETS.overview.pos);

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 6;
    controls.maxDistance = 38;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.target.set(...CAMERA_PRESETS.overview.target);
    controls.update();

    pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();

    const ambient = new THREE.AmbientLight(0xbcd3f5, 0.45);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
    keyLight.position.set(10, 16, 12);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.6);
    rimLight.position.set(-12, 8, -10);
    scene.add(ambient, keyLight, rimLight);

    const grid = new THREE.GridHelper(22, 22, 0x1e3a5f, 0x0f213d);
    grid.position.y = -2.2;
    scene.add(grid);

    // Coordinate Axes (X: Time, Y: Amplitude, Z: Signal Stage)
    const axisGroup = new THREE.Group();
    const xAxisGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-7.4, -2.18, -9.2),
      new THREE.Vector3(7.4, -2.18, -9.2),
    ]);
    const yAxisGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-7.4, -2.18, -9.2),
      new THREE.Vector3(-7.4, 2.2, -9.2),
    ]);
    const zAxisGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-7.4, -2.18, -9.2),
      new THREE.Vector3(-7.4, -2.18, 9.2),
    ]);
    const xMat = new THREE.LineBasicMaterial({ color: 0x38bdf8 });
    const yMat = new THREE.LineBasicMaterial({ color: 0x34d399 });
    const zMat = new THREE.LineBasicMaterial({ color: 0xa78bfa });
    axisGroup.add(
      new THREE.Line(xAxisGeo, xMat),
      new THREE.Line(yAxisGeo, yMat),
      new THREE.Line(zAxisGeo, zMat)
    );
    disposables.push(xAxisGeo, yAxisGeo, zAxisGeo, xMat, yMat, zMat);

    const lblX = createDarkBadgeSprite('X: Time (t)', '#38BDF8', 34, { scaleX: 3.4, scaleY: 0.76 });
    lblX.sprite.position.set(6.2, -1.6, -9.2);
    const lblY = createDarkBadgeSprite('Y: Amplitude', '#34D399', 34, { scaleX: 3.4, scaleY: 0.76 });
    lblY.sprite.position.set(-7.4, 2.55, -9.2);
    const lblZ = createDarkBadgeSprite('Z: Signal Stage', '#A78BFA', 34, { scaleX: 3.6, scaleY: 0.76 });
    lblZ.sprite.position.set(-7.4, -1.6, 9.0);
    axisGroup.add(lblX.sprite, lblY.sprite, lblZ.sprite);
    disposables.push(lblX.texture, lblX.mat, lblY.texture, lblY.mat, lblZ.texture, lblZ.mat);
    scene.add(axisGroup);

    const stageObjects = {};
    const clickableMeshes = [];
    const cursorGeo = new THREE.SphereGeometry(0.15, 16, 16);
    disposables.push(cursorGeo);

    SIGNAL_STAGES.forEach((stage) => {
      const group = new THREE.Group();

      const railGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-X_SPAN / 2, 0, stage.zPos),
        new THREE.Vector3(X_SPAN / 2, 0, stage.zPos),
      ]);
      const railMat = new THREE.LineBasicMaterial({
        color: stage.colorInt,
        transparent: true,
        opacity: 0.3,
      });
      group.add(new THREE.Line(railGeo, railMat));

      const trackGeo = new THREE.PlaneGeometry(X_SPAN + 0.4, 1.4);
      const trackMat = new THREE.MeshStandardMaterial({
        color: 0x0b162a,
        roughness: 0.85,
        metalness: 0.15,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
      });
      const trackMesh = new THREE.Mesh(trackGeo, trackMat);
      trackMesh.rotation.x = -Math.PI / 2;
      trackMesh.position.set(0, -2.17, stage.zPos);
      trackMesh.userData.stageKey = stage.key;
      clickableMeshes.push(trackMesh);
      group.add(trackMesh);

      const ribbonGeo = buildRibbonGeometry(SAMPLES_3D);
      const ribbonMat = new THREE.MeshStandardMaterial({
        color: stage.colorInt,
        emissive: stage.colorInt,
        emissiveIntensity: 0.42,
        roughness: 0.3,
        metalness: 0.45,
        side: THREE.DoubleSide,
      });
      const ribbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
      ribbonMesh.userData.stageKey = stage.key;
      clickableMeshes.push(ribbonMesh);
      group.add(ribbonMesh);

      const lineGeo = new THREE.BufferGeometry();
      lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SAMPLES_3D * 3), 3));
      const lineMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 });
      group.add(new THREE.Line(lineGeo, lineMat));

      const cursorMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: stage.colorInt,
        emissiveIntensity: 0.9,
        roughness: 0.2,
      });
      const cursorMesh = new THREE.Mesh(cursorGeo, cursorMat);
      group.add(cursorMesh);

      const labelLeftObj = createDarkBadgeSprite(stage.shortLabel, stage.colorHex, 54, {
        filled: true,
        scaleX: 3.6,
        scaleY: 0.85,
      });
      labelLeftObj.sprite.position.set(-X_SPAN / 2 - 1.85, 0.55, stage.zPos);
      group.add(labelLeftObj.sprite);

      const labelRightObj = createDarkBadgeSprite(stage.shortLabel, stage.colorHex, 54, {
        filled: true,
        scaleX: 3.6,
        scaleY: 0.85,
      });
      labelRightObj.sprite.position.set(X_SPAN / 2 + 1.85, 0.55, stage.zPos);
      group.add(labelRightObj.sprite);

      scene.add(group);
      disposables.push(
        railGeo,
        railMat,
        trackGeo,
        trackMat,
        ribbonGeo,
        ribbonMat,
        lineGeo,
        lineMat,
        cursorMat,
        labelLeftObj.texture,
        labelLeftObj.mat,
        labelRightObj.texture,
        labelRightObj.mat
      );

      stageObjects[stage.key] = {
        stage,
        group,
        ribbonGeo,
        ribbonMat,
        lineGeo,
        cursorMesh,
        labelSprites: [labelLeftObj.sprite, labelRightObj.sprite],
        trackMat,
      };
    });

    const sliceGeo = new THREE.PlaneGeometry(17.5, 4.4);
    const sliceMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const slicePlane = new THREE.Mesh(sliceGeo, sliceMat);
    slicePlane.rotation.y = Math.PI / 2;
    scene.add(slicePlane);
    disposables.push(sliceGeo, sliceMat);

    const flowArrows = [];
    const coneGeo = new THREE.ConeGeometry(0.16, 0.45, 12);
    coneGeo.rotateX(Math.PI / 2);
    const arrowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.7,
      roughness: 0.3,
      metalness: 0.5,
    });
    disposables.push(coneGeo, arrowMat);

    const stageZs = SIGNAL_STAGES.map((s) => s.zPos);
    for (let i = 0; i < stageZs.length - 1; i++) {
      const zStart = stageZs[i];
      const zEnd = stageZs[i + 1];
      const arrowMesh = new THREE.Mesh(coneGeo, arrowMat);
      arrowMesh.position.set(X_SPAN / 2 + 0.85, -0.4, (zStart + zEnd) * 0.5);
      scene.add(arrowMesh);
      flowArrows.push({ mesh: arrowMesh, zStart, zEnd, offset: i * 0.2 });
    }

    const phasorGroup = new THREE.Group();
    phasorGroup.position.set(X_SPAN / 2 + 1.65, 0.7, 4.5);
    const ringGeo = new THREE.RingGeometry(0.62, 0.72, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfb7185,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });
    const handGeo = new THREE.BoxGeometry(0.68, 0.07, 0.07);
    handGeo.translate(0.34, 0, 0);
    const handMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.8,
    });
    const handMesh = new THREE.Mesh(handGeo, handMat);
    const refHandGeo = new THREE.BoxGeometry(0.62, 0.035, 0.035);
    refHandGeo.translate(0.31, 0, 0);
    const refHandMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.65 });
    phasorGroup.add(new THREE.Mesh(ringGeo, ringMat), new THREE.Mesh(refHandGeo, refHandMat), handMesh);
    scene.add(phasorGroup);
    disposables.push(ringGeo, ringMat, handGeo, handMat, refHandGeo, refHandMat);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (ev) => {
      pointerDownPos = { x: ev.clientX, y: ev.clientY };
    };
    const onPointerUp = (ev) => {
      const dist = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
      if (dist > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0 && hits[0].object.userData.stageKey) {
        latestPropsRef.current.onSelectStage?.(hits[0].object.userData.stageKey);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const camTransition = {
      active: false,
      targetPos: new THREE.Vector3(),
      targetLook: new THREE.Vector3(),
    };
    const _vecTmp = new THREE.Vector3();

    sceneHandleRef.current = {
      applyCameraPreset: (presetKey) => {
        const preset = CAMERA_PRESETS[presetKey] || CAMERA_PRESETS.overview;
        camTransition.targetPos.set(...preset.pos);
        camTransition.targetLook.set(...preset.target);
        camTransition.active = true;
      },
      zoomCamera: (factor) => {
        camTransition.active = false;
        _vecTmp.copy(camera.position).sub(controls.target).multiplyScalar(factor);
        const len = _vecTmp.length();
        if (len >= controls.minDistance && len <= controls.maxDistance) {
          camera.position.copy(controls.target).add(_vecTmp);
          controls.update();
        }
      },
      syncGeometries: (data) => {
        if (!data) return;
        const { mValues, cValues, sValues, rValues, vScaledValues, mRecValues } = data;
        const maxM = Math.max(0.5, ...Array.from(mValues).map(Math.abs));
        const maxC = Math.max(0.5, ...Array.from(cValues).map(Math.abs));
        const maxRF = Math.max(
          0.5,
          ...Array.from(sValues).map(Math.abs),
          ...Array.from(rValues).map(Math.abs)
        );
        const maxV = Math.max(0.5, ...Array.from(vScaledValues).map(Math.abs));
        const maxY = Math.max(maxM, ...Array.from(mRecValues).map(Math.abs));

        updateStageGeometry(stageObjects.m.ribbonGeo, stageObjects.m.lineGeo, mValues, -7.5, maxM);
        updateStageGeometry(stageObjects.c.ribbonGeo, stageObjects.c.lineGeo, cValues, -4.5, maxC);
        updateStageGeometry(stageObjects.s.ribbonGeo, stageObjects.s.lineGeo, sValues, -1.5, maxRF);
        updateStageGeometry(stageObjects.r.ribbonGeo, stageObjects.r.lineGeo, rValues, 1.5, maxRF);
        updateStageGeometry(stageObjects.v.ribbonGeo, stageObjects.v.lineGeo, vScaledValues, 4.5, maxV);
        updateStageGeometry(stageObjects.y.ribbonGeo, stageObjects.y.lineGeo, mRecValues, 7.5, maxY);
      },
    };

    if (latestPropsRef.current.simData) {
      sceneHandleRef.current.syncGeometries(latestPropsRef.current.simData);
    }

    let resizeRafId = null;
    let lastWidth = 0;
    let lastHeight = 0;
    resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[entries.length - 1];
      if (!entry) return;
      const w = Math.max(240, Math.floor(entry.contentRect.width));
      const h = Math.max(220, Math.floor(entry.contentRect.height));
      if (w === lastWidth && h === lastHeight) return;
      lastWidth = w;
      lastHeight = h;
      if (resizeRafId !== null) window.cancelAnimationFrame(resizeRafId);
      resizeRafId = window.requestAnimationFrame(() => {
        resizeRafId = null;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      });
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      clock.getDelta();
      const elapsed = clock.getElapsedTime();
      const props = latestPropsRef.current;

      if (camTransition.active) {
        camera.position.lerp(camTransition.targetPos, 0.12);
        controls.target.lerp(camTransition.targetLook, 0.12);
        if (camera.position.distanceTo(camTransition.targetPos) < 0.06) {
          camTransition.active = false;
        }
      }
      controls.update();

      const cX = (props.cursorNorm - 0.5) * X_SPAN;
      slicePlane.position.set(cX, 0, 0);

      for (let i = 0; i < SIGNAL_STAGES.length; i++) {
        const st = SIGNAL_STAGES[i];
        const obj = stageObjects[st.key];
        const isVis = props.visibleStages.includes(st.key);
        obj.group.visible = isVis;
        if (obj.labelSprites) {
          obj.labelSprites.forEach((sp) => {
            sp.visible = isVis && props.showLabels;
          });
        }

        const isSel = props.selectedStage === st.key;
        const isHi = props.highlightStage === st.key;
        obj.ribbonMat.emissiveIntensity = isSel || isHi ? 0.85 : 0.38;
        obj.trackMat.opacity = isSel || isHi ? 0.85 : 0.42;

        if (isVis && props.simData) {
          const lineArr = obj.lineGeo.attributes.position.array;
          const sIdx = Math.min(SAMPLES_3D - 1, Math.max(0, Math.round(props.cursorNorm * (SAMPLES_3D - 1))));
          obj.cursorMesh.position.set(
            lineArr[sIdx * 3],
            lineArr[sIdx * 3 + 1],
            lineArr[sIdx * 3 + 2]
          );
          obj.cursorMesh.visible = true;
        } else {
          obj.cursorMesh.visible = false;
        }
      }

      const speedMult = props.isPlaying ? props.playbackSpeed : 0;
      for (let i = 0; i < flowArrows.length; i++) {
        const fa = flowArrows[i];
        const phase = (elapsed * 0.7 * (speedMult || 0.25) + fa.offset) % 1;
        fa.mesh.position.z = THREE.MathUtils.lerp(fa.zStart + 0.55, fa.zEnd - 0.55, phase);
      }

      const liveAngleRad =
        (props.phiDeg * Math.PI) / 180 + 2 * Math.PI * props.deltaF * (props.animTime * 0.002);
      handMesh.rotation.z = liveAngleRad;
      phasorGroup.visible = props.visibleStages.includes('v') || props.visibleStages.includes('y');

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      if (resizeRafId !== null) window.cancelAnimationFrame(resizeRafId);
      resizeObserver?.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      disposables.forEach((d) => d?.dispose?.());
      envRT?.dispose();
      pmremGenerator?.dispose();
      renderer.dispose();
      sceneHandleRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (sceneHandleRef.current && simData) {
      sceneHandleRef.current.syncGeometries(simData);
    }
  }, [simData]);

  useEffect(() => {
    if (!cameraCommand || !sceneHandleRef.current) return;
    if (cameraCommand.type === 'preset') {
      sceneHandleRef.current.applyCameraPreset(cameraCommand.value);
    } else if (cameraCommand.type === 'zoom') {
      sceneHandleRef.current.zoomCamera(cameraCommand.value);
    }
  }, [cameraCommand]);

  useEffect(() => {
    if (!webglFailed || !fallbackCanvasRef.current || !simData) return;
    const canvas = fallbackCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 640;
    const h = canvas.clientHeight || 380;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = '#060D1A';
    ctx.fillRect(0, 0, w, h);

    const activeStages = SIGNAL_STAGES.filter((s) => visibleStages.includes(s.key));
    const laneH = h / Math.max(1, activeStages.length);

    activeStages.forEach((st, idx) => {
      const cy = idx * laneH + laneH * 0.5;
      const arr =
        st.key === 'm'
          ? simData.mValues
          : st.key === 'c'
          ? simData.cValues
          : st.key === 's'
          ? simData.sValues
          : st.key === 'r'
          ? simData.rValues
          : st.key === 'v'
          ? simData.vScaledValues
          : simData.mRecValues;

      ctx.strokeStyle = 'rgba(148,163,184,0.18)';
      ctx.beginPath();
      ctx.moveTo(46, cy);
      ctx.lineTo(w - 14, cy);
      ctx.stroke();

      const maxVal = Math.max(0.5, ...Array.from(arr).map(Math.abs));
      ctx.strokeStyle = st.colorHex;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < arr.length; i += 2) {
        const px = 46 + (i / (arr.length - 1)) * (w - 60);
        const py = cy - (arr[i] / maxVal) * (laneH * 0.36);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      ctx.fillStyle = st.colorHex;
      ctx.font = '700 11px ui-monospace, monospace';
      ctx.fillText(st.shortLabel, 8, cy + 4);
    });
  }, [webglFailed, simData, visibleStages]);

  if (webglFailed) {
    return (
      <div className="relative w-full h-full bg-[#060D1A] flex flex-col">
        <div className="px-3 py-1.5 bg-[#0A162B] border-b border-cyan-500/20 text-[11px] font-mono text-amber-300 flex items-center justify-between">
          <span>WebGL 3D context unavailable — synchronized 2D engineering plots active</span>
          <span>X: Time · Lanes: Signal Stages</span>
        </div>
        <canvas ref={fallbackCanvasRef} className="w-full flex-1" />
      </div>
    );
  }

  return <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />;
}
