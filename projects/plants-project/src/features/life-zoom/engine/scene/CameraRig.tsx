'use client';
import { useEffect, useRef, type ElementRef } from 'react';
import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { AdditiveBlending, MathUtils, MOUSE, Plane, Raycaster, Spherical, TOUCH, Vector2, Vector3, type Material, type Mesh, type Object3D, type PerspectiveCamera } from 'three';
import { useLZ } from '../../core/store';
import { clearPointerAnchor, clearPush, focusOnNode, nodeFocusFromScene, rig, tickRig } from '../rig';
import { clippedHit } from '../picking';

function taggedNode(object: Object3D): string | null {
  for (let p: Object3D | null = object; p; p = p.parent) {
    if (typeof p.userData.lzNodeId === 'string') return p.userData.lzNodeId;
  }
  return null;
}
function physicalSurface(object: Object3D): boolean {
  const mesh = object as Mesh;
  if (!mesh.isMesh) return false;
  for (let p: Object3D | null = object; p; p = p.parent) if (!p.visible || p.userData.lzFx || p.userData.lzIgnorePick) return false;
  // Existing scenes deliberately use invisible, tagged hit meshes for soil and clouds.
  if (taggedNode(object)) return true;
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  // Faint decorative halos and invisible hit-helpers should not steal the anchor.
  return materials.some((m: Material) => m && m.visible && m.blending !== AdditiveBlending && (!m.transparent || m.opacity > 0.12));
}

/** OrbitControls owns rotation and pan; our rig owns cursor-centred zoom and transitions.
 * Pan deltas are added to the goal target, so damping never pulls the camera back home. */
export function CameraRig() {
  const ctrl = useRef<ElementRef<typeof OrbitControls>>(null);
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const scene = useThree((s) => s.scene);
  const gl = useThree((s) => s.gl);
  const reduced = useLZ((s) => s.reducedMotion);
  const tmp = useRef({
    off: new Vector3(), sph: new Spherical(), lastTarget: new Vector3(), delta: new Vector3(),
    right: new Vector3(), up: new Vector3(), normal: new Vector3(), home: new Vector3(),
    ray: new Raycaster(), pointer: new Vector2(), plane: new Plane(), point: new Vector3(),
  }).current;

  useEffect(() => {
    const c = ctrl.current;
    if (c) { rig.controlsTarget = c.target; tmp.lastTarget.copy(c.target); }
    rig.cameraPosition = camera.position;
    rig.locateNode = (id) => nodeFocusFromScene(scene, id);
    rig.viewportCenter = () => {
      const r = gl.domElement.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    };
    rig.pick = (x, y) => {
      const rect = gl.domElement.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      tmp.pointer.set(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1);
      camera.updateMatrixWorld();
      scene.updateMatrixWorld();
      tmp.ray.setFromCamera(tmp.pointer, camera);
      const hits = tmp.ray.intersectObjects(scene.children, true);
      const hit = hits.find((item) => physicalSurface(item.object) && !clippedHit(item, gl.clippingPlanes));
      if (hit) return { point: hit.point.clone(), nodeId: taggedNode(hit.object), hit: true };
      camera.getWorldDirection(tmp.normal);
      tmp.plane.setFromNormalAndCoplanarPoint(tmp.normal, c?.target ?? rig.goalTarget);
      const point = tmp.ray.ray.intersectPlane(tmp.plane, tmp.point);
      return point ? { point: point.clone(), nodeId: null, hit: false } : null;
    };
    const f = useLZ.getState().focusedNode;
    if (f) focusOnNode(f);
    const unsub = useLZ.subscribe((s, p) => {
      if (s.focusedNode !== p.focusedNode && s.currentLevel === p.currentLevel) focusOnNode(s.focusedNode);
    });
    return () => {
      unsub(); rig.controlsTarget = null; rig.cameraPosition = null;
      rig.pick = null; rig.locateNode = null; rig.viewportCenter = null;
    };
  }, [camera, gl, scene, tmp]);

  const controlChanged = () => {
    const c = ctrl.current;
    if (!c) return;
    tmp.delta.copy(c.target).sub(tmp.lastTarget);
    if (!rig.locked && tmp.delta.lengthSq() > 1e-12) {
      rig.goalTarget.add(tmp.delta);
      clearPointerAnchor();
      rig.lastInteract = performance.now();
    }
    tmp.lastTarget.copy(c.target);
  };

  useFrame((_, delta) => {
    const c = ctrl.current;
    if (!c) return;
    // Keep short camera glides time-based on low-FPS devices, matching transitions.
    const dt = Math.min(delta, 0.25);
    tickRig(dt);
    c.enabled = !rig.locked && !useLZ.getState().openModal;
    const { off, sph } = tmp;
    off.copy(camera.position).sub(c.target);
    if (rig.nudgePanX || rig.nudgePanY) {
      const amount = rig.curDist * dt * 0.65;
      tmp.right.setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(rig.nudgePanX * amount);
      tmp.up.setFromMatrixColumn(camera.matrixWorld, 1).multiplyScalar(rig.nudgePanY * amount);
      rig.goalTarget.add(tmp.right).add(tmp.up);
      clearPointerAnchor();
      rig.lastInteract = performance.now();
    }
    const kT = reduced ? 1 : 1 - Math.exp(-dt * rig.rate);
    c.target.lerp(rig.goalTarget, kT);
    tmp.lastTarget.copy(c.target);
    let d = off.length() || 0.001;
    d = reduced ? rig.goalDist : MathUtils.damp(d, rig.goalDist, rig.rate, dt);
    rig.curDist = d;
    if (rig.nudgeAz || rig.nudgePol) {
      sph.setFromVector3(off);
      sph.theta += rig.nudgeAz * dt * 1.6;
      sph.phi = MathUtils.clamp(sph.phi + rig.nudgePol * dt * 1.2, 0.04, Math.PI - 0.04);
      off.setFromSpherical(sph);
      rig.lastInteract = performance.now();
    }
    if (rig.homeDirection) {
      tmp.home.copy(rig.goalDirection).multiplyScalar(d);
      if (reduced) off.copy(tmp.home);
      else off.lerp(tmp.home, kT);
      if (off.distanceToSquared(tmp.home) < 0.0001) rig.homeDirection = false;
    }
    off.setLength(d);
    camera.position.copy(c.target).add(off);
    const goalFov = rig.fovBase + rig.fovKick;
    const fov = reduced ? rig.fovBase : MathUtils.damp(camera.fov, goalFov, 6, dt);
    const near = Math.max(0.002, Math.min(0.05, d * 0.012));
    if (Math.abs(fov - camera.fov) > 0.005 || Math.abs(near - camera.near) > 0.0001) {
      camera.fov = fov; camera.near = near; camera.updateProjectionMatrix();
    }
    // A microscope should stay where the user leaves it. Scenes animate independently.
    c.autoRotate = false;
  }, -2);

  return (
    <OrbitControls
      ref={ctrl}
      makeDefault
      enablePan
      screenSpacePanning
      enableZoom={false}
      enableDamping={!reduced}
      dampingFactor={0.12}
      rotateSpeed={0.65}
      panSpeed={0.85}
      mouseButtons={{ LEFT: MOUSE.ROTATE, MIDDLE: MOUSE.PAN, RIGHT: MOUSE.PAN }}
      touches={{ ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN }}
      minDistance={0.02}
      maxDistance={10000}
      minPolarAngle={0.04}
      maxPolarAngle={Math.PI - 0.04}
      onChange={controlChanged}
      onStart={() => { rig.lastInteract = performance.now(); rig.homeDirection = false; clearPush(); }}
    />
  );
}
