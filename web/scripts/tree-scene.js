import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { parcelScale } from "../src/domain/drop";

const treeSize = 1.42;

// Reuse the bulbs' vertices for one soft, warm halo pass over the garland.
function garland(tree) {
  const bulb = tree.children.find(obj => obj.material.name === "glow");
  const surface = document.createElement("canvas");
  surface.width = surface.height = 64;
  const ctx = surface.getContext("2d");
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "#ffd665");
  gradient.addColorStop(1, "#ffb23600");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const material = new T.PointsMaterial({
    map: new T.CanvasTexture(surface), transparent: true, opacity: 0.023, depthWrite: false,
  });
  const lights = new T.Points(bulb.geometry, material);
  lights.raycast = () => {};
  tree.add(lights);
  return lights;
}

// The camera orbits the origin. Positions always stay in the tree's local x/z plane.
export function createScene(container, buffer, onPick, onMove) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const canvas = renderer.domElement;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none";
  container.append(canvas);

  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-3, 3, 3, -3, 0.1, 60);
  const sun = new T.DirectionalLight(0xfff1df, 2.05);
  sun.position.set(3.4, 7, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.012;
  sun.shadow.radius = 8;
  sun.shadow.intensity = 0.78;
  const rim = new T.DirectionalLight(0xc2edff, 1.2);
  rim.position.set(-2, 3, -5);
  scene.add(new T.HemisphereLight(0xf2f8ff, 0xbbd9ff, 1.7), sun, rim);

  const ground = new T.Mesh(
    new T.CircleGeometry(5, 48),
    new T.MeshStandardMaterial({ color: 0xe8f2ff }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.012;
  ground.receiveShadow = true;
  const zone = new T.Mesh(
    new T.RingGeometry(0.54, 1.68, 96),
    new T.MeshBasicMaterial({ color: 0x96c4ef, transparent: true, opacity: 0.32 }),
  );
  zone.rotation.x = -Math.PI / 2;
  zone.position.y = -0.01;
  const gifts = new T.Group();
  scene.add(ground, zone, gifts);

  const models = new Map();
  const packages = new Map();
  const plate = new T.TorusGeometry(0.285, 0.022, 8, 40);
  const pointer = new T.Vector2();
  const ray = new T.Raycaster();
  const floor = new T.Plane(new T.Vector3(0, 1, 0));
  const point = new T.Vector3();
  let tree, trunk, lights, active, drag;
  let yaw = 0;
  let items = [];
  let disposed = false;
  let ready = false;

  function draw() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (disposed || !tree || !width || !height) return;
    const aspect = width / height;
    const top = 4.122 * treeSize + tree.position.y;
    // Aiming at a stack must not move the camera under the pointer.
    const stack = active ? Math.max(0, ...items.map(item => item.active ? 0 : item.y)) : 0;
    const center = active ? 0.68 + stack / 2 : top / 2 - 0.23;
    const span = Math.max(active ? 4.7 + stack * 0.58 : top + 0.65, 4.24 / aspect);
    lights.material.size = 0.19 * height / span;
    camera.top = span / 2;
    camera.bottom = -camera.top;
    camera.right = camera.top * aspect;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    camera.position.set(9 * Math.sin(yaw), center + (active ? 12 : 2.5), 9 * Math.cos(yaw));
    camera.lookAt(0, center, 0);
    renderer.render(scene, camera);
    if (!ready) {
      ready = true;
      container.dispatchEvent(new Event("sceneready"));
    }
  }

  function resize() {
    if (disposed) return;
    renderer.setSize(container.clientWidth, container.clientHeight, false);
    draw();
  }

  function update(next) {
    items = next;
    if (!tree || disposed) return;
    const previous = active;
    active = items.find(item => item.active);
    // Preserve the most recent gift's view when returning to the tree.
    if (!ready && !active) {
      const latest = items.findLast(item => item.mine && item.order > 0);
      if (latest) yaw = Math.atan2(latest.x, latest.z);
    }
    if (previous && !active) yaw = Math.atan2(previous.x, previous.z);
    // Keep the trunk as a landmark without hiding the drop area behind branches.
    tree.scale.setScalar(active ? 0.53 : treeSize);
    // Let users see the target even when the drop sits behind a branch.
    const behind = active && items.some(item => item.z < -0.2 && Math.abs(item.x) < 0.94);
    for (const part of tree.children) {
      if (part.isMesh) {
        part.material.transparent = Boolean(behind);
        part.material.opacity = behind ? 0.22 : 1;
      }
    }
    lights.visible = !active;
    const lift = active ? 0 : Math.max(0, ...items.map(item => item.y - 0.35));
    tree.position.y = lift;
    trunk.position.y = -lift / treeSize;
    trunk.scale.y = 1 + lift / (1.1 * treeSize);
    zone.visible = Boolean(active);
    ground.scale.setScalar(active ? 0.43 : 1);
    canvas.style.cursor = active ? "crosshair" : "grab";

    const ids = new Set(items.map(item => item.id));
    for (const [id, entry] of packages) {
      if (ids.has(id)) continue;
      gifts.remove(entry.group);
      entry.base.material.dispose();
      packages.delete(id);
    }
    for (const item of items) {
      let entry = packages.get(item.id);
      if (!entry) {
        const group = new T.Group();
        const base = new T.Mesh(plate, new T.MeshBasicMaterial());
        base.rotation.x = -Math.PI / 2;
        group.add(base);
        gifts.add(group);
        entry = { group, base };
        packages.set(item.id, entry);
      }
      if (entry.model !== item.model) {
        if (entry.box) entry.group.remove(entry.box);
        entry.box = models.get(item.model).clone();
        entry.box.scale.setScalar(parcelScale);
        entry.group.add(entry.box);
        entry.group.traverse(obj => { obj.userData.giftId = item.id; });
        entry.model = item.model;
      }
      entry.group.position.set(item.x, 0, item.z);
      entry.box.position.set(0, item.y, 0);
      entry.base.position.y = item.active ? item.landingY ?? 0 : item.y;
      entry.base.material.color.set(item.tone || "#387ce6");
      entry.base.scale.setScalar(item.active ? 1.13 : parcelScale);
    }
    renderer.shadowMap.needsUpdate = true;
    draw();
  }

  function aim(event, start = false) {
    const rect = canvas.getBoundingClientRect();
    pointer.set(
      2 * (event.clientX - rect.left) / rect.width - 1,
      1 - 2 * (event.clientY - rect.top) / rect.height,
    );
    ray.setFromCamera(pointer, camera);
    if (!active || !ray.ray.intersectPlane(floor, point)) return;
    if (start) {
      const [hit] = ray.intersectObjects(gifts.children);
      const id = hit?.object.userData.giftId;
      if (id === active.id) {
        // Grabbing an elevated present should preserve its offset from the floor.
        drag.dx = active.x - point.x;
        drag.dz = active.z - point.z;
        return;
      }
      if (id) {
        const { x, z } = packages.get(id).group.position;
        return onMove(x, z);
      }
    }
    onMove(point.x + drag.dx, point.z + drag.dz);
  }

  canvas.onpointerdown = event => {
    if (!ready || drag || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw, dx: 0, dz: 0 };
    if (active) aim(event, true);
  };
  canvas.onpointermove = event => {
    if (drag?.id !== event.pointerId) return;
    if (active) return aim(event);
    yaw = drag.yaw - (event.clientX - drag.x) * 2 * Math.PI / canvas.clientWidth;
    draw();
  };
  canvas.onpointerup = event => {
    if (drag?.id !== event.pointerId) return;
    const tap = Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 6;
    drag = null;
    if (!active && tap) {
      aim(event);
      const [hit] = ray.intersectObjects([gifts, tree]);
      if (hit?.object.userData.giftId) return onPick(hit.object.userData.giftId);
      // Small screens still get a 44px touch target around a visible gift.
      let nearest = 22, id;
      const rect = canvas.getBoundingClientRect();
      for (const entry of packages.values()) {
        const center = entry.box.getWorldPosition(point);
        center.y += 0.22;
        center.project(camera);
        const d = Math.hypot((center.x-pointer.x)*rect.width/2,(center.y-pointer.y)*rect.height/2);
        if (d>=nearest) continue;
        ray.setFromCamera(center,camera);
        const first = ray.intersectObjects([gifts,tree])[0];
        if (first?.object.userData.giftId===entry.box.userData.giftId) {
          nearest = d;
          id = entry.box.userData.giftId;
        }
      }
      if (id) onPick(id);
    }
  };
  canvas.onlostpointercapture = event => {
    if (drag?.id === event.pointerId) drag = null;
  };

  const observer = new ResizeObserver(resize);
  observer.observe(container);
  function fail() {
    if (!disposed) container.dispatchEvent(new Event("sceneerror"));
  }
  canvas.addEventListener("webglcontextlost", fail);
  new GLTFLoader().parseAsync(buffer, "").then(({ scene: source }) => {
    if (disposed) return;
    source.traverse(obj => {
      if (obj.isMesh) obj.castShadow = obj.receiveShadow = true;
    });
    for (const obj of source.children) {
      if (/^\d\d-/.test(obj.name)) models.set(obj.name.slice(0, 2), obj);
    }
    tree = source.getObjectByName("Snow_Tree");
    if (!tree || models.size !== 8) return fail();
    trunk = tree.children.find(obj => obj.material.name === "bark");
    lights = garland(tree);
    scene.add(tree);
    renderer.setSize(container.clientWidth, container.clientHeight, false);
    update(items);
  }).catch(fail);

  function dispose() {
    if (disposed) return;
    disposed = true;
    observer.disconnect();
    canvas.removeEventListener("webglcontextlost", fail);
    const resources = new Set([plate, sun.shadow]);
    if (lights) resources.add(lights.material).add(lights.material.map);
    for (const root of [scene, ...models.values()]) {
      root.traverse(obj => {
        if (obj.isMesh) resources.add(obj.geometry).add(obj.material);
      });
    }
    for (const resource of resources) resource.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  }

  return { update, dispose };
}
