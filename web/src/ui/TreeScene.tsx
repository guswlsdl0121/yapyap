"use client";
// three.js로 그리는 크리스마스트리. highlight에 오너먼트 이름을 주면 그 오너먼트 하나가 크게 빛난다.
import { useEffect, useRef } from "react";
import * as THREE from "three";

const ORNAMENT_COLORS: Record<string, number> = {
  "빨간 장갑": 0xdc2626,
  "초록 리본": 0x22c55e,
  "금빛 종": 0xfbbf24,
  "하얀 눈사람": 0xf8fafc,
  "루돌프 코": 0xef4444,
  "별 장식": 0xfde047,
  "지팡이 사탕": 0xfb7185,
  "솔방울": 0xa16207,
};
const PALETTE = [0xdc2626, 0xfbbf24, 0x60a5fa, 0xf8fafc, 0xfb7185];
const TIERS = [
  { y: 0.2, radius: 1.5, height: 1.4 },
  { y: 1.0, radius: 1.15, height: 1.3 },
  { y: 1.75, radius: 0.8, height: 1.1 },
  { y: 2.4, radius: 0.45, height: 0.8 },
];
const TOP = 3.0;

export function TreeScene({ highlight, height = 200 }: { highlight?: string; height?: number }) {
  const mount = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = mount.current;
    if (!el) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50);
    camera.position.set(0, 1.7, 6.2);
    camera.lookAt(0, 1.45, 0);
    scene.add(new THREE.AmbientLight(0xffffff, 1.1));
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
    sun.position.set(3, 5, 4);
    scene.add(sun);

    const tree = new THREE.Group();
    scene.add(tree);
    const leaf = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.8, flatShading: true });
    for (const t of TIERS) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(t.radius, t.height, 9), leaf);
      cone.position.y = t.y + t.height / 2;
      tree.add(cone);
    }
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.5, 8), new THREE.MeshStandardMaterial({ color: 0x78350f }));
    trunk.position.y = 0;
    tree.add(trunk);
    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22),
      new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xfacc15, emissiveIntensity: 1.2 }),
    );
    star.position.y = TOP + 0.35;
    tree.add(star);

    // 트리 표면을 따라 나선으로 오너먼트를 단다. 트리는 위로 갈수록 좁아지는 원뿔로 근사한다
    const ball = new THREE.SphereGeometry(0.09, 12, 12);
    const count = 22;
    for (let i = 0; i < count; i++) {
      const y = 0.45 + (i / count) * (TOP - 0.7);
      const radius = 1.4 * (1 - y / (TOP + 0.3)) + 0.08;
      const angle = i * 2.4;
      const mesh = new THREE.Mesh(ball, new THREE.MeshStandardMaterial({ color: PALETTE[i % PALETTE.length], roughness: 0.3, metalness: 0.4 }));
      mesh.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      tree.add(mesh);
    }

    let glow: THREE.Mesh | null = null;
    if (highlight) {
      const color = ORNAMENT_COLORS[highlight] ?? 0xfbbf24;
      glow = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 20, 20),
        new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 0.2 }),
      );
      glow.position.set(0, 1.35, 0.98);
      tree.add(glow);
      const lamp = new THREE.PointLight(color, 6, 4);
      lamp.position.copy(glow.position);
      tree.add(lamp);
    }

    const flakes = 160;
    const positions = new Float32Array(flakes * 3);
    for (let i = 0; i < flakes; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 8;
      positions[i * 3 + 1] = Math.random() * 5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 5;
    }
    const snowGeometry = new THREE.BufferGeometry();
    snowGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const snow = new THREE.Points(snowGeometry, new THREE.PointsMaterial({ color: 0xffffff, size: 0.07, transparent: true, opacity: 0.9 }));
    scene.add(snow);

    const resize = () => {
      const width = el.clientWidth;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();

    let frame = 0;
    const timer = new THREE.Timer();
    const tick = () => {
      timer.update();
      const dt = timer.getDelta();
      const t = timer.getElapsed();
      // 강조한 오너먼트가 뒤로 숨지 않도록, 있을 때는 한 바퀴 도는 대신 좌우로만 흔든다
      tree.rotation.y = glow ? Math.sin(t * 0.8) * 0.5 : t * 0.4;
      if (glow) glow.scale.setScalar(1 + Math.sin(t * 3) * 0.15);
      for (let i = 0; i < flakes; i++) {
        positions[i * 3 + 1] -= dt * (0.35 + (i % 5) * 0.08);
        if (positions[i * 3 + 1] < 0) positions[i * 3 + 1] = 5;
      }
      snowGeometry.attributes.position.needsUpdate = true;
      renderer.render(scene, camera);
      frame = requestAnimationFrame(tick);
    };
    if (!still) frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
          object.geometry.dispose();
          (object.material as THREE.Material).dispose();
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [highlight, height]);

  return <div ref={mount} style={{ height }} className="w-full overflow-hidden rounded-3xl bg-gradient-to-b from-[#071426] to-[#12325c]" role="img" aria-label={highlight ? `${highlight} 오너먼트가 빛나는 크리스마스트리` : "크리스마스트리"} />;
}
