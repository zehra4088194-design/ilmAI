'use client';
import { useEffect, useLayoutEffect, useMemo, useRef, type ComponentProps } from 'react';
import { Edges, Html, RoundedBox } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { BackSide, CatmullRomCurve3, Color, Matrix4, Quaternion, Vector3, type Group, type InstancedMesh } from 'three';
import type { SceneProps, Vec3 } from '../../core/types';
import { useLZ } from '../../core/store';
import { useExplore } from '../../exploration/state';
import type { MaterialId } from '../../exploration/catalog';
import { Interactive } from '../../engine/kit/Interactive';
import { Bond, Dust, FloatGroup, randomSeed, SceneLabel } from '../deepShared';
import { bi } from '../deepData';
import { makeCutawayRim } from '../specimenGeometry';
import { HOME_DIR, moveToView, rig, savedView, setLevelOverview, type CameraView } from '../../engine/rig';
import { tr } from '../../engine/transition';
import { materialOverview, specimenBounds } from './overview';

const hintPosition: NonNullable<ComponentProps<typeof Html>['calculatePosition']> = (_object, _camera, size) => [size.width / 2, size.height - 128];

const info:Record<MaterialId,{title:{en:string;ur:string};note:{en:string;ur:string}}>={
  plant:{title:bi('Living plant tissue','زندہ نباتاتی بافت'),note:bi('Choose a wall, membrane, protein, or DNA','دیوار، جھلی، پروٹین یا ڈی این اے چنیں')},
  animal:{title:bi('Inside animal tissue','حیوانی بافت کے اندر'),note:bi('Animal cells have membranes, but no cellulose walls','حیوانی خلیوں میں جھلی ہوتی ہے، سیلولوز کی دیوار نہیں')},
  water:{title:bi('A volume of water','پانی کا ایک حصہ'),note:bi('Representative molecular neighbourhood · enlarged','سالموں کے پڑوس کا نمائندہ منظر · بڑا کیا گیا')},
  air:{title:bi('A sample of air','ہوا کا ایک نمونہ'),note:bi('Sparse gas particles · spacing is illustrative','دور دور گیس کے ذرات · فاصلوں کا توضیحی نمونہ')},
  mineral:{title:bi('Inside a mineral grain','معدنی دانے کے اندر'),note:bi('Crystal cutaway with an enlarged atomic network motif','قلم کا کٹا ہوا منظر اور ایٹمی جالی کی بڑی اکائی')},
  cellulose:{title:bi('Cellulose fibres','سیلولوز کے ریشے'),note:bi('Aligned chains form a strong microfibril','متوازی زنجیریں مضبوط باریک ریشہ بناتی ہیں')},
  protein:{title:bi('A folded protein','تہہ شدہ پروٹین'),note:bi('Illustrative fold · inspect one amino-acid building block','تہہ کا توضیحی نمونہ · امینو ایسڈ کی ایک اکائی دیکھیں')},
  dna:{title:bi('DNA double helix','ڈی این اے کا دوہرا پیچ'),note:bi('Illustrative helix · inspect one nucleotide','پیچ کا توضیحی نمونہ · ایک نیوکلیوٹائڈ دیکھیں')},
  lipid:{title:bi('A membrane bilayer','جھلی کی دوہری تہہ'),note:bi('Water-facing heads · inward-facing fatty tails','پانی کی طرف سر · اندر کی طرف چکنائی والی دُمیں')},
  sugar:{title:bi('Sugar at a smaller scale','شکر چھوٹے پیمانے پر'),note:bi('Representative sugar crystal · enter a glucose molecule','شکر کا نمائندہ قلم · گلوکوز کے سالمے میں جائیں')},
  pigment:{title:bi('A neighbourhood of pigments','رنگ دار سالموں کا پڑوس'),note:bi('Inspect the magnesium-containing core of chlorophyll','کلوروفل کا میگنیشیم والا مرکزی حصہ دیکھیں')},
  plasma:{title:bi('Ionised matter','آئن زدہ مادہ'),note:bi('Free electrons and ions · neutral atom reference inside','آزاد الیکٹران اور آئن · اندر غیر باردار ایٹم کا حوالہ')},
};

function CutawayRim({ membrane = false }: { membrane?: boolean }) {
  const geometry = useMemo(() => membrane ? makeCutawayRim(3.95, 3.25, .33, .035) : makeCutawayRim(4.2, 3.5, .36, .105), [membrane]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} position={[0, 0, membrane ? .805 : .955]}>
    <meshStandardMaterial color={membrane ? '#8dcadf' : '#78d4ac'} roughness={.48} metalness={.02} emissive={membrane ? '#1b485b' : '#1c5d45'} emissiveIntensity={.13} />
  </mesh>;
}

function Tissue({animal,quality}:{animal:boolean;quality:SceneProps['quality']}){
  const seg=quality==='low'?14:24;
  const cells=useMemo(()=>{
    const list:Vec3[]=[];
    for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++)if(x||y)list.push([x*3.05+(y%2?.5:0),y*2.55,-1.5]);
    return list;
  },[]);
  return <>
    {cells.map((p,i)=><Interactive id={animal?'L11.membrane':'L11.cell-wall'} position={p} key={i}>
      {animal?<mesh scale={[1.55,1.15,.7]}><sphereGeometry args={[1,seg,seg]}/><meshPhysicalMaterial color="#b98dd9" transparent opacity={.1} roughness={.3} side={BackSide} depthWrite={false}/></mesh>:
      <RoundedBox args={[2.9,2.4,1.05]} radius={.25} smoothness={2}><meshStandardMaterial color="#2e8b6c" transparent opacity={.07} roughness={.6} depthWrite={false} side={BackSide}/></RoundedBox>}
    </Interactive>)}
    <group name="lz-central-cell">
    <Interactive id={animal?'L11.membrane':'L11.cell-wall'}>
      {animal?<mesh scale={[2.1,1.7,1.05]}><sphereGeometry args={[1,seg,seg]}/><meshPhysicalMaterial color="#c09bdd" transparent opacity={.1} depthWrite={false} roughness={.2} side={BackSide}/></mesh>:
      <><RoundedBox args={[4.2,3.5,1.9]} radius={.36} smoothness={3}><meshStandardMaterial color="#40c591" transparent opacity={.16} roughness={.5} depthWrite={false} side={BackSide}/></RoundedBox><CutawayRim /></>}
    </Interactive>
    {!animal&&<Interactive id="L11.membrane"><RoundedBox args={[3.95,3.25,1.6]} radius={.33} smoothness={2}><meshBasicMaterial color="#97b9ef" transparent opacity={.04} depthWrite={false} side={BackSide}/></RoundedBox><CutawayRim membrane /></Interactive>}
    <Interactive id="L11.cytoplasm" position={[0,-.25,-.3]}><mesh scale={[1.75,1.35,.45]}><sphereGeometry args={[1,seg,seg]}/><meshStandardMaterial color={animal?'#5a7ca9':'#3e9a89'} transparent opacity={.16} depthWrite={false} roughness={.3}/></mesh></Interactive>
    <Interactive id="L11.nucleus" position={[-.6,.25,.4]}><mesh><sphereGeometry args={[.68,seg,seg]}/><meshPhysicalMaterial color="#a286e8" transparent opacity={.32} depthWrite={false} roughness={.23} side={BackSide}/></mesh><mesh position={[.14,.08,.2]}><sphereGeometry args={[.2,seg,seg]}/><meshStandardMaterial color="#d4a1ee" emissive="#8044a7" emissiveIntensity={.25}/></mesh></Interactive>
    <group position={[-.6,.25,.65]} scale={.15}><Helix quality={quality}/></group>
    <Interactive id="L11.protein" position={[1.1,.65,.45]}><group scale={.2}><Fold quality={quality}/></group></Interactive>
    <Interactive id="L11.water" position={[.65,-.9,.45]}><mesh scale={[.63,.38,.38]}><sphereGeometry args={[1,seg,seg]}/><meshPhysicalMaterial color="#65bce9" transparent opacity={.45} roughness={.15} metalness={.12}/></mesh></Interactive>
    {Array.from({length:5},(_,i)=><Interactive id="L11.water" key={i} position={[Math.cos(i*1.35)*1.45,Math.sin(i*1.35)*1.1,-.04]} rotation={[.1,0,i*1.2]}><mesh scale={[.25,.15,.12]}><sphereGeometry args={[1,14,14]}/><meshStandardMaterial color="#78b7cd" emissive="#245461" emissiveIntensity={.15}/></mesh></Interactive>)}
    <SceneLabel position={[-.6,.95,1]} title={bi('Nucleus / DNA','مرکزہ / ڈی این اے')} color="#d2bafa"/>
    <SceneLabel position={[1.2,1.2,.7]} title={bi('Protein','پروٹین')} color="#ffcca5"/>
    </group>
  </>;
}

function Liquid({air=false,plasma=false,quality}:{air?:boolean;plasma?:boolean;quality:SceneProps['quality']}){
  const ref=useRef<Group>(null),t=useRef(0);
  const count=air?16:plasma?22:quality==='low'?30:52;
  const seeds=useMemo(()=>{const r=randomSeed(air?33:plasma?19:87);return Array.from({length:count},(_,i)=>({p:[(r()-.5)*6,(r()-.5)*4.5,(r()-.5)*3] as Vec3,phase:r()*6.28,rot:r()*6.28,s:i%3?1:.8}));},[count,air,plasma]);
  useFrame((_,dt)=>{if(!ref.current||useLZ.getState().reducedMotion)return;t.current+=Math.min(dt,.05);ref.current.children.forEach((g,i)=>{const s=seeds[i];if(!s)return;g.position.x=s.p[0]+Math.sin(t.current*.35+s.phase)*.14;g.position.y=s.p[1]+Math.cos(t.current*.3+s.phase)*.14;});});
  return <group ref={ref}>{seeds.map((s,i)=><group key={i} position={s.p} rotation={[s.rot*.2,s.rot*.5,s.rot]}>
    <Interactive id={plasma?(i%2===0?'L11.free-electron':'L11.plasma'):air?(i%5===0?'L11.oxygen-gas':'L11.gas'):'L11.water'}>
      {plasma?<mesh><sphereGeometry args={[i%2===0?.07:.19,12,12]}/><meshStandardMaterial color={i%2===0?'#7be8ff':'#ffbf73'} emissive={i%2===0?'#44badf':'#da6e27'} emissiveIntensity={.6}/></mesh>:air?<>
        <mesh position={[-.16,0,0]}><sphereGeometry args={[.17,12,12]}/><meshStandardMaterial color={i%5?'#759df4':'#ed827d'} roughness={.3}/></mesh>
        <mesh position={[.16,0,0]}><sphereGeometry args={[.17,12,12]}/><meshStandardMaterial color={i%5?'#759df4':'#ed827d'} roughness={.3}/></mesh>
      </>:<>
        <mesh><sphereGeometry args={[.22,12,12]}/><meshStandardMaterial color="#de7983" roughness={.25} emissive="#6f283d" emissiveIntensity={.12}/></mesh>
        <mesh position={[.22,-.17,0]}><sphereGeometry args={[.13,10,10]}/><meshStandardMaterial color="#dceffc" roughness={.3}/></mesh>
        <mesh position={[-.22,-.17,0]}><sphereGeometry args={[.13,10,10]}/><meshStandardMaterial color="#dceffc" roughness={.3}/></mesh>
      </>}
    </Interactive>
  </group>)}</group>;
}

function Crystal({sugar=false}:{sugar?:boolean}){
  return <>
    <Interactive id={sugar?'L11.specimen':'L11.mineral'}>
      {Array.from({length:9},(_,i)=>{const a=i*2.4;return <mesh key={i} position={[Math.cos(a)*(i?1.7:0),Math.sin(a)*(i?1.35:0),-.65+(i%3)*.45]} rotation={[.4+i*.2,.2+i*.13,.1+i*.4]} scale={[.7+(i%2)*.3,1.2+(i%3)*.3,.7]}>
        {sugar?<boxGeometry args={[1.2,1.2,1.2]}/>:<cylinderGeometry args={[.1,.75,2.4,6]}/>}
        <meshPhysicalMaterial color={sugar?'#eed9a1':'#73c6d2'} metalness={.08} roughness={.13} transparent opacity={.4} depthWrite={false}/><Edges color={sugar?'#ffedbc':'#b0f3f1'} threshold={12}/>
      </mesh>;})}
    </Interactive>
    {!sugar&&<group position={[0,0,1.5]} scale={.65}>
      <Interactive id="L11.mineral"><mesh><sphereGeometry args={[.32,18,18]}/><meshStandardMaterial color="#d5b694" roughness={.3}/></mesh>
        {([[1,1,1],[-1,-1,1],[-1,1,-1],[1,-1,-1]] as Vec3[]).map((p,i)=><group key={i}><Bond a={[0,0,0]} b={p} radius={.05}/><mesh position={p}><sphereGeometry args={[.25,14,14]}/><meshStandardMaterial color="#eb8084" roughness={.3}/></mesh></group>)}
      </Interactive>
    </group>}
  </>;
}

function Fold({quality}:{quality:SceneProps['quality']}){
  const curve=useMemo(()=>new CatmullRomCurve3(Array.from({length:60},(_,i)=>{const a=i*.37;return new Vector3(Math.sin(a)*1.65+Math.sin(a*.28)*.5,Math.cos(a*.7)*1.65,Math.cos(a)*.65+Math.sin(a*.5)*.5);})),[]);
  return <Interactive id="L11.protein"><mesh><tubeGeometry args={[curve,quality==='low'?96:200,.13,quality==='low'?6:10,false]}/><meshStandardMaterial color="#f3ad7a" emissive="#874b2c" emissiveIntensity={.15} roughness={.25} metalness={.15}/></mesh></Interactive>;
}

function Helix({quality}:{quality:SceneProps['quality']}){
  const steps=20;
  const points=useMemo(()=>Array.from({length:steps},(_,i)=>{const t=i*.52,y=(i-(steps-1)/2)*.26;return [[Math.cos(t)*1.1,y,Math.sin(t)*1.1],[-Math.cos(t)*1.1,y,-Math.sin(t)*1.1]] as [Vec3,Vec3];}),[]);
  const curves=useMemo(()=>[0,1].map(side=>new CatmullRomCurve3(points.map(p=>new Vector3(...p[side])))),[points]);
  return <Interactive id="L11.dna">
    {curves.map((c,i)=><mesh key={i}><tubeGeometry args={[c,quality==='low'?70:140,.12,8,false]}/><meshStandardMaterial color={i?'#9b88e3':'#69d5d1'} roughness={.25} emissive={i?'#482d8a':'#245f78'} emissiveIntensity={.22}/></mesh>)}
    {points.map(([a,b],i)=><group key={i}><Bond a={a} b={[0,a[1],0]} color={i%2?'#f4c479':'#dc8cbe'} radius={.07}/><Bond a={[0,a[1],0]} b={b} color={i%2?'#84b5e6':'#9bc881'} radius={.07}/></group>)}
  </Interactive>;
}

function Fibres({quality}:{quality:SceneProps['quality']}){
  const fibres=useMemo(()=>Array.from({length:quality==='low'?12:24},(_,j)=>{
    const a=j*2.399,r=.3+Math.sqrt(j)*.16;
    return new CatmullRomCurve3(Array.from({length:20},(_,i)=>{const y=(i-9.5)*.28;return new Vector3(Math.cos(a)*r+Math.sin(i*.5+j)*.045,y,Math.sin(a)*r+Math.cos(i*.5+j)*.045);}));
  }),[quality]);
  return <Interactive id="L11.cell-wall"><group rotation={[.25,0,-.5]}>{fibres.map((curve,i)=><mesh key={i}><tubeGeometry args={[curve,40,.065,6,false]}/><meshStandardMaterial color={i%3?'#7cdbb0':'#c3e7b4'} roughness={.45} emissive="#235b44" emissiveIntensity={.1}/></mesh>)}</group></Interactive>;
}

function Bilayer({quality}:{quality:SceneProps['quality']}){
  const columns=quality==='low'?10:16,depth=quality==='low'?3:5,count=columns*depth*2;
  const heads=useRef<InstancedMesh>(null),tails=useRef<InstancedMesh>(null);
  useLayoutEffect(()=>{
    if(!heads.current||!tails.current)return;
    const matrix=new Matrix4(),up=new Vector3(0,1,0),unit=new Vector3(1,1,1),rotation=new Quaternion();
    for(let i=0;i<count;i++){
      const x=(i%columns-(columns-1)/2)*(5.7/(columns-1)),z=(Math.floor(i/columns)%depth-(depth-1)/2)*.4,side=i>=columns*depth?1:-1;
      heads.current.setMatrixAt(i,matrix.compose(new Vector3(x,side*.75,z),new Quaternion(),unit));
      heads.current.setColorAt(i,new Color(side===1?'#9ac9ef':'#b2a0e8'));
      for(let j=0;j<2;j++){
        const dir=j===0?-1:1,a=new Vector3(x+dir*.05,side*.6,z),b=new Vector3(x+dir*.14,side*.06,z+.03),vector=b.clone().sub(a),len=vector.length();
        rotation.setFromUnitVectors(up,vector.normalize());
        tails.current.setMatrixAt(i*2+j,matrix.compose(a.add(b).multiplyScalar(.5),rotation,new Vector3(1,len,1)));
      }
    }
    heads.current.instanceMatrix.needsUpdate=true; if(heads.current.instanceColor)heads.current.instanceColor.needsUpdate=true;
    tails.current.instanceMatrix.needsUpdate=true;heads.current.computeBoundingSphere();tails.current.computeBoundingSphere();
  },[count,columns,depth]);
  return <Interactive id="L11.membrane"><group rotation={[.22,-.15,-.15]}>
    <instancedMesh ref={heads} args={[undefined,undefined,count]}><sphereGeometry args={[.19,12,12]}/><meshStandardMaterial roughness={.3}/></instancedMesh>
    <instancedMesh ref={tails} args={[undefined,undefined,count*2]}><cylinderGeometry args={[.045,.045,1,6]}/><meshStandardMaterial color="#e3be80" roughness={.4}/></instancedMesh>
  </group></Interactive>;
}

function Pigments(){
  return <Interactive id="L11.specimen">{Array.from({length:9},(_,i)=>{const a=i*2.4;return <group key={i} position={[Math.cos(a)*(i?2:0),Math.sin(a)*(i?1.5:0),-(i%3)*.6]} rotation={[i*.2,i*.1,a]}>
    <mesh><torusGeometry args={[.48,.08,8,24]}/><meshStandardMaterial color="#7bd69d" emissive="#296a4d" emissiveIntensity={.22}/></mesh>
    <mesh><sphereGeometry args={[.15,12,12]}/><meshStandardMaterial color="#aadf8a"/></mesh>
    <Bond a={[0,-.45,0]} b={[.1,-1.35,.3]} color="#78ad73" radius={.055}/>
  </group>;})}</Interactive>;
}

export function Scene({quality}:SceneProps){
  const material=useExplore(s=>s.material),lang=useLZ(s=>s.lang),focused=useLZ(s=>s.focusedNode),label=info[material]??info.plant;
  const model = useRef<Group>(null), previousOverview = useRef<CameraView | null>(null);
  const camera = useThree(s => s.camera), width = useThree(s => s.size.width), height = useThree(s => s.size.height);
  useLayoutEffect(() => {
    if (!model.current) return;
    // Surrounding tissue is context; frame the central cell rather than shrinking
    // its useful interior to fit all eight background neighbours.
    const specimen = model.current.getObjectByName('lz-central-cell') ?? model.current;
    const overview = materialOverview(specimenBounds(specimen), width, height, rig.fovBase);
    const previous = previousOverview.current, view = setLevelOverview('L11', overview.position, overview.target);
    previousOverview.current = view;
    // The scene commits after arrive() selected the prior/default overview.
    // Apply this new specimen's fit while the transition cover is still up.
    if (useLZ.getState().currentLevel !== 'L11' || useLZ.getState().focusedNode) return;
    if (rig.locked && (tr.phase === 'out' || tr.to !== 'L11')) return;
    if (!previous && tr.restoreVisit !== null && savedView('L11', tr.restoreVisit)) return;
    const atOverview = previous && Math.abs(rig.goalDist - previous.distance) < .0001
      && rig.goalTarget.distanceToSquared(previous.target) < .000001
      && (rig.homeDirection || camera.position.clone().sub(previous.target).normalize().dot(HOME_DIR) > .9999);
    if (!previous || atOverview) moveToView(view);
  }, [material, quality, width, height, camera]);
  return <>
    <ambientLight intensity={.58}/><pointLight position={[-3,4,5]} color="#a4efd3" intensity={20}/><pointLight position={[4,-2,3]} color="#b3b4fa" intensity={13}/>
    <Dust quality={quality} color={material==='plasma'?'#db9e72':'#70bfb5'} seed={51}/>
    <group ref={model}><FloatGroup amplitude={.035} speed={.5}>
      {(material==='plant'||material==='animal')?<Tissue animal={material==='animal'} quality={quality}/>:material==='water'||material==='air'||material==='plasma'?<Liquid air={material==='air'} plasma={material==='plasma'} quality={quality}/>:material==='mineral'||material==='sugar'?<Crystal sugar={material==='sugar'}/>:material==='protein'?<Fold quality={quality}/>:material==='dna'?<Helix quality={quality}/>:material==='cellulose'?<Fibres quality={quality}/>:material==='lipid'?<Bilayer quality={quality}/>:<Pigments/>}
    </FloatGroup></group>
    <SceneLabel main position={[0,3.45,0]} title={label.title} detail={bi('REPRESENTATIVE INTERIOR · CHOOSE YOUR NEXT DETAIL','نمائندہ اندرونی منظر · اگلی تفصیل چنیں')} color="#c4f4de"/>
    {!focused && <Html center calculatePosition={hintPosition} zIndexRange={[14,0]} style={{pointerEvents:'none'}}><div dir={lang==='ur'?'rtl':'ltr'} style={{width:'min(80vw,500px)',textAlign:'center',fontSize:11,color:'#a5c5c4',lineHeight:1.7}}>{label.note[lang]}</div></Html>}
  </>;
}
