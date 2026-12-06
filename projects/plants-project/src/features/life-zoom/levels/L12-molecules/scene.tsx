'use client';
import { useLayoutEffect, useMemo, useRef, type ComponentProps } from 'react';
import { Html } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { AdditiveBlending } from 'three';
import type { SceneProps, Vec3 } from '../../core/types';
import { getNode } from '../../core/registry';
import { useLZ } from '../../core/store';
import { ELEMENTS } from '../../exploration/catalog';
import { useExplore } from '../../exploration/state';
import { Interactive } from '../../engine/kit/Interactive';
import { focusOnNode, HOME_DIR, moveToView, rig, savedView, setLevelOverview, type CameraView } from '../../engine/rig';
import { tr } from '../../engine/transition';
import { Bond, Dust, FloatGroup, SceneLabel } from '../deepShared';
import { bi } from '../deepData';
import { ELEMENT_NODE, moleculeGeometry } from './geometry';
import { moleculeAtomRadius, moleculeOverview } from './overview';

// Keep the existing specimen hint above the camera dock at every viewport height.
const hintPosition: NonNullable<ComponentProps<typeof Html>['calculatePosition']> = (_object, _camera, size) => [size.width / 2, size.height - 128];

export function Scene({ quality }: SceneProps) {
  const molecule = useExplore(s => s.molecule);
  const lang = useLZ(s => s.lang);
  const hovered = useLZ(s => s.hoveredNode);
  const focused = useLZ(s => s.focusedNode);
  const model = useMemo(() => moleculeGeometry(molecule), [molecule]);
  const camera = useThree(s => s.camera);
  const width = useThree(s => s.size.width), height = useThree(s => s.size.height);
  const overview = useMemo(() => moleculeOverview(model, width, height, rig.fovBase), [model, width, height]);
  const previousOverview = useRef<CameraView | null>(null);
  const segments = quality === 'low' ? 14 : quality === 'high' ? 32 : 22;
  const many = model.atoms.length > 18;
  useLayoutEffect(() => {
    const previous = previousOverview.current;
    const view = setLevelOverview('L12', overview.position, overview.target);
    previousOverview.current = view;
    // The incoming scene commits after arrive(), and initial intro has no
    // arrival call. Fit it under the transition cover; Back keeps its saved view.
    if (useLZ.getState().currentLevel !== 'L12' || useLZ.getState().focusedNode) return;
    if (rig.locked && (tr.phase === 'out' || tr.to !== 'L12')) return;
    if (!previous && tr.restoreVisit !== null && savedView('L12', tr.restoreVisit)) return;
    const atOverview = previous && Math.abs(rig.goalDist - previous.distance) < 0.0001
      && rig.goalTarget.distanceToSquared(previous.target) < 0.000001
      && (rig.homeDirection || camera.position.clone().sub(previous.target).normalize().dot(HOME_DIR) > 0.9999);
    // Explicit specimen choices already request Reset. A resize must not undo a user's zoom or pan.
    if (!previous || atOverview) moveToView(view);
  }, [overview, camera]);
  useLayoutEffect(() => {
    const seen = new Set<string>();
    for (const a of model.atoms) {
      const id = `L12.${ELEMENT_NODE[a.el]}`;
      if (seen.has(id)) continue; seen.add(id);
      const node = getNode(id); if (node) node.position = [...a.p];
    }
    const focused = useLZ.getState().focusedNode;
    if (focused && seen.has(focused)) focusOnNode(focused);
  }, [model]);
  return <>
    <ambientLight intensity={.3} />
    <pointLight position={[-4,4,5]} color="#a5e4f1" intensity={16} />
    <pointLight position={[4,-2,3]} color="#c4b5fd" intensity={7} />
    <Dust quality={quality} color="#5d9db9" />
    <FloatGroup amplitude={.035} speed={.45}>
      {model.bonds.map(([a,b,o],i) => <Interactive key={`bond-${i}`} id="L12.bond"><Bond a={model.atoms[a].p} b={model.atoms[b].p} color={ELEMENTS[model.atoms[a].el].color} colorB={ELEMENTS[model.atoms[b].el].color} radius={many ? .048 : .075} order={o} /></Interactive>)}
      {model.atoms.map((a,i) => {
        const e=ELEMENTS[a.el], id=`L12.${ELEMENT_NODE[a.el]}`;
        const size = moleculeAtomRadius(a.el, many);
        const show = !many || hovered === id || a.el === 'Mg' || a.el === 'P';
        return <Interactive key={`${molecule}-${i}`} id={id} position={a.p}>
          <mesh><sphereGeometry args={[size,segments,segments]} /><meshStandardMaterial color={e.color} roughness={.36} metalness={.05} emissive={e.color} emissiveIntensity={.055} /></mesh>
          <mesh raycast={()=>undefined}><sphereGeometry args={[size*1.12,12,12]} /><meshBasicMaterial color={e.color} transparent opacity={.025} blending={AdditiveBlending} depthWrite={false} /></mesh>
          {show && <Html center position={[0,0,size+.02]} zIndexRange={[12,0]} style={{pointerEvents:'none'}}><span data-lz-node-label style={{color:a.el==='H'?'#172437':'white',fontSize:many?11:16,fontWeight:700,textShadow:a.el==='H'?'none':'0 1px 3px #000',userSelect:'none'}}>{a.el}</span></Html>}
        </Interactive>;
      })}
    </FloatGroup>
    <SceneLabel main position={[0,3.35,0]} title={model.title} detail={bi(model.formula,model.formula)} color="#c2e8ff" />
    {!focused && <Html center calculatePosition={hintPosition} zIndexRange={[14,0]} style={{pointerEvents:'none'}}>
      <div dir={lang==='ur'?'rtl':'ltr'} style={{width:'min(80vw,520px)',textAlign:'center',color:'#9bb1c6',fontSize:11,lineHeight:1.7}}>{model.note[lang]}<div style={{color:'#61dcd5',fontSize:10,letterSpacing:'.06em'}}>{lang==='en'?'DOUBLE-CLICK AN ATOM TO GO INSIDE':'اندر جانے کے لیے ایٹم پر دو بار کلک کریں'}</div></div>
    </Html>}
  </>;
}
