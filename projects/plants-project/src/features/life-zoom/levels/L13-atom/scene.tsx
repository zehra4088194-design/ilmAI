'use client';
import { useMemo, useRef } from 'react';
import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, Color, type Points } from 'three';
import type { SceneProps } from '../../core/types';
import { useLZ } from '../../core/store';
import { ELEMENTS } from '../../exploration/catalog';
import { useExplore } from '../../exploration/state';
import { Interactive } from '../../engine/kit/Interactive';
import { Dust, nucleusPositions, randomSeed, SceneLabel } from '../deepShared';
import { bi } from '../deepData';

export function Scene({ quality }: SceneProps) {
  const element=useExplore(s=>s.element), lang=useLZ(s=>s.lang), e=ELEMENTS[element];
  const pointCount=quality==='low'?1800:quality==='high'?9000:4800;
  const cloud=useRef<Points>(null);
  const time=useRef(0);
  const data=useMemo(()=>{
    const random=randomSeed(e.number*137), pos=new Float32Array(pointCount*3), colors=new Float32Array(pointCount*3);
    const c1=new Color('#4dcfed'),c2=new Color('#a488ff');
    const total=e.electrons.reduce((a,b)=>a+b,0);
    for(let i=0;i<pointCount;i++){
      let u=random()*total, shell=0;
      for(;shell<e.electrons.length-1;shell++){u-=e.electrons[shell];if(u<=0)break;}
      // Radial probability samples; a teaching approximation for all multi-electron atoms.
      const radius=Math.min(4.1,(-Math.log(Math.max(1e-7,random()*random()*random()))/3)*(.6+shell*.8));
      const z=2*random()-1, az=random()*Math.PI*2, r=Math.sqrt(1-z*z);
      pos[i*3]=radius*r*Math.cos(az);pos[i*3+1]=radius*r*Math.sin(az);pos[i*3+2]=radius*z;
      const col=c1.clone().lerp(c2,shell/Math.max(1,e.electrons.length-1));col.toArray(colors,i*3);
    }
    return {pos,colors};
  },[pointCount,e]);
  const nucleons=useMemo(()=>nucleusPositions(e.massNumber,.2),[e.massNumber]);
  useFrame((_,dt)=>{if(!cloud.current||useLZ.getState().reducedMotion)return;time.current+=Math.min(dt,.05);cloud.current.material && (cloud.current.rotation.y=Math.sin(time.current*.09)*.045);});
  return <>
    <ambientLight intensity={.5}/><pointLight position={[-3,4,5]} intensity={15} color="#8ccaff"/><pointLight position={[2,-2,2]} intensity={8} color="#c4a2ff"/>
    <Dust quality={quality} color="#7f83ba"/>
    <points ref={cloud} raycast={()=>undefined}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[data.pos,3]}/><bufferAttribute attach="attributes-color" args={[data.colors,3]}/></bufferGeometry>
      <pointsMaterial size={quality==='low'?.032:.022} vertexColors transparent opacity={.7} depthWrite={false} blending={AdditiveBlending} sizeAttenuation/>
    </points>
    <Interactive id="L13.nucleus">
      {nucleons.map((p,i)=><mesh key={i} position={p}><sphereGeometry args={[.105,quality==='low'?10:18,quality==='low'?10:18]}/><meshStandardMaterial color={i<e.number?'#ffad65':'#ac8ef8'} emissive={i<e.number?'#d36423':'#6240aa'} emissiveIntensity={.24} roughness={.42} metalness={.05}/></mesh>)}
      <mesh><sphereGeometry args={[Math.max(.25,.2*Math.cbrt(e.massNumber)),20,20]}/><meshBasicMaterial color="#ffdba7" transparent opacity={.025} depthWrite={false}/></mesh>
    </Interactive>
    <SceneLabel main position={[0,3.15,0]} title={bi(`${e.name.en} · ${e.massNumber}`,`${e.name.ur} · ${e.massNumber}`)} detail={bi('NEUTRAL ATOM · SCHEMATIC ELECTRON DENSITY','غیر باردار ایٹم · الیکٹرانی کثافت کا خاکہ')} color="#d3d3ff"/>
    <SceneLabel position={[0,-.75,1]} title={bi('Nucleus · zoom inside','مرکزہ · اندر جائیں')} detail={bi('Enlarged for visibility','نمایاں کرنے کے لیے بڑا کیا گیا')} color="#ffe0b0"/>
    <Html center position={[0,-3.25,0]} zIndexRange={[14,0]} style={{pointerEvents:'none'}}><div style={{width:'min(70vw,530px)',textAlign:'center',fontSize:11,color:'#b6bfd9',lineHeight:1.8}} dir={lang==='ur'?'rtl':'ltr'}>
      <div style={{fontFamily:'monospace',fontSize:14,color:'#dde5ff'}}>{e.number} p⁺ &nbsp; {e.massNumber-e.number} n &nbsp; {e.number} e⁻</div>
      <div>{lang==='en'?`Electron shells: ${e.electrons.join(' · ')}. Dots show probability samples, not individual electrons.`:`الیکٹرانی خول: ${e.electrons.join(' · ')}۔ نقطے احتمال کے نمونے ہیں، الگ الیکٹران نہیں۔`}</div>
      <div style={{fontSize:10,color:'#7d8faa'}}>{lang==='en'?'Cloud and nucleus sizes are exaggerated independently; no fixed electron paths are shown.':'بادل اور مرکزے کے سائز الگ الگ بڑھائے گئے ہیں؛ الیکٹرانوں کے مقررہ راستے نہیں دکھائے گئے۔'}</div>
    </div></Html>
  </>;
}
