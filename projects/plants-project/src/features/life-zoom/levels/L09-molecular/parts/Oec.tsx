'use client';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { CylinderGeometry, Quaternion, SphereGeometry, Vector3, type Group, type Mesh } from 'three';
import { Interactive } from '../../../engine/kit';
import type { Vec3 } from '../../../core/types';
import { O2_BOND, WATER_H, merge, oecCluster, water } from '../chem';
import { P } from '../layout';
import { live } from '../sim';
import { Molecule, EL_COLOR, EL_R } from './Mol';
import { Hit, Tag, noRay } from './util';

const SPH = new SphereGeometry(1, 14, 10);
const CYL = new CylinderGeometry(1, 1, 1, 6, 1, true);
const UP = new Vector3(0, 1, 0);
const STICK_D = new Vector3(), STICK_Q = new Quaternion();
const ease = (t: number) => t * t * (3 - 2 * t);
const cl = (x: number) => Math.max(0, Math.min(1, x));
const EXIT = new Vector3(0.3, 0.85, 0.45).normalize().multiplyScalar(3.4);

function setStick(m: Mesh | null, a: Vector3, b: Vector3, r: number, off = 0) {
  if (!m) return;
  const d = STICK_D.subVectors(b, a);
  const l = d.length();
  if (l < 1e-4) { m.scale.setScalar(0.0001); return; }
  m.position.copy(a).addScaledVector(d, 0.5);
  if (off) m.position.z += off;
  m.quaternion.copy(STICK_Q.setFromUnitVectors(UP, d.normalize()));
  m.scale.set(r, l, r);
}

/** The Mn₄CaO₅ cluster (static) + two water molecules that are visibly split into O₂ + 4 H⁺ during S₃→S₀. */
export function Oec() {
  const { mol, waterSites } = useMemo(() => oecCluster(), []);
  const bulk = useMemo(() => {
    const W = water();
    return merge(P.bulkWater.map((p, i) => ({ mol: W, pos: p, rotZ: i ? 0.5 : -0.4 })));
  }, []);
  const root = useRef<Group>(null);
  const O = useRef<(Mesh | null)[]>([]);
  const H = useRef<(Mesh | null)[]>([]);
  const BS = useRef<(Mesh | null)[]>([]);
  const OO = useRef<(Mesh | null)[]>([]);
  const tmp = useMemo(() => ({ a: new Vector3(), b: new Vector3(), h: new Vector3(), M: new Vector3(), ax: new Vector3(), home: new Vector3() }), []);
  const sites = useMemo(() => [waterSites[0]!, waterSites[1]!].map((s) => new Vector3(...s)), [waterSites]);

  useFrame(() => {
    const k = live.kok;
    const rx = k.j === 3 ? k.p : 0;
    const u1 = ease(cl(rx / 0.55));
    const lift = ease(cl((rx - 0.62) / 0.38));
    const arrive = ease(k.dock);
    const { a, b, h, M, ax } = tmp;
    M.copy(sites[0]!).add(sites[1]!).multiplyScalar(0.5);
    ax.copy(sites[1]!).sub(sites[0]!).normalize();
    const vis = k.dock < 1 ? arrive : 1;
    for (let i = 0; i < 2; i++) {
      const site = sites[i]!;
      const tgt = b.copy(M).addScaledVector(ax, (i ? 1 : -1) * O2_BOND / 2);
      a.copy(site).lerp(tgt, u1).addScaledVector(EXIT, lift);
      a.y += (1 - arrive) * 1.6;
      const oScale = EL_R.O * (1 - lift * 0.0) * vis;
      const om = O.current[i];
      if (om) { om.position.copy(a); om.scale.setScalar(Math.max(0.0001, oScale)); }
      const home = tmp.home.copy(a);
      for (let j = 0; j < 2; j++) {
        const hv = WATER_H[j]!;
        const out = (j ? 1 : -1);
        h.set(hv[0] * (i ? -1 : 1), hv[1], hv[2]).add(home);
        h.x += out * u1 * 1.1;
        h.y += u1 * 0.9;
        const keep = (1 - u1) * vis;
        const hm = H.current[i * 2 + j];
        if (hm) { hm.position.copy(h); hm.scale.setScalar(Math.max(0.0001, EL_R.H * keep)); }
        setStick(BS.current[i * 2 + j] ?? null, home, h, keep > 0.05 ? 0.032 * keep : 0);
      }
    }
    const o0 = O.current[0]?.position, o1 = O.current[1]?.position;
    const show = u1 > 0.92 ? 1 : 0;
    if (o0 && o1) {
      setStick(OO.current[0] ?? null, o0, o1, 0.03 * show, 0.045);
      setStick(OO.current[1] ?? null, o0, o1, 0.03 * show, -0.045);
    }
    if (root.current) root.current.visible = true;
  });

  return (
    <group>
      <Molecule mol={bulk} />
      <group position={P.oec} ref={root}>
        <Molecule mol={mol} radius={1.15} stick={0.04} />
        {[0, 1].map((i) => (
          <mesh key={`o${i}`} ref={(r) => { O.current[i] = r; }} geometry={SPH} raycast={noRay}>
            <meshStandardMaterial color={EL_COLOR.O} emissive={EL_COLOR.O} emissiveIntensity={0.25} />
          </mesh>
        ))}
        {[0, 1, 2, 3].map((i) => (
          <mesh key={`h${i}`} ref={(r) => { H.current[i] = r; }} geometry={SPH} raycast={noRay}>
            <meshStandardMaterial color={EL_COLOR.H} />
          </mesh>
        ))}
        {[0, 1, 2, 3].map((i) => (
          <mesh key={`s${i}`} ref={(r) => { BS.current[i] = r; }} geometry={CYL} raycast={noRay}>
            <meshStandardMaterial color="#cbd5e1" />
          </mesh>
        ))}
        {[0, 1].map((i) => (
          <mesh key={`d${i}`} ref={(r) => { OO.current[i] = r; }} geometry={CYL} raycast={noRay}>
            <meshStandardMaterial color="#fb7185" emissive="#fb7185" emissiveIntensity={0.5} />
          </mesh>
        ))}
        <Interactive id="L09.oec-mn-cluster">
          <Hit r={1.0} />
          <Tag owner="L09.oec-mn-cluster" pos={[0, 1.3, 0.6]} text="Mn₄CaO₅" />
        </Interactive>
        <Interactive id="L09.o2-release">
          <Hit r={0.9} pos={[EXIT.x * 0.85, EXIT.y * 0.85, EXIT.z * 0.85]} />
          <Tag owner="L09.o2-release" pos={[EXIT.x, EXIT.y + 0.8, EXIT.z]} text="O₂" />
        </Interactive>
      </group>
      <Interactive id="L09.water-molecule">
        {P.bulkWater.map((p, i) => <Hit key={i} r={0.9} pos={p as Vec3} />)}
        <Tag owner="L09.water-molecule" pos={[P.bulkWater[0]![0], P.bulkWater[0]![1] + 1.0, P.bulkWater[0]![2]]} text="H₂O  (104.5°)" />
      </Interactive>
    </group>
  );
}
