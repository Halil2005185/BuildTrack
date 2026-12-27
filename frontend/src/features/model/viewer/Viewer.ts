import { t } from '../../../i18n';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { ModelPart } from '../../../types/model';
import type { Look, LookOf } from '../progress';
import type { RoomView } from './findRooms';
import type { ModelData, ModelLevel } from './modelData';

export interface ViewerBuilding {
  id: string;
  name: string;
  /** Small text under the name, e.g. "42%". */
  note: string;
  data: ModelData;
  look: LookOf;
  /** Buildings of the same site keep their real places. */
  siteId?: string;
  place?: [number, number, number];
  /** A GLB file, shown instead of the model. */
  design?: ArrayBuffer;
}

export interface PickedElement {
  type: string;
  name: string;
  part: ModelPart;
  level: ModelLevel;
}

interface ViewerEvents {
  onOpenBuilding: (id: string) => void;
  onPick: (element: PickedElement | null) => void;
  onDesignProblem: (message: string) => void;
}

interface Placed {
  data: ModelData;
  look: LookOf;
  group: THREE.Group;
  meshes: { mesh: THREE.Mesh; index: number }[];
  size: THREE.Box3;          // the building itself, without its surroundings
  label: HTMLButtonElement;
  siteId?: string;
  place?: [number, number, number];
  design?: Design;
}

/** A GLB file: `scene` is empty until it is read. */
interface Design {
  file: ArrayBuffer;
  scene?: THREE.Group;
  box: THREE.Box3;
  cut: THREE.Plane;   // hides what is above the open floor
}

const GAP = 14;   // metres between buildings
const SOLID = new Set<ModelPart>(['structure', 'floor', 'walls']);   // what a building is made of

// Draws the buildings of a site with three.js. React only tells it what to show.
export class Viewer {
  private readonly events: ViewerEvents;
  private readonly host: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(36, 1, 0.5, 1500);
  private readonly controls: OrbitControls;
  private readonly sky = new THREE.HemisphereLight(0xe3eef7, 0xb8ab98, 2.1);
  private readonly sun = new THREE.DirectionalLight(0xffecd2, 3);
  private readonly ground: THREE.Mesh;
  private readonly labels = document.createElement('div');
  private readonly curtain = document.createElement('div');   // hides the jumps of the tour
  private readonly buildings = new Map<string, Placed>();
  private readonly resizer: ResizeObserver;
  private readonly calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly looks: Record<Exclude<Look, 'hidden'>, THREE.Material>;
  private readonly objects: THREE.Material;   // furniture, trees, ...: shapes without a cut side
  private readonly glass: THREE.Material;
  private readonly highlight: THREE.Mesh;

  private environment: THREE.Texture | null = null;
  private openId: string | null = null;
  private openLevel: number | null = null;
  private surroundings = true;
  private flight: { from: THREE.Vector3; fromTarget: THREE.Vector3; to: THREE.Vector3; toTarget: THREE.Vector3; t: number; seconds: number } | null = null;
  private touring = false;
  private room: RoomView | null = null;   // where the camera stands during the tour
  private inside = false;                  // arrived there: the floors above are back
  private look = { yaw: 0, pitch: 0 };
  private curtainTimer = 0;
  private frame = 0;
  private last = 0;
  private dirty = true;

  constructor(host: HTMLElement, events: ViewerEvents) {
    this.host = host;
    this.events = events;
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.95;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.localClippingEnabled = true;
    const canvas = this.renderer.domElement;
    canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;cursor:grab';
    this.labels.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none';
    this.curtain.style.cssText = 'position:absolute;inset:0;background:#101b2b;opacity:0;transition:opacity .3s;pointer-events:none';
    host.append(canvas, this.labels, this.curtain);

    this.scene.background = new THREE.Color(0xdfe7ed);
    this.scene.fog = new THREE.Fog(0xdfe7ed, 220, 700);
    this.scene.add(this.sky, this.sun, this.sun.target);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.05;

    this.ground = new THREE.Mesh(new THREE.CircleGeometry(900, 64), new THREE.MeshStandardMaterial({ color: 0xcfd3d0, roughness: 1 }));
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.y = -0.4;
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);

    this.looks = {
      finished: solid({ vertexColors: true }),
      concrete: solid({ color: 0xb1aea7 }),
      blockwork: solid({ color: 0xa49a8d }),
      rebar: solid({ color: 0xa04a2c }),
      formwork: solid({ color: 0xd9a44a }),
      planned: new THREE.MeshBasicMaterial({ color: 0x286294, transparent: true, opacity: 0.045, depthWrite: false }),
    };
    this.objects = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true, side: THREE.DoubleSide });
    this.glass = new THREE.MeshStandardMaterial({ color: 0x8fb8c8, roughness: 0.15, flatShading: true, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
    this.highlight = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.MeshBasicMaterial({ color: 0xed6b0b, transparent: true, opacity: 0.6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    );
    this.highlight.visible = false;
    this.highlight.renderOrder = 5;
    this.scene.add(this.highlight);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = !this.calm;
    this.controls.maxPolarAngle = 1.52;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 600;
    this.controls.addEventListener('start', () => { this.flight = null; });

    let down: [number, number] | null = null;
    canvas.addEventListener('pointermove', (event) => {
      if (!this.inside || !event.buttons) return;
      this.look.yaw += event.movementX * 0.004;
      this.look.pitch = THREE.MathUtils.clamp(this.look.pitch + event.movementY * 0.004, -0.9, 0.9);
      this.dirty = true;
    });
    canvas.addEventListener('pointerdown', (event) => { down = [event.clientX, event.clientY]; });
    canvas.addEventListener('pointerup', (event) => {
      if (down && Math.hypot(event.clientX - down[0], event.clientY - down[1]) < 5) this.pick(event);
      down = null;
    });

    this.resizer = new ResizeObserver(() => this.resize());
    this.resizer.observe(host);
    this.resize();
    this.frame = requestAnimationFrame(this.tick);
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    clearTimeout(this.curtainTimer);
    this.resizer.disconnect();
    this.controls.dispose();
    for (const id of [...this.buildings.keys()]) this.remove(id);
    this.ground.geometry.dispose();
    this.highlight.geometry.dispose();
    for (const material of [...Object.values(this.looks), this.objects, this.glass, this.ground.material as THREE.Material, this.highlight.material as THREE.Material]) material.dispose();
    this.environment?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.labels.remove();
    this.curtain.remove();
  }

  /** Shows these buildings, side by side. Only what changed is built again. */
  setBuildings(list: ViewerBuilding[]) {
    let moved = false;
    for (const id of [...this.buildings.keys()]) if (!list.some((b) => b.id === id)) { this.remove(id); moved = true; }
    for (const building of list) {
      let placed = this.buildings.get(building.id);
      if (placed && (placed.data !== building.data || placed.siteId !== building.siteId)) { this.remove(building.id); placed = undefined; }
      if (!placed) { placed = this.add(building); moved = true; }
      placed.look = building.look;
      if (placed.design?.file !== building.design) this.setDesign(placed, building);
      const [name, note] = placed.label.children;
      name.textContent = building.name;
      note.textContent = building.note;
    }
    if (moved) {
      this.arrange(list.map((b) => b.id));
      this.clearPick();
      this.flyHome(this.buildings.size > 0);
    }
    this.refresh();
  }

  /** null = the whole site. */
  openBuilding(id: string | null) {
    if (this.openId === id) return;
    this.openId = id;
    this.openLevel = null;
    this.clearPick();
    this.refresh();
    this.flyHome();
  }

  /** Opens a level of the open building like a doll's house; null = the whole building. */
  openFloor(level: number | null) {
    if (this.openLevel === level) return;
    this.openLevel = level;
    this.clearPick();
    this.refresh();
    this.flyHome();
  }

  showSurroundings(show: boolean) {
    this.surroundings = show;
    this.refresh();
  }

  // ---------- tour ----------

  /** The camera moves by itself: around what is open, or inside a room. null = the tour is over. */
  setTour(tour: { room?: RoomView } | null) {
    if (!tour && !this.touring) return;
    this.touring = !!tour;
    const room = tour?.room ?? null;
    const before = this.room;
    if (room && room === before) {
      clearTimeout(this.curtainTimer);
      this.curtain.style.opacity = '0';
      return;
    }
    this.controls.autoRotate = this.touring && !room && !this.calm;
    this.controls.autoRotateSpeed = this.openLevel === null ? 1.5 : 0.8;
    this.controls.enabled = !room;
    if (room && !before && !this.calm) {
      // From above, down into the room.
      this.room = room;
      this.enterRoom(false);
    } else if (room || before) {
      this.behindCurtain(() => {
        this.room = room;
        if (room) return this.enterRoom(true);
        this.leaveRoom();
      });
    } else {
      this.flyHome();
    }
  }

  private behindCurtain(change: () => void) {
    clearTimeout(this.curtainTimer);
    this.flight = null;
    this.curtain.style.opacity = '1';
    this.curtainTimer = window.setTimeout(() => {
      change();
      this.curtain.style.opacity = '0';
    }, this.calm ? 0 : 320);
  }

  private enterRoom(jump: boolean) {
    const group = this.openId ? this.buildings.get(this.openId)?.group : undefined;
    if (!this.room || !group) return;
    const eye = new THREE.Vector3(...this.room.position).add(group.position);
    this.look = { yaw: this.room.yaw - 0.45, pitch: -0.08 };
    if (jump) {
      this.camera.position.copy(eye);
      this.arrive();
    } else {
      const ahead = new THREE.Vector3(0, 0, -4).applyEuler(new THREE.Euler(this.look.pitch, this.look.yaw, 0, 'YXZ')).add(eye);
      this.flight = { from: this.camera.position.clone(), fromTarget: this.controls.target.clone(), to: eye, toTarget: ahead, t: 0, seconds: 2.6 };
    }
  }

  private arrive() {
    this.inside = true;
    this.setLens(68, 0.08);
    this.sky.groundColor.set(0xfff6ea);   // rooms are lit by their floor and walls too
    this.sky.intensity = 3;
    this.refresh();
  }

  private leaveRoom() {
    this.inside = false;
    this.setLens(36, 0.5);
    this.sky.groundColor.set(0xb8ab98);
    this.sky.intensity = 2.1;
    this.refresh();
    this.flyHome(true);
  }

  private setLens(fov: number, near: number) {
    this.camera.fov = fov;
    this.camera.near = near;
    this.camera.updateProjectionMatrix();
  }

  // ---------- buildings ----------

  private add(building: ViewerBuilding): Placed {
    const group = new THREE.Group();
    const size = new THREE.Box3();
    const meshes = building.data.meshes.map((data, index) => {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(data.position, 3));
      geometry.setAttribute('color', new THREE.BufferAttribute(linear(data.color), 3, true));
      geometry.setIndex(new THREE.BufferAttribute(data.index, 1));
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
      if (data.level >= 0 && SOLID.has(data.part)) size.union(geometry.boundingBox!);
      const mesh = new THREE.Mesh(geometry, this.looks.finished);
      mesh.receiveShadow = true;
      group.add(mesh);
      return { mesh, index };
    });
    if (size.isEmpty()) size.set(new THREE.Vector3(-5, 0, -5), new THREE.Vector3(5, 5, 5));
    this.scene.add(group);

    const label = document.createElement('button');
    label.type = 'button';
    label.className = 'absolute top-0 left-0 flex cursor-pointer items-baseline gap-2 whitespace-nowrap rounded-md border border-line bg-surface px-3 py-2 text-sm font-semibold text-primary shadow-sm hover:bg-brand-light';
    label.style.pointerEvents = 'auto';
    const note = document.createElement('span');
    note.className = 'font-mono text-xs font-normal text-muted';
    label.append(document.createElement('span'), note);
    label.addEventListener('click', () => this.events.onOpenBuilding(building.id));
    this.labels.append(label);

    const placed: Placed = { data: building.data, look: building.look, group, meshes, size, label, siteId: building.siteId, place: building.place };
    this.buildings.set(building.id, placed);
    return placed;
  }

  private remove(id: string) {
    const placed = this.buildings.get(id);
    if (!placed) return;
    for (const { mesh } of placed.meshes) mesh.geometry.dispose();
    this.removeDesign(placed);
    this.scene.remove(placed.group);
    placed.label.remove();
    this.buildings.delete(id);
  }

  // ---------- realistic designs (GLB files) ----------

  private setDesign(placed: Placed, { name, design: file }: ViewerBuilding) {
    this.removeDesign(placed);
    if (!file) return;
    const design: Design = { file, box: new THREE.Box3(), cut: new THREE.Plane(new THREE.Vector3(0, -1, 0), Infinity) };
    placed.design = design;
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(file.slice(0), '').then(({ scene }) => {
      if (placed.design !== design) return freeDesign(scene);   // replaced or closed meanwhile
      this.fitDesign(design, scene, placed.size);
      placed.group.add(scene);
      design.scene = scene;
      this.refresh();
      this.flyHome();
    }).catch((error: unknown) => {
      console.error(error);
      if (placed.design === design) this.events.onDesignProblem(t('The design of {0} could not be shown. Try exporting it again as glTF Binary (.glb).', name));
    });
  }

  private removeDesign(placed: Placed) {
    if (placed.design?.scene) {
      placed.group.remove(placed.design.scene);
      freeDesign(placed.design.scene);
    }
    placed.design = undefined;
  }

  // Puts the design where the building stands. Files made in centimetres or millimetres are made smaller.
  private fitDesign(design: Design, scene: THREE.Group, building: THREE.Box3) {
    const extent = new THREE.Box3().setFromObject(scene).getSize(new THREE.Vector3());
    const largest = Math.max(extent.x, extent.y, extent.z);
    if (largest > 1500) scene.scale.multiplyScalar(largest > 15000 ? 0.001 : 0.01);
    scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(scene);
    const from = box.getCenter(new THREE.Vector3());
    const to = building.getCenter(new THREE.Vector3());
    // A file with its own ground level at 0 (it has something below 0) keeps it.
    const move = new THREE.Vector3(to.x - from.x, box.min.y < 0 && box.max.y > 0 ? 0 : -box.min.y, to.z - from.z);
    scene.position.add(move);
    design.box = box.translate(move);

    this.environment ??= roomLight(this.renderer);
    scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.castShadow = object.receiveShadow = true;
      for (const material of materialsOf(object)) {
        material.clippingPlanes = [design.cut];
        if (material instanceof THREE.MeshStandardMaterial) { material.envMap = this.environment; material.envMapIntensity = 0.45; }
      }
    });
  }

  /** The box of what is shown now: the design if there is one, or the model. */
  private boxOf(placed: Placed): THREE.Box3 {
    return placed.design?.scene ? placed.design.box : placed.size;
  }

  // Rows of blocks. A block is one building, or all buildings that came from one site file:
  // those keep their real places. BuildTrack doesn't know where the others really stand.
  private arrange(ids: string[]) {
    const blocks = new Map<string, Placed[]>();
    for (const id of ids) {
      const placed = this.buildings.get(id)!;
      const key = placed.siteId && placed.place ? placed.siteId : id;
      blocks.set(key, [...(blocks.get(key) ?? []), placed]);
    }
    const list = [...blocks.values()].map((members) => {
      const box = new THREE.Box3();
      for (const m of members) {
        const [x, y, z] = members.length > 1 && m.place ? m.place : [0, 0, 0];
        m.group.position.set(x, y, z);
        box.union(m.size.clone().translate(m.group.position));
        if (members.length > 1) for (const { mesh, index } of m.meshes) if (m.data.meshes[index].level < 0) box.union(mesh.geometry.boundingBox!.clone().translate(m.group.position));
      }
      return { members, middle: box.getCenter(new THREE.Vector3()), size: box.getSize(new THREE.Vector3()) };
    });
    const columns = Math.ceil(Math.sqrt(list.length));
    let z = 0;
    for (let start = 0; start < list.length; start += columns) {
      const row = list.slice(start, start + columns);
      const depth = Math.max(...row.map((block) => block.size.z));
      let x = -(row.reduce((sum, block) => sum + block.size.x, 0) + GAP * (row.length - 1)) / 2;
      for (const { members, middle, size } of row) {
        const move = new THREE.Vector3(x + size.x / 2 - middle.x, 0, z + depth / 2 - middle.z);
        for (const m of members) m.group.position.add(move);
        x += size.x + GAP;
      }
      z += depth + GAP;
    }
    for (const b of this.buildings.values()) b.group.position.z -= (z - GAP) / 2;
  }

  /** Gives every mesh the look it should have now. */
  private refresh() {
    const opened = this.openId ? this.buildings.get(this.openId) : undefined;
    const openLevel = this.inside ? null : this.openLevel;   // seen from inside, the building is whole
    const aboveGround = !opened || openLevel === null || opened.data.levels[openLevel].y >= -0.1;
    for (const [id, placed] of this.buildings) {
      const open = this.openId === id;
      // The rest of the same site is the surroundings of the open building.
      const beside = !open && !!opened?.siteId && opened.siteId === placed.siteId && this.surroundings && aboveGround;
      placed.group.visible = this.openId === null || open || beside;
      const design = placed.design?.scene ? placed.design : undefined;
      if (design) this.cutDesign(placed, design, open ? openLevel : null);
      for (const { mesh, index } of placed.meshes) {
        const data = placed.data.meshes[index];
        if (data.level < 0) {
          mesh.visible = this.openId === null ? !!placed.siteId : beside || (open && this.surroundings && aboveGround);
          mesh.material = data.glass ? this.glass : this.objects;
          mesh.castShadow = data.part === 'surroundings';
          continue;
        }
        const look = placed.look(placed.data.levels[data.level], data.part);
        const cutAway = (beside && openLevel !== null) || open && openLevel !== null && (data.level > openLevel || (data.level === openLevel && data.part === 'ceilings'));
        mesh.visible = !design && look !== 'hidden' && !cutAway && !(data.glass && look === 'planned');
        mesh.material = look === 'planned' ? this.looks.planned : data.glass ? this.glass : look === 'finished' && !SOLID.has(data.part) ? this.objects : this.looks[look === 'hidden' ? 'finished' : look];
        mesh.castShadow = look !== 'planned' && !data.glass;
      }
    }
    // A basement can only be seen without the ground on top of it.
    const levels = this.openId ? this.buildings.get(this.openId)?.data.levels : undefined;
    this.ground.visible = !(levels && openLevel !== null && levels[openLevel].y < -0.1);
    this.lightUp();
  }

  private cutDesign(placed: Placed, design: Design, level: number | null) {
    const y = placed.group.position.y;
    if (level === null) { design.cut.constant = 1e6; return; }
    const { levels, summary } = placed.data;
    const next = levels[level + 1]?.y ?? design.box.max.y;
    // Without an IFC file the real floor heights are not known: share the height of the design equally.
    const top = summary.elements > 0 ? next : design.box.max.y * Math.min(1, ((levels[level].floor ?? 0) + 1) / Math.max(1, summary.floors));
    design.cut.constant = y + top - 0.35;
  }

  // Fits the sun's shadow around what is visible.
  private lightUp() {
    const box = this.visibleBox();
    const middle = box.getCenter(new THREE.Vector3());
    const radius = Math.max(20, box.getSize(new THREE.Vector3()).length() / 2 + (this.surroundings || !this.openId ? 18 : 4));
    this.sun.target.position.copy(middle);
    const high = this.openLevel !== null && !this.inside;
    this.sun.position.copy(middle).add(new THREE.Vector3(-0.55, high ? 1.7 : 1, 0.75).normalize().multiplyScalar(radius * 2));
    Object.assign(this.sun.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius, near: 1, far: radius * 4 });
    this.sun.shadow.camera.updateProjectionMatrix();
    this.renderer.shadowMap.needsUpdate = true;
    this.dirty = true;
  }

  private visibleBox(): THREE.Box3 {
    const box = new THREE.Box3();
    for (const placed of this.buildings.values()) {
      if (placed.group.visible && (this.openId === null || this.buildings.get(this.openId) === placed)) box.union(this.boxOf(placed).clone().translate(placed.group.position));
    }
    if (box.isEmpty()) box.set(new THREE.Vector3(-20, 0, -20), new THREE.Vector3(20, 10, 20));
    return box;
  }

  // ---------- camera ----------

  private flyHome(jump = false) {
    if (this.room) return;   // standing in a room
    const box = this.visibleBox();
    const levels = this.openId ? this.buildings.get(this.openId)?.data.levels : undefined;
    const inside = levels && this.openLevel !== null;
    if (inside) {
      box.min.y = levels[this.openLevel!].y;
      box.max.y = box.min.y + 3;
    } else {
      box.min.y = Math.max(box.min.y, 0);
    }
    const target = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    // Look at the long side of the building.
    const direction = inside
      ? size.x >= size.z ? new THREE.Vector3(-0.12, 1, 0.55) : new THREE.Vector3(0.55, 1, 0.12)
      : size.x >= size.z ? new THREE.Vector3(-0.62, 0.48, 1) : new THREE.Vector3(1, 0.48, 0.62);
    direction.normalize();

    // Far enough to see every corner of the box.
    const forward = direction.clone().negate();
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(right, forward);
    const tanY = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * 0.86;
    const tanX = tanY * this.camera.aspect;
    let distance = 10;
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
      const corner = new THREE.Vector3(x, y, z).sub(target);
      distance = Math.max(distance, Math.max(Math.abs(corner.dot(right)) / tanX, Math.abs(corner.dot(up)) / tanY) - corner.dot(forward));
    }
    const position = target.clone().addScaledVector(direction, distance);
    if (jump || this.calm) {
      this.camera.position.copy(position);
      this.controls.target.copy(target);
      this.flight = null;
    } else {
      this.flight = { from: this.camera.position.clone(), fromTarget: this.controls.target.clone(), to: position, toTarget: target, t: 0, seconds: this.touring ? 1.8 : 0.9 };
    }
    this.dirty = true;
  }

  private resize() {
    const { clientWidth: width, clientHeight: height } = this.host;
    if (!width || !height) return;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.dirty = true;
    if (this.touring) this.flyHome();   // the tour fills the window: fit the picture again
  }

  // ---------- clicking ----------

  private pick(event: PointerEvent) {
    if (this.touring) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const mouse = new THREE.Vector2(((event.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((event.clientY - rect.top) / rect.height) * 2);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(mouse, this.camera);
    const targets: THREE.Object3D[] = [];
    const owner = new Map<THREE.Object3D, { id: string; placed: Placed; index: number }>();
    for (const [id, placed] of this.buildings) {
      if (!placed.group.visible) continue;
      for (const { mesh, index } of placed.meshes) {
        if (!mesh.visible || mesh.material === this.looks.planned) continue;
        targets.push(mesh);
        owner.set(mesh, { id, placed, index });
      }
    }
    const hit = ray.intersectObjects(targets, false)[0];
    this.clearPick();
    // A design has no separate elements; clicking it only opens the building.
    for (const [id, placed] of this.buildings) {
      if (id === this.openId || !placed.group.visible || !placed.design?.scene) continue;
      const near = ray.intersectObject(placed.design.scene, true)[0];
      if (near && (!hit || near.distance < hit.distance)) return this.events.onOpenBuilding(id);
    }
    if (!hit?.face) return this.events.onPick(null);
    const { id, placed, index } = owner.get(hit.object)!;
    if (this.openId !== id) return placed.data.meshes[index].level >= 0 ? this.events.onOpenBuilding(id) : this.events.onPick(null);

    const data = placed.data.meshes[index];
    if (data.level < 0) return this.events.onPick(null);
    const element = data.element[hit.face.a];
    const [type, name] = placed.data.elements[element];
    // The simple model has no separate elements, so there is nothing to point at.
    if (placed.data.summary.elements > 0) {
      const points: number[] = [];
      for (const { mesh, index: i } of placed.meshes) {
        const part = placed.data.meshes[i];
        if (!mesh.visible || part.level !== data.level) continue;
        for (let k = 0; k < part.index.length; k += 3) {
          if (part.element[part.index[k]] !== element) continue;
          for (let c = 0; c < 3; c++) { const v = part.index[k + c] * 3; points.push(part.position[v], part.position[v + 1], part.position[v + 2]); }
        }
      }
      this.highlight.geometry.dispose();
      this.highlight.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
      this.highlight.position.copy(placed.group.position);
      this.highlight.visible = true;
    }
    this.events.onPick({ type, name, part: data.part, level: placed.data.levels[data.level] });
  }

  clearPick() {
    if (this.highlight.visible) this.dirty = true;
    this.highlight.visible = false;
  }

  // ---------- drawing: only when something changed ----------

  private readonly tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick);
    const seconds = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.flight) {
      const f = this.flight;
      f.t = Math.min(1, f.t + seconds / f.seconds);
      const k = f.t < 0.5 ? 4 * f.t ** 3 : 1 - (-2 * f.t + 2) ** 3 / 2;
      this.camera.position.lerpVectors(f.from, f.to, k);
      this.controls.target.lerpVectors(f.fromTarget, f.toTarget, k);
      if (f.t >= 1) {
        this.flight = null;
        if (this.room && !this.inside) this.arrive();
      }
      this.dirty = true;
    }
    if (this.room) {
      // Looking around slowly. On the way in, look at where the flight goes.
      if (this.inside) {
        if (!this.calm) this.look.yaw += seconds * 0.085;
        this.camera.rotation.set(this.look.pitch, this.look.yaw, 0, 'YXZ');
        this.dirty = true;
      } else {
        this.camera.lookAt(this.controls.target);
      }
    } else if (this.controls.update(seconds)) {
      this.dirty = true;
    }
    if (!this.dirty) return;
    this.dirty = false;
    this.renderer.render(this.scene, this.camera);
    this.placeLabels();
  };

  private placeLabels() {
    const { clientWidth: width, clientHeight: height } = this.host;
    const taken: DOMRect[] = [];
    for (const placed of this.buildings.values()) {
      const show = this.openId === null && !this.touring;
      placed.label.style.visibility = show ? 'visible' : 'hidden';
      if (!show) continue;
      const box = this.boxOf(placed);
      const top = box.getCenter(new THREE.Vector3()).setY(box.max.y + 1.5).add(placed.group.position).project(this.camera);
      const x = Math.min(width - placed.label.offsetWidth - 4, Math.max(4, (top.x * 0.5 + 0.5) * width - placed.label.offsetWidth / 2));
      let y = Math.min(height - placed.label.offsetHeight - 4, Math.max(4, (0.5 - top.y * 0.5) * height - placed.label.offsetHeight));
      // Labels don't cover each other: move up until there is room.
      const { offsetWidth: w, offsetHeight: h } = placed.label;
      for (let hit = true; hit;) {
        hit = false;
        for (const other of taken) {
          if (x < other.right + 4 && x + w > other.left - 4 && y < other.bottom + 4 && y + h > other.top - 4) { y = other.top - h - 5; hit = true; }
        }
      }
      taken.push(new DOMRect(x, y, w, h));
      placed.label.style.transform = `translate(${x}px, ${y}px)`;
    }
  }
}

function materialsOf(mesh: THREE.Mesh): THREE.Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
}

function freeDesign(scene: THREE.Object3D) {
  scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.geometry.dispose();
    for (const material of materialsOf(object)) {
      for (const value of Object.values(material)) if (value instanceof THREE.Texture && value.userData.mimeType) value.dispose();
      material.dispose();
    }
  });
}

/** Soft light from all sides, so that metal and glass have something to reflect. */
function roomLight(renderer: THREE.WebGLRenderer): THREE.Texture {
  const generator = new THREE.PMREMGenerator(renderer);
  const texture = generator.fromScene(new RoomEnvironment(), 0.04).texture;
  generator.dispose();
  return texture;
}

/** A matt surface; the inside of a cut wall is drawn dark. */
function solid(options: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.92, flatShading: true, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide, ...options });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      '#include <color_fragment>\n  if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.09, 0.1, 0.12);',
    );
  };
  return material;
}

/** Vertex colours must be linear; the file has normal (sRGB) colours. */
function linear(colors: Uint8Array): Uint8Array {
  return Uint8Array.from(colors, (c) => Math.round(255 * THREE.MathUtils.clamp((c / 255) ** 2.2, 0, 1)));
}
