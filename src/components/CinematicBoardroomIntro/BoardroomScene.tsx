import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Room } from './seatModel';
import { drawReportHeroScreen, ensureBoardroomLogo, type ReportHeroScreenData } from './reportHeroScreen';
import { createIntroCameraPath, createReportLaunchPath, hallTourPose, INTRO_DURATION_MS, REPORT_LAUNCH_DURATION_MS, seatFovAfterWheel, seatLookAfterDrag, seatTourLook, smoothCameraStep, smoothDampVector3 } from './cameraControls';
import styles from './CinematicBoardroomIntro.module.css';

function surfaceTexture(kind: 'stone' | 'carpet', isDark: boolean) {
  const canvas = document.createElement('canvas');
  const size = kind === 'stone' ? 512 : 256;
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) return null;
  const image = context.createImageData(size, size);
  let seed = kind === 'stone' ? 14917 : 4819;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return (seed >>> 0) / 4294967296; };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4;
    const noise = random() - .5;
    if (kind === 'stone') {
      const warp = x * .046 + Math.sin(y * .021) * .82 + Math.sin(y * .061 + x * .012) * .27 + Math.sin(y * .012) * .41;
      const vein = Math.pow(Math.max(0, Math.sin(warp)), 20) * 22
        + Math.pow(Math.max(0, Math.sin(warp * 2.18 + 1.4)), 28) * 9;
      const cloud = Math.sin(x * .017 + y * .012) * 4 + Math.sin(x * .041 - y * .025) * 2 + noise * 3.5;
      const base = isDark ? 228 : 244;
      image.data[i] = Math.min(255, base + cloud - vein * .82);
      image.data[i + 1] = Math.min(255, base + 2 + cloud - vein * .78);
      image.data[i + 2] = Math.min(255, base + 7 + cloud - vein * .68);
    } else {
      const fleck = noise * 12 + Math.sin(x * .7 + y * .42) * 2;
      if (isDark) {
        image.data[i] = 16 + fleck * .6;
        image.data[i + 1] = 26 + fleck * .75;
        image.data[i + 2] = 40 + fleck;
      } else {
        image.data[i] = 224 + fleck * .5;
        image.data[i + 1] = 230 + fleck * .5;
        image.data[i + 2] = 238 + fleck * .55;
      }
    }
    image.data[i + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

interface Props {
  room: Room;
  selectedId?: string;
  hoveredId?: string;
  recommendedIds: string[];
  firstPerson: boolean;
  resetKey: number;
  isDark: boolean;
  screenData: ReportHeroScreenData;
  onSelect: (id: string) => void;
  onLaunchStart: () => void;
  onOpenReport: () => void;
  onHover: (id?: string, point?: { x: number; y: number }) => void;
  onFailure: () => void;
}

export default function BoardroomScene({ room, selectedId, hoveredId, recommendedIds, firstPerson, resetKey, isDark, screenData, onSelect, onLaunchStart, onOpenReport, onHover, onFailure }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const callbacks = useRef({ onSelect, onLaunchStart, onOpenReport, onHover, onFailure });
  callbacks.current = { onSelect, onLaunchStart, onOpenReport, onHover, onFailure };
  const state = useRef({ selectedId, hoveredId, recommendedIds, firstPerson, resetKey });
  state.current = { selectedId, hoveredId, recommendedIds, firstPerson, resetKey };
  const introPlayed = useRef(false);
  const lastCamera = useRef<{ position: THREE.Vector3; look: THREE.Vector3; fov: number } | null>(null);
  const updateView = useRef<(() => void) | null>(null);
  const updateColors = useRef<(() => void) | null>(null);
  const updateScreen = useRef<((data: ReportHeroScreenData) => void) | null>(null);
  const currentScreenData = useRef(screenData);
  currentScreenData.current = screenData;

  useEffect(() => { updateView.current?.(); }, [selectedId, firstPerson, resetKey]);
  useEffect(() => { updateColors.current?.(); }, [selectedId, hoveredId, recommendedIds, firstPerson]);
  useEffect(() => { updateScreen.current?.(screenData); }, [screenData]);

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: (window.devicePixelRatio || 1) < 1.4, alpha: false, powerPreference: 'high-performance' }); }
    catch { callbacks.current.onFailure(); return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 800 ? 1 : 1.25));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = isDark ? 1.18 : 1.08;
    container.appendChild(renderer.domElement);
    const labelLayer = document.createElement('div');
    labelLayer.className = styles.memberLabels;
    labelLayer.setAttribute('aria-label', 'Meeting participants');
    const labelElements = new Map<string, HTMLDivElement>();
    room.seats.forEach(seat => {
      if (!seat.member) return;
      const badge = document.createElement('div');
      badge.className = styles.memberLabel;
      if (seat.side === 'foot') badge.dataset.host = 'true';
      badge.title = seat.member.role ? `${seat.member.name} · ${seat.member.role}` : seat.member.name;
      badge.setAttribute('role', 'button');
      badge.setAttribute('aria-label', `View from ${seat.member.name}'s seat`);
      badge.tabIndex = 0;
      badge.onclick = () => callbacks.current.onSelect(seat.id);
      badge.onpointerenter = event => callbacks.current.onHover(seat.id, { x: event.clientX, y: event.clientY });
      badge.onpointerleave = () => callbacks.current.onHover();
      badge.onkeydown = event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          callbacks.current.onSelect(seat.id);
        }
      };
      const name = document.createElement('span');
      name.className = styles.memberLabelName;
      name.textContent = seat.member.name;
      if (seat.member.role) {
        const role = document.createElement('small');
        role.textContent = seat.member.role;
        name.appendChild(role);
      }
      badge.appendChild(name);
      labelLayer.appendChild(badge);
      labelElements.set(seat.id, badge);
    });
    container.appendChild(labelLayer);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(isDark ? '#080A0D' : '#EAEEF3');
    const camera = new THREE.PerspectiveCamera(firstPerson ? 66 : 52, 1, .06, 80);
    const restoredCamera = lastCamera.current;
    lastCamera.current = null;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const roomWidth = Math.max(9, room.width + 6.8), roomLength = room.length + 4.4;
    const initialRadius = Math.max(7.2, room.length * 1.2);
    const initialElevation = Math.asin(3.5 / initialRadius);
    const orbit = { azimuth: 0, elevation: initialElevation, radius: initialRadius, target: new THREE.Vector3(0, .7, 0) };
    const overviewPosition = () => new THREE.Vector3(orbit.radius * Math.sin(orbit.azimuth) * Math.cos(orbit.elevation), orbit.radius * Math.sin(orbit.elevation), orbit.radius * Math.cos(orbit.azimuth) * Math.cos(orbit.elevation));
    const initialSeat = room.seats.find(s => s.id === selectedId) ?? room.viewSeat;
    const initialLook = firstPerson && initialSeat
      ? new THREE.Vector3(...(initialSeat.side === 'head' ? [0, 1.2, 0] as [number, number, number] : room.focal))
      : orbit.target.clone();
    const seatPosition = new THREE.Vector3(initialSeat.x, 1.22, initialSeat.z);
    const introPath = createIntroCameraPath(overviewPosition().add(orbit.target), seatPosition, new THREE.Vector3(...room.focal), roomWidth);
    const playIntro = firstPerson && !reducedMotion && !introPlayed.current && !restoredCamera;
    if (playIntro) introPlayed.current = true;
    if (playIntro) { camera.fov = 52; camera.updateProjectionMatrix(); }
    if (restoredCamera) { camera.fov = restoredCamera.fov; camera.updateProjectionMatrix(); }
    const introStart = playIntro ? introPath(0) : null;
    camera.position.copy(restoredCamera?.position ?? introStart?.position ?? (firstPerson ? seatPosition : overviewPosition().add(orbit.target)));
    const look = restoredCamera?.look.clone() ?? introStart?.look ?? initialLook.clone();
    camera.lookAt(look);
    const targetPosition = new THREE.Vector3();
    const targetLook = new THREE.Vector3();
    const shellSurfaces: THREE.Object3D[] = [];
    const updateShellVisibility = () => {
      const inside = Math.abs(camera.position.x) < roomWidth / 2 - .15
        && Math.abs(camera.position.z) < roomLength / 2 - .15
        && camera.position.y < 3.32;
      shellSurfaces.forEach(surface => { surface.visible = state.current.firstPerson && inside; });
    };
    const projected = new THREE.Vector3();
    const publishLabels = () => {
      const width = container.clientWidth, height = container.clientHeight;
      if (!width || !height) return;
      room.seats.forEach(seat => {
        const badge = labelElements.get(seat.id);
        if (!badge) return;
        if (state.current.firstPerson && state.current.selectedId === seat.id) { badge.style.visibility = 'hidden'; return; }
        projected.set(seat.x, seat.side === 'foot' ? 1.62 : 1.83, seat.z).project(camera);
        if (projected.z < -1 || projected.z > 1 || Math.abs(projected.x) > .96 || Math.abs(projected.y) > .88) { badge.style.visibility = 'hidden'; return; }
        badge.style.visibility = 'visible';
        badge.style.transform = `translate3d(${((projected.x + 1) * width / 2).toFixed(1)}px, ${((1 - projected.y) * height / 2).toFixed(1)}px, 0) translate(-50%, -100%)`;
      });
    };
    let raf = 0;
    let transitionStartedAt = 0;
    const transitionFromPosition = new THREE.Vector3();
    const transitionFromLook = new THREE.Vector3();
    let transitionFromFov = camera.fov;
    let transitionToFov = camera.fov;
    let transitionDuration = 1150;
    let transitionPath: ReturnType<typeof createIntroCameraPath> | null = null;
    let tourRaf = 0;
    let tourLastFrame = 0;
    let tourElapsed = 0;
    let tourAllowed = true;
    let tourDirection = 1;
    const tourAnchor = { azimuth: orbit.azimuth, elevation: orbit.elevation, radius: orbit.radius };
    const seatTourAnchor = look.clone();
    let tourFirstPerson = state.current.firstPerson;
    const stopTour = (manual = false) => {
      if (manual && tourRaf && Math.cos(tourElapsed * .16) < 0) tourDirection *= -1;
      if (tourRaf) cancelAnimationFrame(tourRaf);
      tourRaf = 0;
      tourLastFrame = 0;
      if (manual) tourAllowed = false;
    };
    const tour = (now: number) => {
      tourRaf = 0;
      if (!tourAllowed || state.current.firstPerson !== tourFirstPerson) return;
      const dt = tourLastFrame ? Math.min(.05, (now - tourLastFrame) / 1000) : 0;
      tourLastFrame = now;
      tourElapsed += dt;
      if (tourFirstPerson) {
        targetLook.copy(seatTourLook(camera.position, seatTourAnchor, tourElapsed, tourDirection));
        look.copy(targetLook);
        camera.lookAt(look);
      } else {
        // Sweep across the meeting side of the table so the presentation remains in view.
        const pose = hallTourPose(tourElapsed, tourAnchor, tourDirection);
        orbit.azimuth = pose.azimuth;
        orbit.elevation = pose.elevation;
        orbit.radius = pose.radius;
        targetPosition.copy(overviewPosition().add(orbit.target));
        targetLook.copy(orbit.target);
        camera.position.copy(targetPosition);
        look.copy(targetLook);
        camera.lookAt(look);
      }
      renderer.render(scene, camera);
      publishLabels();
      tourRaf = requestAnimationFrame(tour);
    };
    const startTour = () => {
      if (!tourAllowed || tourRaf) return false;
      tourFirstPerson = state.current.firstPerson;
      tourAnchor.azimuth = orbit.azimuth;
      tourAnchor.elevation = orbit.elevation;
      tourAnchor.radius = orbit.radius;
      seatTourAnchor.copy(look);
      tourElapsed = 0;
      tourLastFrame = 0;
      tourRaf = requestAnimationFrame(tour);
      return true;
    };
    const render = () => { raf = 0; renderer.render(scene, camera); publishLabels(); };
    const invalidate = () => {
      if (!raf && !panRaf && !tourRaf && !introRaf && !launchRaf) raf = requestAnimationFrame(render);
    };
    let panRaf = 0;
    let launchRaf = 0;
    let panLastFrame = 0;
    const panPositionVelocity = new THREE.Vector3();
    const panLookVelocity = new THREE.Vector3();
    const stopPan = () => {
      if (panRaf) cancelAnimationFrame(panRaf);
      panRaf = 0;
      panLastFrame = 0;
      panPositionVelocity.set(0, 0, 0);
      panLookVelocity.set(0, 0, 0);
    };
    const panFrame = (now: number) => {
      panRaf = 0;
      const dt = panLastFrame ? Math.min(.05, (now - panLastFrame) / 1000) : .016;
      panLastFrame = now;
      smoothDampVector3(camera.position, targetPosition, panPositionVelocity, dt);
      smoothDampVector3(look, targetLook, panLookVelocity, dt);
      camera.lookAt(look);
      renderer.render(scene, camera);
      publishLabels();
      if (camera.position.distanceToSquared(targetPosition) > .000004 || look.distanceToSquared(targetLook) > .000004
        || panPositionVelocity.lengthSq() > .0004 || panLookVelocity.lengthSq() > .0004) {
        panRaf = requestAnimationFrame(panFrame);
      } else {
        camera.position.copy(targetPosition);
        look.copy(targetLook);
        camera.lookAt(look);
        panLastFrame = 0;
        panPositionVelocity.set(0, 0, 0);
        panLookVelocity.set(0, 0, 0);
        invalidate();
      }
    };
    const startPan = () => {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      if (!panRaf) panRaf = requestAnimationFrame(panFrame);
    };
    const animate = (now: number) => {
      raf = 0;
      if (!transitionStartedAt) transitionStartedAt = now;
      const progress = Math.min(1, (now - transitionStartedAt) / transitionDuration);
      const ease = smoothCameraStep(progress);
      if (transitionPath) {
        const pose = transitionPath(progress);
        camera.position.copy(pose.position);
        look.copy(pose.look);
      } else {
        camera.position.copy(transitionFromPosition).lerp(targetPosition, ease);
        look.copy(transitionFromLook).lerp(targetLook, ease);
      }
      camera.fov = THREE.MathUtils.lerp(transitionFromFov, transitionToFov, ease);
      camera.updateProjectionMatrix();
      updateShellVisibility();
      camera.lookAt(look);
      renderer.render(scene, camera);
      publishLabels();
      if (progress < 1) raf = requestAnimationFrame(animate);
      else { camera.position.copy(targetPosition); look.copy(targetLook); camera.fov = transitionToFov; camera.updateProjectionMatrix(); camera.lookAt(look); if (!startTour()) invalidate(); }
    };
    const startTransition = (approachSeatFromHall = false) => {
      if (raf) cancelAnimationFrame(raf);
      transitionFromPosition.copy(camera.position);
      transitionFromLook.copy(look);
      transitionFromFov = camera.fov;
      transitionToFov = state.current.firstPerson ? 66 : 52;
      transitionDuration = approachSeatFromHall ? INTRO_DURATION_MS : 1150;
      transitionPath = approachSeatFromHall
        ? createIntroCameraPath(transitionFromPosition, targetPosition, targetLook, roomWidth, transitionFromLook)
        : null;
      transitionStartedAt = 0;
      raf = requestAnimationFrame(animate);
    };
    let introRaf = 0;
    let introStartedAt = 0;
    let introActive = playIntro;
    let introHiddenSeat: string | undefined;
    const stopIntro = () => {
      if (introRaf) cancelAnimationFrame(introRaf);
      introRaf = 0;
      introActive = false;
      if (introHiddenSeat) { showPerson(introHiddenSeat, true); introHiddenSeat = undefined; }
    };
    const introFrame = (now: number) => {
      introRaf = 0;
      if (!introActive) return;
      if (!introStartedAt) introStartedAt = now;
      const progress = Math.min(1, (now - introStartedAt) / INTRO_DURATION_MS);
      const pose = introPath(progress);
      camera.position.copy(pose.position);
      look.copy(pose.look);
      camera.fov = 52 + 14 * smoothCameraStep(progress);
      camera.updateProjectionMatrix();
      if (progress > .58) shellSurfaces.forEach(surface => { surface.visible = true; });
      if (progress > .72 && !introHiddenSeat) {
        const seatId = state.current.selectedId;
        if (seatId) { introHiddenSeat = seatId; showPerson(seatId, false); }
      }
      camera.lookAt(look);
      renderer.render(scene, camera);
      publishLabels();
      if (progress < 1) introRaf = requestAnimationFrame(introFrame);
      else {
        introActive = false;
        targetPosition.copy(camera.position);
        targetLook.copy(look);
        updateColors.current?.();
        introHiddenSeat = undefined;
        if (!startTour()) invalidate();
      }
    };
    let previousResetKey = state.current.resetKey;
    let previousFirstPerson = state.current.firstPerson;
    const setView = () => {
      const current = state.current;
      const interruptedIntro = introActive;
      stopPan();
      stopIntro();
      if (interruptedIntro) updateColors.current?.();
      stopTour();
      tourAllowed = true;
      const approachSeatFromHall = current.firstPerson && !previousFirstPerson;
      if (!current.firstPerson && previousFirstPerson) {
        orbit.azimuth = 0; orbit.elevation = initialElevation; orbit.radius = initialRadius; orbit.target.set(0, .7, 0);
      }
      previousFirstPerson = current.firstPerson;
      updateShellVisibility();
      if (current.resetKey !== previousResetKey) {
        previousResetKey = current.resetKey;
        orbit.azimuth = 0; orbit.elevation = initialElevation; orbit.radius = initialRadius; orbit.target.set(0, .7, 0);
      }
      const seat = room.seats.find(s => s.id === current.selectedId) ?? room.viewSeat;
      if (current.firstPerson && seat) {
        targetPosition.set(seat.x, 1.22, seat.z);
        targetLook.set(...(seat.side === 'head' ? [0, 1.2, 0] as [number, number, number] : room.focal));
      } else {
        targetPosition.copy(overviewPosition().add(orbit.target)); targetLook.copy(orbit.target);
      }
      if (reducedMotion) {
        camera.position.copy(targetPosition); look.copy(targetLook); camera.fov = current.firstPerson ? 66 : 52; camera.updateProjectionMatrix(); updateShellVisibility(); camera.lookAt(look);
        if (!startTour()) invalidate();
      } else if (camera.position.distanceTo(targetPosition) < .001 && look.distanceTo(targetLook) < .001 && Math.abs(camera.fov - (current.firstPerson ? 66 : 52)) < .001) {
        if (!startTour()) invalidate();
      } else startTransition(approachSeatFromHall);
    };
    updateView.current = setView;

    const mat = (color: string, roughness = .8, metalness = .05) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
    const stoneTexture = surfaceTexture('stone', isDark);
    const carpetTexture = surfaceTexture('carpet', isDark);
    const wallMat = mat(isDark ? '#0E1117' : '#EDF1F6', .95);
    const stone = new THREE.MeshPhysicalMaterial({ color: stoneTexture ? '#ffffff' : (isDark ? '#E4EAEF' : '#F8FAFC'), map: stoneTexture ?? undefined, roughness: .22, metalness: .02, clearcoat: .45, clearcoatRoughness: .14 });
    const edge = mat(isDark ? '#1A1F29' : '#CBD5E1', .42, .35);
    const dark = mat(isDark ? '#0B0E14' : '#142B4A', .72);
    const screen = new THREE.MeshBasicMaterial({ color: isDark ? '#090B0E' : '#EFF2F6' });
    const screenEdge = mat(isDark ? '#101319' : '#1E2430', .26, .52);
    if (carpetTexture) carpetTexture.repeat.set(roomWidth / 2.2, roomLength / 2.2);
    const floorMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: carpetTexture ?? undefined, roughness: 1 });
    const box = (w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      mesh.position.set(x, y, z); scene.add(mesh); return mesh;
    };
    const roundBox = (w: number, h: number, d: number, radius: number, material: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, radius), material);
      mesh.position.set(x, y, z); scene.add(mesh); return mesh;
    };
    box(roomWidth, .12, roomLength, floorMat, 0, -.08, 0);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(room.width + .8, room.length + .7), new THREE.MeshBasicMaterial({ color: isDark ? '#050A12' : '#94A8BF', transparent: true, opacity: isDark ? .34 : .22, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = -.009; scene.add(shadow);
    box(roomWidth, 3.5, .12, wallMat, 0, 1.7, -roomLength / 2);
    shellSurfaces.push(box(.12, 3.5, roomLength, wallMat, -roomWidth / 2, 1.7, 0));
    shellSurfaces.push(box(.12, 3.5, roomLength, wallMat, roomWidth / 2, 1.7, 0));
    shellSurfaces.push(box(roomWidth, .12, roomLength, mat(isDark ? '#0B121E' : '#F8FAFC'), 0, 3.5, 0));
    shellSurfaces.push(box(roomWidth, 3.5, .12, wallMat, 0, 1.7, roomLength / 2));
    roundBox(room.width + .14, .13, room.length + .14, .09, edge, 0, .71, 0);
    const brass = mat(isDark ? '#7898BA' : '#94A8BF', .34, .65);
    roundBox(room.width + .08, .012, room.length + .08, .01, brass, 0, .767, 0);
    roundBox(room.width, .085, room.length, .07, stone, 0, .79, 0);
    roundBox(.48, .64, room.length * .68, .08, dark, 0, .35, 0);
    box(.025, .008, room.length - .28, brass, -room.width / 2 + .13, .837, 0);
    box(.025, .008, room.length - .28, brass, room.width / 2 - .13, .837, 0);
    box(room.width - .3, .008, .025, brass, 0, .837, -room.length / 2 + .13);
    box(room.width - .3, .008, .025, brass, 0, .837, room.length / 2 - .13);
    roundBox(Math.min(1.08, room.width * .43), .014, room.length - .58, .01, mat(isDark ? '#1D3554' : '#DCE6F2', .82), 0, .84, 0);
    const brushedMetal = mat(isDark ? '#9EB8D4' : '#64748B', .3, .78);
    const insetDark = mat(isDark ? '#0D1726' : '#142B4A', .45, .35);
    for (const z of [-room.length * .31, 0, room.length * .31]) {
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, .012, 24), brushedMetal);
      rim.position.set(0, .85, z); scene.add(rim);
      const warmHalo = new THREE.Mesh(new THREE.RingGeometry(.145, .165, 24), new THREE.MeshBasicMaterial({ color: isDark ? '#E08E5C' : '#D97B48', side: THREE.DoubleSide, transparent: true, opacity: isDark ? .65 : .42 }));
      warmHalo.rotation.x = -Math.PI / 2; warmHalo.position.set(0, .861, z); scene.add(warmHalo);
      const center = new THREE.Mesh(new THREE.CylinderGeometry(.125, .125, .014, 24), insetDark);
      center.position.set(0, .859, z); scene.add(center);
      // Sleek low-profile conference microphone pod on each table inlay
      const micBody = new THREE.Mesh(new THREE.CylinderGeometry(.055, .072, .022, 18), mat(isDark ? '#181C24' : '#334155', .32, .72));
      micBody.position.set(0, .872, z); scene.add(micBody);
      const micLed = new THREE.Mesh(new THREE.RingGeometry(.036, .044, 18), new THREE.MeshBasicMaterial({ color: isDark ? '#F1A068' : '#D97B48', side: THREE.DoubleSide }));
      micLed.rotation.x = -Math.PI / 2; micLed.position.set(0, .884, z); scene.add(micLed);
    }
    // Subtle minimalist glassware & executive folio details along the conference table
    const glassMat = new THREE.MeshPhysicalMaterial({ color: isDark ? '#CBD5E1' : '#E2E8F0', roughness: .08, metalness: .05, transparent: true, opacity: .48, clearcoat: .9 });
    const folioMat = mat(isDark ? '#12151C' : '#1E293B', .55, .15);
    const folioTrimMat = mat(isDark ? '#D97B48' : '#C86D44', .38, .65);
    for (const z of [-room.length * .16, room.length * .16]) {
      const carafe = new THREE.Mesh(new THREE.CylinderGeometry(.044, .054, .19, 16), glassMat);
      carafe.position.set(.18, .935, z); scene.add(carafe);
      const coaster = new THREE.Mesh(new THREE.CylinderGeometry(.068, .068, .006, 16), brushedMetal);
      coaster.position.set(.18, .845, z); scene.add(coaster);
      roundBox(.24, .012, .32, .004, folioMat, -.24, .848, z);
      box(.016, .014, .30, folioTrimMat, -.13, .849, z);
    }
    // Sleek floating executive credenza console & copper plinth under the main display
    roundBox(5.4, .38, .34, .035, mat(isDark ? '#101319' : '#1E2430', .45, .32), 0, .28, -roomLength / 2 + .28);
    box(5.44, .018, .36, brushedMetal, 0, .475, -roomLength / 2 + .28);
    box(5.1, .016, .04, new THREE.MeshBasicMaterial({ color: isDark ? '#E08E5C' : '#D97B48' }), 0, .085, -roomLength / 2 + .42);
    for (const x of [-room.width / 2 + .12, room.width / 2 - .12])
      box(.018, .018, room.length - .4, mat(isDark ? '#5B7FA6' : '#7898BA', .34, .45), x, .65, 0);
    const tvFrame = box(6.55, 2.48, .08, screenEdge, 0, 1.84, -roomLength / 2 + .18);
    box(6.63, 2.56, .03, brushedMetal, 0, 1.84, -roomLength / 2 + .14);
    const tvScreen = box(6.34, 2.28, .09, screen, 0, 1.84, -roomLength / 2 + .25);
    // Presentation board content remains legible from every seat.
    const boardCanvas = document.createElement('canvas');
    drawReportHeroScreen(boardCanvas, currentScreenData.current, isDark);
    const boardTexture = new THREE.CanvasTexture(boardCanvas);
    ensureBoardroomLogo(() => {
      drawReportHeroScreen(boardCanvas, currentScreenData.current, isDark);
      boardTexture.needsUpdate = true;
      invalidate();
    });
    updateScreen.current = data => {
      drawReportHeroScreen(boardCanvas, data, isDark);
      boardTexture.needsUpdate = true;
      invalidate();
    };
    const board = new THREE.Mesh(new THREE.PlaneGeometry(6.3, 2.24), new THREE.MeshBasicMaterial({ map: boardTexture }));
    board.position.set(0, 1.84, -roomLength / 2 + .305); scene.add(board);
    // Architectural acoustic panels, brushed silver reveals and balanced soft fixtures.
    const panel = mat(isDark ? '#11151D' : '#FFFFFF', .9);
    const slat = mat(isDark ? '#171C26' : '#DCE3EC', .78);
    const trim = mat(isDark ? '#586274' : '#94A3B8', .36, .62);
    const sconce = new THREE.MeshBasicMaterial({ color: isDark ? '#F7EDE4' : '#FFFFFF' });
    const warmStrip = new THREE.MeshBasicMaterial({ color: isDark ? '#D97B48' : '#DCE6F2' });
    const blueAccent = new THREE.MeshBasicMaterial({ color: isDark ? '#D97B48' : '#C86D44' });
    for (const z of [-roomLength / 2, roomLength / 2]) {
      shellSurfaces.push(box(roomWidth, .12, .045, trim, 0, .18, z + (z < 0 ? .09 : -.09)));
      shellSurfaces.push(box(roomWidth, .025, .045, trim, 0, 2.97, z + (z < 0 ? .09 : -.09)));
    }
    for (const sign of [-1, 1]) {
      const sideX = sign * (roomWidth / 2 - .12);
      shellSurfaces.push(box(.045, .12, roomLength, trim, sideX, .18, 0));
      shellSurfaces.push(box(.045, .025, roomLength, trim, sideX, 2.97, 0));
      shellSurfaces.push(box(.018, .014, roomLength - .3, warmStrip, sideX - sign * .025, 3.27, 0));
      shellSurfaces.push(box(.012, .018, roomLength - .46, trim, sideX - sign * .04, .12, 0));
      for (let i = 0; i < 8; i++) {
        const x = sign * (3.55 + i * .13);
        if (Math.abs(x) < roomWidth / 2 - .15) shellSurfaces.push(box(.055, 2.72, .07, slat, x, 1.66, -roomLength / 2 + .13));
      }
    }
    for (const x of [-roomWidth / 2 + .14, roomWidth / 2 - .14]) {
      for (let i = -2; i <= 2; i++) {
        const z = i * roomLength / 6;
        shellSurfaces.push(box(.09, 2.9, roomLength / 7, panel, x, 1.7, z));
        shellSurfaces.push(box(.11, .018, roomLength / 7, trim, x + (x < 0 ? .06 : -.06), 3.15, z));
        shellSurfaces.push(roundBox(.13, .39, .09, .03, trim, x + (x < 0 ? .065 : -.065), 1.9, z));
        shellSurfaces.push(box(.135, .29, .055, sconce, x + (x < 0 ? .14 : -.14), 1.9, z));
      }
    }
    const ceilingLight = new THREE.MeshBasicMaterial({ color: isDark ? '#EFF5FC' : '#FFFFFF' });
    const ceilingDark = mat(isDark ? '#0D1524' : '#CBD5E1', .7);
    for (const z of [-room.length / 3, room.length / 3]) {
      shellSurfaces.push(roundBox(roomWidth * .64, .045, .19, .02, ceilingDark, 0, 3.37, z));
      shellSurfaces.push(box(roomWidth * .61, .012, .045, ceilingLight, 0, 3.34, z));
    }
    for (const x of [-roomWidth * .36, roomWidth * .36]) {
      for (const z of [-roomLength * .28, 0, roomLength * .28]) {
        shellSurfaces.push(roundBox(.23, .02, .23, .035, ceilingDark, x, 3.38, z));
        shellSurfaces.push(roundBox(.11, .024, .11, .016, ceilingLight, x, 3.36, z));
      }
    }
    shellSurfaces.push(box(roomWidth * .54, .018, .04, warmStrip, 0, 3.34, -roomLength * .25));
    // Architectural track bars & SpotLights illuminating the screen stage and executive conference table
    const spotHousingMat = mat(isDark ? '#181C24' : '#334155', .34, .74);
    const spotTrimMat = mat(isDark ? '#D97B48' : '#94A3B8', .28, .82);
    const spotLensMat = new THREE.MeshBasicMaterial({ color: isDark ? '#FFF2E6' : '#FFFFFF' });
    const upVec = new THREE.Vector3(0, 1, 0);
    const addSpotLight = (
      from: [number, number, number],
      to: [number, number, number],
      color: string,
      intensity: number,
      angle: number,
      distance: number,
      beamLength = 2.1,
      beamOpacity = isDark ? .045 : .022,
    ) => {
      const origin = new THREE.Vector3(...from);
      const aim = new THREE.Vector3(...to);
      const dir = aim.clone().sub(origin).normalize();

      const spot = new THREE.SpotLight(color, intensity, distance, angle, .68, 1.5);
      spot.position.copy(origin);
      spot.target.position.copy(aim);
      scene.add(spot, spot.target);

      const fixture = new THREE.Group();
      fixture.position.copy(origin);
      fixture.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);

      const stem = new THREE.Mesh(new THREE.CylinderGeometry(.016, .016, .1, 10), spotTrimMat);
      stem.position.y = .09;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(.048, .054, .14, 16), spotHousingMat);
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(.056, .056, .016, 16), spotTrimMat);
      collar.position.y = -.068;
      const lens = new THREE.Mesh(new THREE.CircleGeometry(.044, 16), spotLensMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.y = -.077;
      fixture.add(stem, body, collar, lens);
      scene.add(fixture);
      shellSurfaces.push(fixture);

      // Soft translucent volumetric cone beneath the lens
      const beamRadius = Math.tan(angle * .62) * beamLength;
      const beamGeo = new THREE.ConeGeometry(beamRadius, beamLength, 20, 1, true);
      const beamMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: beamOpacity,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
      });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.copy(origin).addScaledVector(dir, beamLength * .5 + .08);
      beam.quaternion.setFromUnitVectors(upVec, dir.clone().negate());
      scene.add(beam);
      shellSurfaces.push(beam);
    };

    // Ceiling track rails for spotlights
    shellSurfaces.push(box(4.4, .028, .045, spotHousingMat, 0, 3.37, -roomLength / 2 + 1.55));
    shellSurfaces.push(box(.045, .028, room.length * .78, spotHousingMat, 0, 3.37, 0));

    // Forward gallery SpotLights aimed toward left/right halves of presentation wall & copper stage
    addSpotLight([-1.65, 3.24, -roomLength / 2 + 1.55], [-1.35, 1.82, -roomLength / 2 + .28], isDark ? '#F5D5BE' : '#FFF8F0', isDark ? 9.5 : 5.2, .46, 9, 2.25, isDark ? .038 : .018);
    addSpotLight([1.65, 3.24, -roomLength / 2 + 1.55], [1.35, 1.82, -roomLength / 2 + .28], isDark ? '#F5D5BE' : '#FFF8F0', isDark ? 9.5 : 5.2, .46, 9, 2.25, isDark ? .038 : .018);

    // Architectural overhead SpotLights along the central track focused onto the conference table
    for (const z of [-room.length * .28, 0, room.length * .28]) {
      addSpotLight([0, 3.24, z], [0, .84, z], isDark ? '#F8E6D6' : '#FFFFFF', isDark ? 8.2 : 4.5, .48, 7.5, 2.15, isDark ? .042 : .016);
    }

    box(5.9, .025, .025, blueAccent, 0, 3.12, -roomLength / 2 + .31);
    scene.add(new THREE.HemisphereLight(isDark ? '#DCE6F2' : '#FFFFFF', isDark ? '#101A28' : '#CBD5E1', isDark ? 1.15 : 1.65));
    const key = new THREE.DirectionalLight(isDark ? '#F1F5F9' : '#FFFFFF', isDark ? 1.85 : 1.5); key.position.set(-3, 6, 3); scene.add(key);
    const fill = new THREE.DirectionalLight('#7898BA', isDark ? .85 : .65); fill.position.set(3, 4, -4); scene.add(fill);
    for (const z of [-room.length / 3, room.length / 3]) {
      const pool = new THREE.PointLight(isDark ? '#D8E5F2' : '#FFFFFF', isDark ? 2.1 : 1.6, 6, 2);
      pool.position.set(0, 2.9, z);
      scene.add(pool);
    }
    const screenGlow = new THREE.PointLight(isDark ? '#E08E5C' : '#D97B48', isDark ? 2.4 : 1.0, 5.8, 2);
    screenGlow.position.set(0, 2.75, -roomLength / 2 + .75);
    scene.add(screenGlow);

    const chairGeometry = new RoundedBoxGeometry(.68, .14, .64, 3, .06);
    const backGeometry = new RoundedBoxGeometry(.7, .8, .13, 3, .06);
    const armGeometry = new RoundedBoxGeometry(.12, .14, .53, 2, .045);
    const seatMaterial = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .82 });
    const backMaterial = mat('#ffffff', .83);
    const armMaterial = mat(isDark ? '#181C24' : '#CBD5E1', .8);
    const backInsetMaterial = mat('#ffffff', .91);
    const bases = new THREE.InstancedMesh(chairGeometry, seatMaterial, room.seats.length);
    const backs = new THREE.InstancedMesh(backGeometry, backMaterial, room.seats.length);
    const backInsets = new THREE.InstancedMesh(new RoundedBoxGeometry(.58, .66, .015, 2, .014), backInsetMaterial, room.seats.length);
    const arms = new THREE.InstancedMesh(armGeometry, armMaterial, room.seats.length * 2);
    const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(.055, .1, .48, 8), mat(isDark ? '#7898BA' : '#94A3B8', .36, .74), room.seats.length);
    const chairShadows = new THREE.InstancedMesh(new THREE.CircleGeometry(.48, 12), new THREE.MeshBasicMaterial({ color: isDark ? '#050A12' : '#94A8BF', transparent: true, opacity: isDark ? .36 : .22, depthWrite: false }), room.seats.length);
    const matrix = new THREE.Matrix4();
    const participantSeats = room.seats.filter(seat => seat.member);
    const coatMaterial = mat('#ffffff', .95);
    const skinMaterial = mat('#ffffff', .9);
    const hairMaterial = mat('#ffffff', .95);
    const torsos = new THREE.InstancedMesh(new RoundedBoxGeometry(.5, .46, .31, 2, .13), coatMaterial, participantSeats.length);
    const sleeves = new THREE.InstancedMesh(new RoundedBoxGeometry(.13, .35, .25, 2, .06), coatMaterial, participantSeats.length * 2);
    const necks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.075, .085, .13, 8), skinMaterial, participantSeats.length);
    const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(.17, 14, 10), skinMaterial, participantSeats.length);
    const hairCaps = new THREE.InstancedMesh(new THREE.SphereGeometry(.177, 14, 10), hairMaterial, participantSeats.length);
    const personMeshes = [torsos, sleeves, necks, heads, hairCaps];
    const personMatrices = personMeshes.map(() => [] as THREE.Matrix4[]);
    const participantIndex = new Map<string, number>();
    const hiddenMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
    const skinColors = ['#c98b66', '#986443', '#e0b08b', '#6f472f'];
    const shirtColors = ['#142B4A', '#4A6D94', '#7898BA', '#334155', '#5E6B7D', '#CBD5E1'];
    room.seats.forEach((seat, i) => {
      const angle = Math.atan2(seat.facing[0], seat.facing[1]);
      const quaternion = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), angle);
      matrix.compose(new THREE.Vector3(seat.x, .56, seat.z), quaternion, new THREE.Vector3(1, 1, 1)); bases.setMatrixAt(i, matrix);
      matrix.compose(new THREE.Vector3(seat.x, .27, seat.z), quaternion, new THREE.Vector3(1, 1, 1)); stems.setMatrixAt(i, matrix);
      matrix.compose(new THREE.Vector3(seat.x, -.006, seat.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2), new THREE.Vector3(1, 1, 1)); chairShadows.setMatrixAt(i, matrix);
      const backPos = new THREE.Vector3(seat.x - seat.facing[0] * .29, 1.0, seat.z - seat.facing[1] * .29);
      matrix.compose(backPos, quaternion, new THREE.Vector3(1, 1, 1)); backs.setMatrixAt(i, matrix);
      matrix.compose(new THREE.Vector3(backPos.x + seat.facing[0] * .073, 1.0, backPos.z + seat.facing[1] * .073), quaternion, new THREE.Vector3(1, 1, 1)); backInsets.setMatrixAt(i, matrix);
      for (let side = 0; side < 2; side++) {
        const sign = side ? 1 : -1;
        const x = seat.x + sign * seat.facing[1] * .34;
        const z = seat.z - sign * seat.facing[0] * .34;
        matrix.compose(new THREE.Vector3(x, .76, z), quaternion, new THREE.Vector3(1, 1, 1));
        arms.setMatrixAt(i * 2 + side, matrix);
      }
      if (seat.member) {
        const personIndex = participantIndex.size;
        participantIndex.set(seat.id, personIndex);
        const coatColor = new THREE.Color(seat.side === 'foot' ? '#142B4A' : shirtColors[i % shirtColors.length]);
        const skinColor = new THREE.Color(skinColors[i % skinColors.length]);
        const hairColor = new THREE.Color(['#211b18', '#3a2921', '#151719'][i % 3]);
        const setPart = (meshIndex: number, instanceIndex: number, position: THREE.Vector3, scale = new THREE.Vector3(1, 1, 1)) => {
          const partMatrix = new THREE.Matrix4().compose(position, quaternion, scale);
          personMeshes[meshIndex].setMatrixAt(instanceIndex, partMatrix);
          personMatrices[meshIndex][instanceIndex] = partMatrix;
        };
        setPart(0, personIndex, new THREE.Vector3(seat.x, 1.01, seat.z));
        torsos.setColorAt(personIndex, coatColor);
        setPart(2, personIndex, new THREE.Vector3(seat.x, 1.29, seat.z));
        necks.setColorAt(personIndex, skinColor);
        setPart(3, personIndex, new THREE.Vector3(seat.x, 1.46, seat.z));
        heads.setColorAt(personIndex, skinColor);
        setPart(4, personIndex, new THREE.Vector3(seat.x, 1.56, seat.z), new THREE.Vector3(1, .52, 1));
        hairCaps.setColorAt(personIndex, hairColor);
        for (let side = 0; side < 2; side++) {
          const sign = side ? 1 : -1;
          const offset = new THREE.Vector3(sign * .31, 1, 0).applyQuaternion(quaternion);
          setPart(1, personIndex * 2 + side, new THREE.Vector3(seat.x + offset.x, 1, seat.z + offset.z));
          sleeves.setColorAt(personIndex * 2 + side, coatColor);
        }
      }
    });
    bases.instanceMatrix.needsUpdate = true; backs.instanceMatrix.needsUpdate = true; backInsets.instanceMatrix.needsUpdate = true; arms.instanceMatrix.needsUpdate = true; chairShadows.instanceMatrix.needsUpdate = true; stems.instanceMatrix.needsUpdate = true;
    personMeshes.forEach(mesh => { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; });
    scene.add(bases, backs, backInsets, arms, stems, chairShadows, ...personMeshes);
    let hiddenPersonId: string | undefined;
    const showPerson = (id: string, visible: boolean) => {
      const index = participantIndex.get(id);
      if (index === undefined) return;
      personMeshes.forEach((mesh, meshIndex) => {
        const first = meshIndex === 1 ? index * 2 : index;
        const count = meshIndex === 1 ? 2 : 1;
        for (let offset = 0; offset < count; offset++) mesh.setMatrixAt(first + offset, visible ? personMatrices[meshIndex][first + offset] : hiddenMatrix);
        mesh.instanceMatrix.needsUpdate = true;
      });
    };
    const colors = () => {
      const nextHidden = state.current.firstPerson && !introActive ? state.current.selectedId : undefined;
      if (hiddenPersonId !== nextHidden) {
        if (hiddenPersonId) showPerson(hiddenPersonId, true);
        if (nextHidden) showPerson(nextHidden, false);
        hiddenPersonId = nextHidden;
      }
      room.seats.forEach((seat, i) => {
        const s = state.current;
        const hovered = seat.id === s.hoveredId;
        const badge = labelElements.get(seat.id);
        if (badge) badge.dataset.hovered = String(hovered);
        const color = hovered
          ? '#D97B48'
          : seat.id === s.selectedId
            ? (isDark ? '#D97B48' : '#142B4A')
            : s.recommendedIds.includes(seat.id)
              ? '#5E82AA'
              : seat.reserved
                ? '#3E6089'
                : (isDark ? '#212733' : '#CBD5E1');
        bases.setColorAt(i, new THREE.Color(color));
        backs.setColorAt(i, new THREE.Color(hovered ? (isDark ? '#8C4C2C' : '#D97B48') : (isDark ? '#141820' : '#FFFFFF')));
        backInsets.setColorAt(i, new THREE.Color(hovered ? '#F1A068' : (isDark ? '#1E2430' : '#E2E8F0')));
        const personIndex = participantIndex.get(seat.id);
        if (personIndex !== undefined) {
          const coat = new THREE.Color(seat.side === 'foot' ? '#142B4A' : shirtColors[i % shirtColors.length]);
          if (hovered) coat.lerp(new THREE.Color('#9EB8D4'), .32);
          torsos.setColorAt(personIndex, coat);
          sleeves.setColorAt(personIndex * 2, coat);
          sleeves.setColorAt(personIndex * 2 + 1, coat);
        }
      });
      if (bases.instanceColor) bases.instanceColor.needsUpdate = true;
      if (backs.instanceColor) backs.instanceColor.needsUpdate = true;
      if (backInsets.instanceColor) backInsets.instanceColor.needsUpdate = true;
      if (torsos.instanceColor) torsos.instanceColor.needsUpdate = true;
      if (sleeves.instanceColor) sleeves.instanceColor.needsUpdate = true;
      invalidate();
    };
    updateColors.current = colors; colors();
    const raycaster = new THREE.Raycaster(); const pointer = new THREE.Vector2();
    const tvTargets: THREE.Object3D[] = [board, tvScreen, tvFrame];
    let lastHoverId: string | undefined;
    const pick = (event: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects([bases, backs, backInsets, ...personMeshes, ...tvTargets])[0];
      if (!hit) return undefined;
      if (tvTargets.includes(hit.object)) return { kind: 'report' as const };
      const personMeshIndex = personMeshes.findIndex(mesh => mesh === hit.object);
      const seat = hit.instanceId === undefined ? undefined : personMeshIndex >= 0
        ? participantSeats[personMeshIndex === 1 ? Math.floor(hit.instanceId / 2) : hit.instanceId]
        : room.seats[hit.instanceId];
      return seat ? { kind: 'seat' as const, seat } : undefined;
    };
    let tvPress: { x: number; y: number } | null = null;
    let drag: { x: number; y: number; startX: number; startY: number; button: number; moved: boolean } | null = null;
    let launchingReport = false;
    let launchStartedAt = 0;
    let launchCompleteTimer = 0;
    let launchPath: ReturnType<typeof createReportLaunchPath>;
    const launchFrame = (now: number) => {
      launchRaf = 0;
      if (!launchStartedAt) launchStartedAt = now;
      const progress = Math.min(1, (now - launchStartedAt) / REPORT_LAUNCH_DURATION_MS);
      const pose = launchPath(progress);
      camera.position.copy(pose.position);
      look.copy(pose.look);
      camera.fov = pose.fov;
      camera.updateProjectionMatrix();
      updateShellVisibility();
      camera.lookAt(look);
      renderer.render(scene, camera);
      if (progress < 1) launchRaf = requestAnimationFrame(launchFrame);
      else launchCompleteTimer = window.setTimeout(() => {
        launchCompleteTimer = 0;
        callbacks.current.onOpenReport();
      }, 120);
    };
    const launchReportFromScreen = () => {
      if (launchingReport) return;
      launchingReport = true;
      callbacks.current.onLaunchStart();
      if (reducedMotion) { callbacks.current.onOpenReport(); return; }
      stopIntro();
      stopTour(true);
      stopPan();
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      drag = null;
      tvPress = null;
      callbacks.current.onHover();
      renderer.domElement.style.cursor = 'default';
      launchPath = createReportLaunchPath(camera.position, look, camera.fov, new THREE.Vector3(0, 1.84, -roomLength / 2 + .305));
      launchStartedAt = 0;
      launchRaf = requestAnimationFrame(launchFrame);
    };
    const down = (event: PointerEvent) => {
      if (launchingReport) return;
      if (introActive) {
        const target = pick(event);
        if (target?.kind === 'report') {
          tvPress = { x: event.clientX, y: event.clientY };
          renderer.domElement.setPointerCapture(event.pointerId);
          return;
        }
        if (target?.kind === 'seat') callbacks.current.onSelect(target.seat.id);
        setView();
        return;
      }
      stopTour(true);
      stopPan();
      lastHoverId = undefined;
      callbacks.current.onHover();
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      targetPosition.copy(camera.position);
      targetLook.copy(look);
      drag = { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, button: event.button, moved: false };
      renderer.domElement.style.cursor = 'grabbing';
      renderer.domElement.setPointerCapture(event.pointerId);
    };
    const move = (event: PointerEvent) => {
      if (launchingReport) return;
      if (tvPress) return;
      if (drag) {
        const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
        if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 4) drag.moved = true;
        drag.x = event.clientX; drag.y = event.clientY;
        if (!state.current.firstPerson) {
          if (drag.button === 2 || event.shiftKey) {
            const scale = orbit.radius * .00065;
            orbit.target.x -= dx * scale;
            orbit.target.y = THREE.MathUtils.clamp(orbit.target.y + dy * scale, -.2, 2.8);
          } else {
            orbit.azimuth -= dx * .0025;
            orbit.elevation = THREE.MathUtils.clamp(orbit.elevation + dy * .0025, .18, 1.45);
            if (Math.abs(dx) > .1) tourDirection = dx < 0 ? 1 : -1;
          }
          targetPosition.copy(overviewPosition().add(orbit.target)); targetLook.copy(orbit.target);
          startPan();
        } else {
          targetLook.copy(seatLookAfterDrag(camera.position, targetLook, dx, dy));
          if (Math.abs(dx) > .1) tourDirection = dx < 0 ? 1 : -1;
          startPan();
        }
      } else {
        const target = pick(event);
        const seat = target?.kind === 'seat' ? target.seat : undefined;
        renderer.domElement.style.cursor = target ? 'pointer' : 'grab';
        if (seat?.id !== lastHoverId) {
          lastHoverId = seat?.id;
          callbacks.current.onHover(seat?.id, seat ? { x: event.clientX, y: event.clientY } : undefined);
        }
      }
    };
    const up = (event: PointerEvent) => {
      if (launchingReport) return;
      if (tvPress) {
        const clicked = Math.hypot(event.clientX - tvPress.x, event.clientY - tvPress.y) < 6;
        tvPress = null;
        if (clicked) launchReportFromScreen();
        return;
      }
      if (drag && !drag.moved) {
        const target = pick(event);
        if (target?.kind === 'report') launchReportFromScreen();
        else if (target?.kind === 'seat') { lastHoverId = undefined; callbacks.current.onSelect(target.seat.id); }
      }
      drag = null;
      if (!launchingReport) renderer.domElement.style.cursor = 'grab';
    };
    const cancel = () => { tvPress = null; drag = null; renderer.domElement.style.cursor = 'grab'; };
    const leave = () => { lastHoverId = undefined; callbacks.current.onHover(); if (!drag) renderer.domElement.style.cursor = 'grab'; };
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      if (launchingReport) return;
      if (introActive) {
        setView();
        camera.fov = seatFovAfterWheel(camera.fov, event.deltaY);
        camera.updateProjectionMatrix();
        return;
      }
      stopTour(true);
      stopPan();
      if (state.current.firstPerson) {
        camera.fov = seatFovAfterWheel(camera.fov, event.deltaY);
        camera.updateProjectionMatrix();
      } else {
        orbit.radius = THREE.MathUtils.clamp(orbit.radius * (1 + Math.sign(event.deltaY) * .085), 4, 28);
        targetPosition.copy(overviewPosition().add(orbit.target));
        camera.position.copy(targetPosition);
        camera.lookAt(orbit.target);
      }
      invalidate();
    };
    const context = (e: Event) => e.preventDefault();
    renderer.domElement.addEventListener('pointerdown', down);
    renderer.domElement.addEventListener('pointermove', move);
    renderer.domElement.addEventListener('pointerup', up);
    renderer.domElement.addEventListener('pointercancel', cancel);
    renderer.domElement.addEventListener('pointerleave', leave);
    renderer.domElement.addEventListener('wheel', wheel, { passive: false });
    renderer.domElement.addEventListener('contextmenu', context);
    const resize = () => { const w = container.clientWidth, h = container.clientHeight; if (!w || !h) return; camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h, false); invalidate(); };
    const observer = new ResizeObserver(resize); observer.observe(container); resize();
    if (playIntro) {
      shellSurfaces.forEach(surface => { surface.visible = false; });
      introRaf = requestAnimationFrame(introFrame);
    } else {
      setView();
    }
    return () => {
      lastCamera.current = { position: camera.position.clone(), look: look.clone(), fov: camera.fov };
      updateView.current = null; updateColors.current = null; updateScreen.current = null; observer.disconnect();
      if (raf) cancelAnimationFrame(raf);
      if (launchRaf) cancelAnimationFrame(launchRaf);
      if (launchCompleteTimer) window.clearTimeout(launchCompleteTimer);
      stopPan();
      stopIntro();
      stopTour();
      renderer.domElement.removeEventListener('pointerdown', down); renderer.domElement.removeEventListener('pointermove', move); renderer.domElement.removeEventListener('pointerup', up); renderer.domElement.removeEventListener('pointercancel', cancel); renderer.domElement.removeEventListener('pointerleave', leave); renderer.domElement.removeEventListener('wheel', wheel); renderer.domElement.removeEventListener('contextmenu', context);
      scene.traverse(object => { if (object instanceof THREE.Mesh) { object.geometry.dispose(); const materials = Array.isArray(object.material) ? object.material : [object.material]; materials.forEach(m => m.dispose()); if (object instanceof THREE.InstancedMesh) object.dispose(); } else if (object instanceof THREE.Sprite) object.material.dispose(); });
      boardTexture.dispose(); stoneTexture?.dispose(); carpetTexture?.dispose(); renderer.dispose(); labelLayer.remove(); renderer.domElement.remove();
    };
  }, [room, isDark]);
  return <div ref={host} style={{ width: '100%', height: '100%', touchAction: 'none' }} aria-label="Interactive 3D boardroom" />;
}
