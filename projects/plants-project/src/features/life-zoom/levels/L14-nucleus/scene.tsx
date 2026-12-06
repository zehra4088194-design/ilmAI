'use client';
import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import { Html } from '@react-three/drei';
import { AdditiveBlending, Raycaster, Vector3, type Camera, type Group, type Object3D } from 'three';
import type { SceneProps } from '../../core/types';
import { getNode } from '../../core/registry';
import { useLZ } from '../../core/store';
import { ELEMENTS } from '../../exploration/catalog';
import { useExplore } from '../../exploration/state';
import { Interactive } from '../../engine/kit/Interactive';
import { focusOnNode } from '../../engine/rig';
import { Bond, Dust, FloatGroup, nucleusPositions, SceneLabel } from '../deepShared';
import { bi } from '../deepData';
import { NUCLEON_RADIUS, placeNucleonGlyph } from './glyph';

function NucleonGlyph({ nucleus, proton }: { nucleus: RefObject<Group | null>; proton: boolean }) {
  const span = useRef<HTMLSpanElement>(null);
  const project = useMemo(() => {
    const ray = new Raycaster(), projected = new Vector3();
    return (label: Object3D, camera: Camera, size: { width: number; height: number }) => {
      const visible = nucleus.current && placeNucleonGlyph(label, camera, nucleus.current, ray);
      if (span.current) span.current.style.visibility = visible ? 'visible' : 'hidden';
      label.getWorldPosition(projected).project(camera);
      return [(projected.x + 1) * size.width / 2, (1 - projected.y) * size.height / 2];
    };
  }, [nucleus]);
  // The projection callback runs every frame, even when a centered glyph stays at the same pixel.
  // Raycasting only the nuclear group ignores decorative dust; glow meshes already opt out of rays.
  return <Html center calculatePosition={project} zIndexRange={[12,0]} style={{pointerEvents:'none'}}>
    <span ref={span} data-lz-node-label data-lz-nucleon={proton?'proton':'neutron'} style={{visibility:'hidden',fontFamily:'monospace',fontWeight:700,color:'#fff0e2',fontSize:13,textShadow:'0 1px 4px #290f19'}}>{proton?'+':'n'}</span>
  </Html>;
}

export function Scene({ quality }: SceneProps) {
  const element=useExplore(s=>s.element),lang=useLZ(s=>s.lang),e=ELEMENTS[element];
  const nucleus=useRef<Group>(null);
  const points=useMemo(()=>nucleusPositions(e.massNumber,.78),[e.massNumber]);
  const protons=useMemo(()=>points.map((_,i)=>Math.floor((i+1)*e.number/e.massNumber)>Math.floor(i*e.number/e.massNumber)),[points,e.number,e.massNumber]);
  const bonds=useMemo(()=>{
    const out:[number,number][]=[];
    for(let a=0;a<points.length;a++)for(let b=a+1;b<points.length;b++)if(Math.hypot(...points[a].map((v,k)=>v-points[b][k]))<.81)out.push([a,b]);
    return out;
  },[points]);
  useLayoutEffect(()=>{
    const p=points.find((_,i)=>protons[i]),n=points.find((_,i)=>!protons[i]);
    const pn=getNode('L14.proton'),nn=getNode('L14.neutron'); if(p&&pn)pn.position=[...p]; if(n&&nn)nn.position=[...n];
    const focused=useLZ.getState().focusedNode;
    if(focused==='L14.proton'||focused==='L14.neutron')focusOnNode(focused);
  },[points,protons]);
  const segments=quality==='low'?14:quality==='high'?32:22;
  return <>
    <ambientLight intensity={.24}/><pointLight position={[-3,4,5]} intensity={18} color="#ffd3a8"/><pointLight position={[3,-1,2]} intensity={10} color="#c4b2ef"/>
    <Dust quality={quality} color="#a078a9" radius={9}/>
    <FloatGroup speed={.45} amplitude={.035}>
      <group ref={nucleus}>
      {bonds.map(([a,b],i)=><Bond key={i} a={points[a]} b={points[b]} radius={.025} color="#7a465f"/>)}
      {points.map((p,i)=><Interactive key={`${element}-${i}`} id={protons[i]?'L14.proton':'L14.neutron'} position={p}>
        <mesh><sphereGeometry args={[NUCLEON_RADIUS,segments,segments]}/><meshStandardMaterial color={protons[i]?'#ff9958':'#9b7ee8'} roughness={.4} metalness={.06} emissive={protons[i]?'#bd4f18':'#5b2b9a'} emissiveIntensity={.12}/></mesh>
        <mesh raycast={()=>undefined}><sphereGeometry args={[.445,12,12]}/><meshBasicMaterial color={protons[i]?'#ffb176':'#b99dff'} blending={AdditiveBlending} transparent opacity={.035} depthWrite={false}/></mesh>
        {(points.length<18||i===points.length-1||i===points.length-2)&&<NucleonGlyph nucleus={nucleus} proton={protons[i]}/>}
      </Interactive>)}
      </group>
    </FloatGroup>
    <SceneLabel main position={[0,3.15,0]} title={bi(`${e.name.en}-${e.massNumber} nucleus`,`${e.name.ur}-${e.massNumber} کا مرکزہ`)} detail={bi('ILLUSTRATIVE NUCLEON ARRANGEMENT','نیوکلیون کی توضیحی ترتیب')} color="#ffddbc"/>
    <Html center position={[0,-2.85,0]} zIndexRange={[14,0]} style={{pointerEvents:'none'}}><div dir={lang==='ur'?'rtl':'ltr'} style={{textAlign:'center',width:'min(70vw,500px)',lineHeight:1.8}}>
      <div style={{display:'flex',justifyContent:'center',gap:28,fontSize:13,fontWeight:600}}><span style={{color:'#ffb27c'}}>{e.number} {lang==='en'?'protons':'پروٹان'} +</span><span style={{color:'#bda8ff'}}>{e.massNumber-e.number} {lang==='en'?'neutrons':'نیوٹران'}</span></div>
      <div style={{color:'#b4a4bd',fontSize:11,marginTop:5}}>{lang==='en'?`Mass number ${e.massNumber} = ${e.number} + ${e.massNumber-e.number}. The nucleus occupies only a tiny part of the atom.`:`کمیتی عدد ${e.massNumber} = ${e.number} + ${e.massNumber-e.number}۔ مرکزہ ایٹم کا انتہائی چھوٹا حصہ گھیرتا ہے۔`}</div>
      <div style={{color:'#8b809d',fontSize:10}}>{lang==='en'?'You reached the deepest model. Orbit, inspect a nucleon, or return to explore a different branch.':'آپ سب سے گہرے نمونے تک پہنچ گئے۔ گھومیں، کوئی نیوکلیون دیکھیں یا واپس جا کر دوسرا راستہ چنیں۔'}</div>
    </div></Html>
  </>;
}
