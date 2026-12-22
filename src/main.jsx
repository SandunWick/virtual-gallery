import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PointerLockControls, Text as DreiText, useTexture, Environment, Lightformer, RoundedBox } from '@react-three/drei';
import { Physics, RigidBody, BallCollider, CuboidCollider } from '@react-three/rapier';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import gsap from 'gsap';
import { memories, videoMemory, galleryLayout } from './data/memories';
import { ProximitySystem, useProximity } from './proximity';
import { GoldGlitter } from './GoldGlitter';
import { TheaterCurtain } from './TheaterCurtain';
import { BALLOON_PROFILE, CorridorBalloons, kickBalloon } from './CorridorBalloons';
import './style.css';

const GOLD = '#ad8c55';
const MARBLE_TEXTURE = '/textures/polished-black-marble.webp';
const MARBLE_SLAB_SIZE = 8.4;
const MARBLE_COLOR = new THREE.Color(6, 6, 6);
const LOOK_SENSITIVITY = 0.7;
const FOYER_Z = 5.7;
const FOYER_PITCH = -.26;
const TOUR_START_Z = -1.45;
const RIBBON_Z = 2.55;
const RIBBON_CUT_AT = 1.1;
const WALK_INSIDE_AT = 2.25;
const OPENING_SECONDS = 4.2;
const { centerZ, length: corridorLength, centralWallZ, passageDoorZ, endWallZ } = galleryLayout;
const FOYER_WALL_Z = galleryLayout.frontZ - .5;
const RUNNER_WIDTH = 2.35;
const BENCH_Z = videoMemory.position[2] + 5;
const BENCH_WIDTH = 1.8;
const BENCH_DEPTH = .72;
const BENCH_HALF_WIDTH = BENCH_WIDTH / 2 + .25;
const BENCH_HALF_DEPTH = BENCH_DEPTH / 2 + .25;
const BENCH_EXIT_Z = BENCH_Z - .7;
const STANDING_EYE = 1.65;
const SEATED_EYE = 1.14;
const RUNNER_SECTIONS = [
  [galleryLayout.frontZ - .55, centralWallZ + .32],
  [centralWallZ - .32, endWallZ + .55],
];
const wallJoints = Array.from({ length: Math.ceil(corridorLength / 5.6) }, (_, i) => 4 - i * 5.6);
const corridorSlabEdges = [
  corridorLength / 2,
  ...wallJoints.map(z => z - centerZ).filter(z => Math.abs(z) < corridorLength / 2),
  -corridorLength / 2,
];
function Text(props) { return <DreiText {...props} font="/fonts/gallery.ttf"/>; }
const doorState = { entrance: 0, passage: 0 };
function Box({ position, scale, color = '#161715', metalness = 0, roughness = .8, ...props }) {
  return <mesh position={position} scale={scale} receiveShadow castShadow {...props}><boxGeometry/><meshStandardMaterial color={color} metalness={metalness} roughness={roughness}/></mesh>;
}
function marbleSlab(width, height, depth, seed) {
  const box = new THREE.BoxGeometry(width, height, depth);
  const uv = box.attributes.uv;
  const faceWidths = [depth, depth, width, width, width, width];
  const faceHeights = [height, height, depth, depth, height, height];
  let state = seed;
  const random = () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
  for (let face = 0; face < faceWidths.length; face++) {
    const spanU = faceWidths[face] / MARBLE_SLAB_SIZE;
    const spanV = faceHeights[face] / MARBLE_SLAB_SIZE;
    const startU = random() * (1 - spanU);
    const startV = random() * (1 - spanV);
    const flipU = random() < .5;
    const flipV = random() < .5;
    for (let corner = 0; corner < 4; corner++) {
      const vertex = face * 4 + corner;
      const u = uv.getX(vertex);
      const v = uv.getY(vertex);
      uv.setXY(vertex, startU + (flipU ? 1 - u : u) * spanU, startV + (flipV ? 1 - v : v) * spanV);
    }
  }
  return box;
}
function addMarbleVeinSheen(shader) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
    #ifdef USE_MAP
      // The gold is warmer than the nearly neutral stone in the color map.
      float goldVein = smoothstep(0.012, 0.12, sampledDiffuseColor.r - sampledDiffuseColor.b);
      float nearby = 1.0 - smoothstep(1.2, 3.4, length(vViewPosition));
      float facing = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
      float sheen = mix(0.45, 1.0, smoothstep(0.2, 0.95, facing));
      outgoingLight += vec3(0.20, 0.115, 0.04) * goldVein * nearby * sheen;
    #endif
    #include <opaque_fragment>
  `);
}
function MarbleWall({ position, size: [width, height, depth], seed = 17, slabEdges }) {
  const marble = useTexture(MARBLE_TEXTURE);
  marble.colorSpace = THREE.SRGBColorSpace;
  marble.anisotropy = 4;

  const geometry = React.useMemo(() => {
    if (!slabEdges) return marbleSlab(width, height, depth, seed);
    // Give each existing wall bay its own cut of stone in a single mesh.
    const slabs = slabEdges.slice(1).map((back, index) => {
      const front = slabEdges[index];
      return marbleSlab(width, height, front - back, seed + index * 101)
        .translate(0, 0, (front + back) / 2);
    });
    const merged = mergeGeometries(slabs);
    slabs.forEach(slab => slab.dispose());
    return merged;
  }, [width, height, depth, seed, slabEdges]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  return <mesh position={position} geometry={geometry} receiveShadow castShadow>
    <meshPhysicalMaterial map={marble} color={MARBLE_COLOR} metalness={.55} roughness={.37}
      clearcoat={.35} clearcoatRoughness={.23} onBeforeCompile={addMarbleVeinSheen}/>
  </mesh>;
}
function useVelvetPile() {
  const pile = useTexture('/textures/crimson-velvet.webp');
  pile.colorSpace = THREE.SRGBColorSpace;
  pile.wrapS = pile.wrapT = THREE.MirroredRepeatWrapping;
  pile.anisotropy = 8;
  return pile;
}

function VelvetMaterial({ pile }) {
  return <meshPhysicalMaterial map={pile} bumpMap={pile} bumpScale={.009} roughness={.88}
    sheen={.85} sheenColor="#ba213c" sheenRoughness={.72}
    emissiveMap={pile} emissive="#ffffff" emissiveIntensity={.08}/>;
}

function VelvetRunner({ front, back }) {
  const pile = useVelvetPile();

  const length = front - back;
  const geometry = React.useMemo(() => {
    const surface = new THREE.PlaneGeometry(RUNNER_WIDTH, length);
    const uv = surface.attributes.uv;
    const tileSize = .8;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * RUNNER_WIDTH / tileSize, uv.getY(i) * length / tileSize);
    }
    return surface;
  }, [length]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  return <group position={[0,-.08,(front + back) / 2]}>
    <mesh position={[0,.006,0]} receiveShadow>
      <boxGeometry args={[RUNNER_WIDTH,.012,length]}/>
      <meshStandardMaterial color="#360812" roughness={.94}/>
    </mesh>
    <mesh position={[0,.013,0]} rotation={[-Math.PI / 2,0,0]} geometry={geometry} receiveShadow>
      <VelvetMaterial pile={pile}/>
    </mesh>
  </group>;
}

function TheaterBench() {
  const pile = useVelvetPile();
  return <group position={[0,0,BENCH_Z]}>
    <MarbleWall position={[0,-.015,0]} size={[BENCH_WIDTH - .14,.10,BENCH_DEPTH - .12]} seed={91}/>
    <MarbleWall position={[0,.204,0]} size={[BENCH_WIDTH,.338,BENCH_DEPTH]} seed={91}/>
    <RoundedBox position={[0,.431,0]} args={[BENCH_WIDTH,.116,BENCH_DEPTH]}
      radius={.052} smoothness={4} castShadow receiveShadow>
      <VelvetMaterial pile={pile}/>
    </RoundedBox>
  </group>;
}

function ScreenCurtain(props) {
  const pile = useVelvetPile();
  return <TheaterCurtain position={videoMemory.position} pile={pile} {...props}/>;
}
function Architecture() {
  const floor = React.useMemo(() => {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const ctx = c.getContext('2d'); ctx.fillStyle = '#292a27'; ctx.fillRect(0, 0, 512, 512);
    let seed = 31; const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 120; i++) { ctx.beginPath(); let x = random()*512, y = random()*512; ctx.moveTo(x,y); for (let j=0;j<9;j++) { x+=random()*90; y+=(random()-.48)*70;ctx.lineTo(x,y); } ctx.strokeStyle = `rgba(185,181,161,${random()*.065})`;ctx.lineWidth=random()*1.5;ctx.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(4,corridorLength / 2.32);t.colorSpace=THREE.SRGBColorSpace; return t;
  }, []);
  return <>
    <mesh position={[0,-.08,centerZ]} rotation={[-Math.PI/2,0,0]} receiveShadow><planeGeometry args={[8,corridorLength]}/><meshStandardMaterial map={floor} metalness={.32} roughness={.28}/></mesh>
    {RUNNER_SECTIONS.map(([front, back]) => <VelvetRunner key={front} front={front} back={back}/>)}
    <MarbleWall position={[-4.1,2.5,centerZ]} size={[.3,5,corridorLength]} slabEdges={corridorSlabEdges}/>
    <MarbleWall position={[4.1,2.5,centerZ]} size={[.3,5,corridorLength]} slabEdges={corridorSlabEdges} seed={851}/>
    <Box position={[0,5,centerZ]} scale={[8.4,.2,corridorLength]} color="#0b0c0b"/>
    <MarbleWall position={[0,2.5,endWallZ]} size={[8,5,.3]}/>
    <MarbleWall position={[0,2.5,FOYER_WALL_Z]} size={[8,5,.4]} seed={67}/>
    {[-1,1].map(side => <React.Fragment key={side}>
      <Box position={[side*3.96,.13,centerZ]} scale={[.025,.024,corridorLength-1]} color={GOLD} metalness={.8}/>
      <Box position={[side*3.96,4.68,centerZ]} scale={[.02,.02,corridorLength-1]} color={GOLD} metalness={.8}/>
      {wallJoints.map(z=><Box key={z} position={[side*3.97,2.5,z]} scale={[.025,4.4,.025]} color="#33322b" metalness={.6}/>)}
      <mesh position={[side*3.87,.045,centerZ]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[.026,corridorLength-3]}/><meshBasicMaterial color="#c8a875"/></mesh>
    </React.Fragment>)}
    {Array.from({length:Math.ceil(corridorLength/4.5)},(_,i)=><React.Fragment key={i}><Box position={[0,4.88,3-i*4.5]} scale={[.7,.08,.1]} color="#35342c"/><pointLight position={[0,4.6,3-i*4.5]} color="#efce99" intensity={1.2} distance={5} decay={2}/></React.Fragment>)}
    <RigidBody type="fixed" colliders={false}><CuboidCollider args={[4.2,.2,corridorLength/2]} position={[0,-.28,centerZ]}/><CuboidCollider args={[.2,2.5,corridorLength/2]} position={[-4.15,2.5,centerZ]}/><CuboidCollider args={[.2,2.5,corridorLength/2]} position={[4.15,2.5,centerZ]}/><CuboidCollider args={[4,2.5,.2]} position={[0,2.5,endWallZ]}/><CuboidCollider args={[4,2.5,.2]} position={[0,2.5,FOYER_WALL_Z]}/></RigidBody>
  </>;
}
export function ProximitySpotlight({ active, permanent = false, width = 2.4, height = 1.65 }) {
  const light = useRef();
  const target = React.useMemo(() => new THREE.Object3D(), []);
  useFrame((_, dt) => {
    const intensity = permanent ? 24 : active.current ? 28 : 1.5;
    light.current.intensity = THREE.MathUtils.damp(light.current.intensity, intensity, 2.4, dt);
  });

  return <>
    <primitive object={target}/>
    <Box position={[0,height/2+.535,.21]} scale={[width*.65,.075,.14]} color="#28261f" metalness={.8}/>
    <spotLight ref={light} castShadow={permanent} shadow-mapSize={[1024,1024]} shadow-bias={-.0005}
      position={[0,height/2+.575,.7]} target={target} color="#ffdba2" intensity={2}
      distance={6} angle={.83} penumbra={.8} decay={2}/>
  </>;
}
export function PhotoFrame({ memory, index }) {
  const texture = useTexture(memory.image); texture.colorSpace=THREE.SRGBColorSpace;
  const active=useProximity(memory);
  // Fit the complete photograph within the wall space without cropping or stretching.
  const aspect=texture.image.width/texture.image.height;
  const width=Math.min(memory.centerpiece?2.5:2.25,2.65*aspect), height=width/aspect;
  const matBorder=.045, goldBorder=.05;
  return <group position={memory.position} rotation={memory.rotation}>
    <Box position={[0,0,-.05]} scale={[width+2*(matBorder+goldBorder)+.04,height+2*(matBorder+goldBorder)+.04,.13]} color="#30291d" metalness={.85} roughness={.3}/>
    <Box position={[0,0,.022]} scale={[width+2*(matBorder+goldBorder),height+2*(matBorder+goldBorder),.05]} color={GOLD} metalness={.72} roughness={.28}/>
    <Box position={[0,0,.055]} scale={[width+2*matBorder,height+2*matBorder,.025]} color="#111111" metalness={0} roughness={1}/>
    <mesh position={[0,0,.074]}><planeGeometry args={[width,height]}/><meshStandardMaterial map={texture} roughness={.65} emissiveMap={texture} emissive="#ffffff" emissiveIntensity={memory.centerpiece?.12:.025}/></mesh>
    <Text position={[-width/2,-height/2-.295,.08]} anchorX="left" fontSize={.065} color="#c1ad88" letterSpacing={.15}>{memory.centerpiece ? 'THE CENTERPIECE' : String(memory.displayNumber ?? index+1).padStart(2,'0')}   /   {memory.title.toUpperCase()}</Text>
    <Text position={[-width/2,-height/2-.465,.08]} anchorX="left" fontSize={.054} color="#8d8d80">{memory.description}</Text>
    <ProximitySpotlight active={active} permanent={memory.centerpiece} width={width} height={height}/>
  </group>;
}
export function CentralArtworkWall() {
  return <><MarbleWall position={[0,2.25,centralWallZ]} size={[3.5,4.5,.42]}/><Box position={[0,.045,centralWallZ]} scale={[3.6,.08,.55]} color={GOLD} metalness={.8}/><RigidBody type="fixed"><CuboidCollider position={[0,2.25,centralWallZ]} args={[1.75,2.25,.24]}/></RigidBody></>;
}
export function SlidingGlassDoor({ id, z }) {
  const left=useRef(),right=useRef(),progress=useRef({value:0});
  const animate = value => gsap.to(progress.current,{value,duration:1.5,ease:'power2.inOut',overwrite:true});
  useProximity({id,position:[0,0,z],activationDistance:4.5,deactivationDistance:6,onActivate:()=>animate(1),onDeactivate:()=>animate(0)});
  useEffect(()=>()=>gsap.killTweensOf(progress.current),[]);
  useFrame(()=>{ left.current.position.x=-1.9-progress.current.value*3.6;right.current.position.x=1.9+progress.current.value*3.6;doorState[id]=progress.current.value; });
  return <group position={[0,0,z]}>
    <Box position={[0,4.42,0]} scale={[8,.16,.3]} color={GOLD} metalness={.8}/>
    {[-1,1].map(s=><Box key={s} position={[s*3.92,2.2,0]} scale={[.12,4.4,.3]} color={GOLD} metalness={.8}/>)}
    {[left,right].map((ref,i)=><group ref={ref} key={i} position={[i?1.9:-1.9,2.2,0]}>
      <mesh><boxGeometry args={[3.8,4.3,.045]}/><meshPhysicalMaterial color="#a4b2a4" transparent opacity={.12} roughness={.12} metalness={.15} depthWrite={false}/></mesh>
      {[-1,1].map(s=><React.Fragment key={s}><Box position={[s*1.87,0,0]} scale={[.035,4.3,.07]} color={GOLD} metalness={.85}/><Box position={[0,s*2.12,0]} scale={[3.8,.035,.07]} color={GOLD} metalness={.85}/></React.Fragment>)}
      {[-.12,0,.12].map(y=><Box key={y} position={[0,y, .03]} scale={[3.72,.008,.005]} color="#a4926d" metalness={.7}/>)}
      <Box position={[i?-1.68:1.68,0,.08]} scale={[.025,.6,.05]} color={GOLD} metalness={.8}/>
    </group>)}
    {id !== 'entrance' && <Text position={[0,4.7,.15]} fontSize={.09} color="#b9a47e" letterSpacing={.3}>THE STORY CONTINUES</Text>}
  </group>;
}

const RIBBON_SEGMENTS = 22;
const RIBBON_STEP = 1 / 120;
const RIBBON_SPACING = 1.65 / RIBBON_SEGMENTS;

function RibbonHalf({ side, openingTime }) {
  const elapsed = useRef(0);
  const cloth = React.useMemo(() => {
    const nodes = Array.from({ length: RIBBON_SEGMENTS + 1 }, (_, i) =>
      new THREE.Vector3(-side * i * RIBBON_SPACING, 0, 0));
    const previous = nodes.map((node, i) => node.clone().add(
      new THREE.Vector3(0, .004 * i / RIBBON_SEGMENTS, side * .009 * (i / RIBBON_SEGMENTS) ** 2)));
    const geometry = new THREE.PlaneGeometry(1.65, .18, RIBBON_SEGMENTS, 1).translate(.825, 0, 0);
    if (side === 1) {
      geometry.scale(-1, 1, 1);
      geometry.computeVertexNormals();
    }
    return { nodes, previous, geometry, offset: new THREE.Vector3(), velocity: new THREE.Vector3() };
  }, [side]);
  useEffect(() => () => cloth.geometry.dispose(), [cloth]);

  useFrame(() => {
    const time = Math.min(3, openingTime.current - RIBBON_CUT_AT);
    if (elapsed.current + RIBBON_STEP > time) return;
    const { nodes, previous, geometry, offset, velocity } = cloth;
    // Integrate gravity and a damped flutter while each segment keeps its length.
    while (elapsed.current + RIBBON_STEP <= time) {
      elapsed.current += RIBBON_STEP;
      for (let i = 1; i <= RIBBON_SEGMENTS; i++) {
        const node = nodes[i];
        velocity.subVectors(node, previous[i]).multiplyScalar(.982);
        previous[i].copy(node);
        node.add(velocity);
        node.y -= 9.81 * RIBBON_STEP ** 2;
        node.z += Math.sin(i * .37 - elapsed.current * 18 + side) * 9 * Math.exp(-elapsed.current * 2) * RIBBON_STEP ** 2;
      }
      for (let pass = 0; pass < 8; pass++) {
        for (let i = 1; i <= RIBBON_SEGMENTS; i++) {
          const a = nodes[i - 1], b = nodes[i];
          offset.subVectors(b, a);
          const length = offset.length();
          offset.multiplyScalar((length - RIBBON_SPACING) / Math.max(length, .0001));
          if (i > 1) a.addScaledVector(offset, .5);
          b.addScaledVector(offset, i === 1 ? -1 : -.5);
          b.y = Math.max(-1.14, b.y);
        }
      }
    }
    const positions = geometry.attributes.position;
    for (let i = 0; i <= RIBBON_SEGMENTS; i++) {
      const point = nodes[i];
      offset.subVectors(nodes[Math.min(i + 1, RIBBON_SEGMENTS)], nodes[Math.max(i - 1, 0)]);
      offset.set(side * offset.y, -side * offset.x, 0).normalize();
      const twist = Math.sin(i * .28 - time * 15) * Math.exp(-time * 1.5) * (i / RIBBON_SEGMENTS) * .65;
      offset.multiplyScalar(.09 * Math.cos(twist));
      offset.z = .09 * Math.sin(twist);
      positions.setXYZ(i, point.x + offset.x, Math.max(-1.2, point.y + offset.y), point.z + offset.z);
      positions.setXYZ(i + RIBBON_SEGMENTS + 1, point.x - offset.x, Math.max(-1.2, point.y - offset.y), point.z - offset.z);
    }
    positions.needsUpdate = true;
    geometry.computeVertexNormals();
  });

  return <mesh geometry={cloth.geometry} frustumCulled={false}>
    <meshPhysicalMaterial side={THREE.DoubleSide} color="#a90728" roughness={.34} sheen={.75}
      sheenColor="#f9435d" emissive="#37000a" emissiveIntensity={.65}/>
  </mesh>;
}

function OpeningRibbon({ openingTime }) {
  return <group position={[0,0,RIBBON_Z]}>
    {[-1, 1].map(side => <group key={side} position={[side * 1.65, 0, 0]}>
      <mesh position={[0,.024,0]}><cylinderGeometry args={[.16,.19,.065,24]}/><meshStandardMaterial color="#3c2d1b" metalness={.65} roughness={.35}/></mesh>
      <mesh position={[0,.61,0]}><cylinderGeometry args={[.027,.033,1.16,16]}/><meshStandardMaterial color={GOLD} metalness={.72} roughness={.26}/></mesh>
      <mesh position={[0,1.2,0]}><sphereGeometry args={[.052,16,12]}/><meshStandardMaterial color={GOLD} metalness={.72} roughness={.26}/></mesh>
      <group position={[0,1.13,0]}>
        <RibbonHalf side={side} openingTime={openingTime}/>
      </group>
    </group>)}
  </group>;
}

function FoyerSpotlight({ position, aim, intensity, angle }) {
  const target = React.useMemo(() => new THREE.Object3D(), []);
  return <>
    <primitive object={target} position={aim}/>
    <mesh position={[position[0],4.87,position[2]]}>
      <cylinderGeometry args={[.095,.075,.065,20]}/>
      <meshStandardMaterial color="#343027" metalness={.55} roughness={.53}/>
    </mesh>
    <spotLight position={position} target={target} color="#ffd19b" intensity={intensity}
      distance={6} angle={angle} penumbra={.72} decay={2}/>
  </>;
}

function BirthdayBanner() {
  const { size } = useThree();
  const reducedMotion = useRef(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const { fabric, geometry } = React.useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#19120f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#926b3a';
    ctx.lineWidth = 3;
    ctx.strokeRect(16, 16, 992, 224);
    ctx.font = 'italic 124px Georgia';
    ctx.fillStyle = '#f4d59c';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Happy Birthday', 512, 134, 925);
    const fabric = new THREE.CanvasTexture(canvas);
    fabric.colorSpace = THREE.SRGBColorSpace;
    fabric.anisotropy = 4;
    return { fabric, geometry: new THREE.PlaneGeometry(3.7, .925, 44, 10) };
  }, []);
  useEffect(() => () => { fabric.dispose(); geometry.dispose(); }, [fabric, geometry]);

  useFrame(({ clock }) => {
    if (reducedMotion.current) return;
    const positions = geometry.attributes.position;
    const time = clock.elapsedTime * 2.1;
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const unfurled = (x + 1.85) / 3.7;
      const wave = x * 3.1 - time;
      positions.setZ(i, unfurled * (.18 * Math.sin(wave) + .05 * Math.sin(2 * wave)));
    }
    positions.needsUpdate = true;
    geometry.computeVertexNormals();
  });

  return <mesh geometry={geometry} position={[0,2.29,.35]} scale={Math.min(1, size.width / size.height * 1.2)}>
    <meshPhysicalMaterial map={fabric} emissiveMap={fabric} emissive="#ffffff" emissiveIntensity={.78}
      roughness={.69} sheen={.55} sheenColor="#a67b40" side={THREE.DoubleSide}/>
  </mesh>;
}

const FLOOR_BALLOONS = [
  [-.29, 4.96, .26, true],
  [.65, 4.33, .21, false],
  [.14, 3.73, .31, true],
  [-.78, 3.35, .19, false],
  [-2.63, 2.85, .25, true],
  [-3.21, 2.29, .20, false],
  [-2.04, 2.19, .17, true],
  [1.9, 3.22, .29, false],
  [2.68, 2.65, .23, true],
  [.58, 3.04, .18, true],
  [-.37, 2.21, .23, false],
  [.35, 1.53, .21, true],
  [1.08, 2.09, .27, false],
  [-1.44, 3.57, .22, true],
  [-2.17, 3.86, .30, false],
  [-3.31, 3.38, .26, false],
  [-3.58, 1.52, .19, true],
  [2.57, 3.69, .25, true],
  [3.31, 2.01, .29, false],
  [1.8, 1.5, .17, true],
  [-2.9, 3.91, 0.17, true],
  [-0.98, 2.52, 0.23, false],
  [1.18, 2.69, 0.18, true],
  [1.63, 4.13, 0.16, false],
  [-1.37, 1.63, 0.23, true],
  [1.76, 4.76, 0.25, false],
  [-1.54, 4.98, 0.18, true],
  [3.37, 1.25, 0.19, false],
  [-0.92, 4.22, 0.2, true],
  [3.21, 3.52, 0.28, false],
  [0.96, 3.74, 0.25, true],
  [0.37, 2.33, 0.25, false],
  [-2.99, 4.41, 0.18, true],
  [2.3, 1.89, 0.16, false],
  [2.76, 4.51, 0.21, true],
  [-0.55, 1.28, 0.23, false],
  [3.37, 4.96, 0.28, true],
  [3.42, 4.21, 0.26, false],
  [0.04, 2.94, 0.2, true],
  [-2.01, 3.17, 0.21, false],
];
function FloorBalloons({ phase }) {
  const bodies = useRef([]);
  const lastPosition = useRef(new THREE.Vector3(0, 1.65, FOYER_Z));
  const reducedMotion = useRef(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const shape = React.useMemo(() => new THREE.LatheGeometry(BALLOON_PROFILE, 36), []);
  useEffect(() => () => shape.dispose(), [shape]);

  useFrame(({ camera, clock }, delta) => {
    const previous = lastPosition.current;
    const dx = camera.position.x - previous.x;
    const dz = camera.position.z - previous.z;
    const travel = Math.hypot(dx, dz);
    previous.copy(camera.position);
    const walking = phase !== 'landing' && travel >= .001;
    const dt = Math.min(delta, .05);

    for (let i = 0; i < FLOOR_BALLOONS.length; i++) {
      const body = bodies.current[i];
      if (!body) continue;
      const { x, y, z } = body.translation();
      const radius = FLOOR_BALLOONS[i][2];
      const velocity = body.linvel();
      const rollingSpeed = Math.hypot(velocity.x, velocity.z);
      if (!reducedMotion.current && rollingSpeed < .045 && y < radius + .02) {
        // Uneven drafts gently roll grounded balloons without lifting them.
        const mass = body.mass();
        const time = clock.elapsedTime;
        const gust = .25 + .75 * Math.sin(time * .24 + z * .8 + i * .37) ** 2;
        const airX = Math.sin(time * .47 + z * .6 + i * .67) * .062 * gust;
        const airZ = Math.cos(time * .37 + x * .8 + i * .41) * .05 * gust;
        body.applyImpulse({ x: airX * mass * dt, y: 0, z: airZ * mass * dt }, true);
        const roll = mass * radius * dt * .35;
        body.applyTorqueImpulse({ x: airZ * roll, y: 0, z: -airX * roll }, true);
      }
      if (!walking) continue;
      const offsetX = x - camera.position.x;
      const offsetZ = z - camera.position.z;
      if (Math.hypot(offsetX, offsetZ) > radius + .52) continue;

      kickBalloon(body, radius, offsetX, offsetZ, dx / travel, dz / travel, velocity);
    }
  });

  return FLOOR_BALLOONS.map(([x, z, radius, gold], i) => <RigidBody key={i}
    ref={body => { bodies.current[i] = body; }} colliders={false} position={[x, radius - .066, z]}
    linearDamping={1.35} angularDamping={1.85} gravityScale={.62}>
    <BallCollider args={[radius]} density={.16} restitution={.56} friction={.32}/>
    <group rotation={[.3 + i * .44, i * .8, .95 + i * .34]}>
      <mesh geometry={shape} scale={radius} receiveShadow>
        <meshPhysicalMaterial color={gold ? '#d1a149' : '#222025'} metalness={gold ? .23 : 0}
          roughness={.42} clearcoat={.35} clearcoatRoughness={.32}/>
      </mesh>
      <mesh position={[0,-radius * 1.07,0]} rotation={[Math.PI,0,0]}>
        <cylinderGeometry args={[radius * .095,radius * .042,radius * .1,16]}/>
        <meshStandardMaterial color={gold ? '#bc9042' : '#221d22'} roughness={.44}/>
      </mesh>
    </group>
  </RigidBody>);
}

function BirthdayCake() {
  const flames = useRef([]);
  const candleLight = useRef();
  const reducedMotion = useRef(window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  useFrame(({ clock }) => {
    if (reducedMotion.current) return;
    const time = clock.elapsedTime;
    let brightness = 0;
    for (let i = 0; i < flames.current.length; i++) {
      const flame = flames.current[i];
      if (!flame) continue;
      const flicker = .62 * Math.sin(time * 11 + i * 2.1) + .38 * Math.sin(time * 19.5 + i * 3.4);
      const draft = Math.sin(time * 2.6 + i * .45);
      flame.rotation.set(.19 * Math.sin(time * 5.4 + i), 0, .2 * draft + .12 * flicker);
      flame.scale.set(1 - flicker * .12, 1 + flicker * .19, 1 - flicker * .12);
      brightness += flicker;
    }
    if (candleLight.current) candleLight.current.intensity = .95 + brightness * .14;
  });

  return <group position={[.42,.72,.12]}>
    <mesh position={[0,.022,0]}><cylinderGeometry args={[.33,.32,.045,40]}/><meshStandardMaterial color={GOLD} metalness={.65} roughness={.32}/></mesh>
    {[{ radius: .265, y: .15, height: .22 }, { radius: .18, y: .35, height: .18 }].map(tier =>
      <group key={tier.y} position={[0,tier.y,0]}>
        <mesh><cylinderGeometry args={[tier.radius,tier.radius,tier.height,40]}/><meshStandardMaterial color="#edcda2" roughness={.75}/></mesh>
        <mesh position={[0,-tier.height / 2 + .025,0]} rotation={[Math.PI / 2,0,0]}>
          <torusGeometry args={[tier.radius,.014,8,40]}/><meshStandardMaterial color="#ad7436" roughness={.42}/>
        </mesh>
      </group>)}
    {[-1,0,1].map(i => <group key={i} position={[i * .09,.44,i === 0 ? -.055 : .015]}>
      <mesh position={[0,.072,0]}><cylinderGeometry args={[.012,.012,.144,12]}/><meshStandardMaterial color="#c79546" roughness={.6}/></mesh>
      <mesh position={[0,.146,0]}><cylinderGeometry args={[.0025,.0025,.012,8]}/><meshStandardMaterial color="#291a11"/></mesh>
      <group position={[0,.15,0]} ref={flame => { flames.current[i + 1] = flame; }}>
        <mesh position={[0,.025,0]} scale={[.013,.026,.011]}>
          <sphereGeometry args={[1,16,12]}/>
          <meshBasicMaterial color="#ff982f" toneMapped={false}/>
        </mesh>
        <mesh position={[0,.018,.008]} scale={[.007,.015,.005]}>
          <sphereGeometry args={[1,12,10]}/>
          <meshBasicMaterial color="#fff0b3" toneMapped={false}/>
        </mesh>
      </group>
    </group>)}
    <pointLight ref={candleLight} position={[0,.64,.1]} color="#ffae58" intensity={.95} distance={1.7}/>
  </group>;
}

function FoyerHeart() {
  const outline = React.useMemo(() => {
    const points = Array.from({ length: 64 }, (_, i) => {
      const t = i * Math.PI / 32;
      const y = 13 * Math.cos(t) - 5 * Math.cos(2*t) - 2 * Math.cos(3*t) - Math.cos(4*t);
      return new THREE.Vector3(.53 * Math.sin(t) ** 3, .034 * y, 0);
    });
    return new THREE.CatmullRomCurve3(points, true);
  }, []);

  return <group position={[-2.55,0,1.15]}>
    <MarbleWall position={[0,.32,0]} size={[1.68,.8,.83]}/>
    <mesh position={[-.33,1.29,0]} scale={.87}>
      <tubeGeometry args={[outline,96,.024,12,true]}/>
      <meshStandardMaterial color="#d5a14f" metalness={.76} roughness={.25} emissive="#54300b" emissiveIntensity={.4}/>
    </mesh>
    <BirthdayCake/>
    <pointLight position={[.3,2,1.05]} color="#ffd49b" intensity={4} distance={4} decay={2}/>
  </group>;
}

function Player({ phase, openingTime, onRibbonCut, onOpeningComplete, onLock, onReady, watching, onTheaterFocus }) {
  const {camera}=useThree();const body=useRef();const keys=useRef({}); const velocity=useRef(new THREE.Vector3());const direction=new THREE.Vector3();const right=new THREE.Vector3();
  const theaterMove = useRef(null);
  const seated = useRef(false);
  const reducedMotion = useRef(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    if (!watching || theaterMove.current) return;
    const start = camera.position.clone();
    const seat = new THREE.Vector3(0, SEATED_EYE, BENCH_Z);
    const path = [start];
    if (!seated.current) {
      if (start.z > BENCH_Z - BENCH_HALF_DEPTH) {
        const side = (Math.sign(start.x) || 1) * (BENCH_HALF_WIDTH + .17);
        path.push(new THREE.Vector3(side, STANDING_EYE, start.z));
        path.push(new THREE.Vector3(side, STANDING_EYE, BENCH_EXIT_Z));
      }
      path.push(new THREE.Vector3(0, STANDING_EYE, BENCH_EXIT_Z));
    }
    path.push(seat);
    const screen = new THREE.Vector3(...videoMemory.position);
    const facing = new THREE.Matrix4().lookAt(seat, screen, camera.up);
    theaterMove.current = {
      path,
      rotation: camera.quaternion.clone(),
      facing: new THREE.Quaternion().setFromRotationMatrix(facing),
      elapsed: 0,
      duration: seated.current ? .35 : path.length > 3 ? 1.65 : 1.05,
      endsSeated: true,
    };
  }, [camera, watching]);
  useEffect(()=>{const down=e=>{keys.current[e.code]=true;};const up=e=>{keys.current[e.code]=false;};const clear=()=>keys.current={};window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',clear);return()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',clear);};},[]);
  const fallback=useRef(false),dragging=useRef(false);
  useEffect(()=>{
    const rejected=()=>{fallback.current=true;onLock(true);};
    const down=e=>{dragging.current=e.target.tagName==='CANVAS';};
    const up=()=>{dragging.current=false;};
    const move=e=>{if(!fallback.current||!dragging.current)return;const angles=new THREE.Euler().setFromQuaternion(camera.quaternion,'YXZ');angles.y-=e.movementX*.002*LOOK_SENSITIVITY;angles.x=THREE.MathUtils.clamp(angles.x-e.movementY*.002*LOOK_SENSITIVITY,-1.35,1.35);camera.quaternion.setFromEuler(angles);};
    const escape=e=>{if(e.code==='Escape'&&fallback.current){fallback.current=false;onLock(false);}};
    document.addEventListener('pointerlockerror',rejected);window.addEventListener('pointerdown',down);window.addEventListener('pointerup',up);window.addEventListener('pointermove',move);window.addEventListener('keydown',escape);
    return()=>{document.removeEventListener('pointerlockerror',rejected);window.removeEventListener('pointerdown',down);window.removeEventListener('pointerup',up);window.removeEventListener('pointermove',move);window.removeEventListener('keydown',escape);};
  },[camera,onLock]);
  useEffect(() => { onReady(true); }, [onReady]);
  useFrame((_,dt)=>{
    if(!body.current)return;dt=Math.min(dt,.04);const pos=body.current.translation();
    if (phase === 'landing') {
      camera.position.set(0, 1.65, FOYER_Z);
      camera.rotation.set(FOYER_PITCH, 0, 0);
      if (camera.fov !== 60) {
        camera.fov = 60;
        camera.updateProjectionMatrix();
      }
      return;
    }
    if (phase === 'opening') {
      const beforeCut = openingTime.current < RIBBON_CUT_AT;
      openingTime.current = Math.min(OPENING_SECONDS, openingTime.current + dt);
      if (beforeCut && openingTime.current >= RIBBON_CUT_AT) onRibbonCut();
      const approach = THREE.MathUtils.smoothstep(openingTime.current, 0, RIBBON_CUT_AT);
      const walk = THREE.MathUtils.smoothstep(openingTime.current, WALK_INSIDE_AT, OPENING_SECONDS);
      const closeZ = RIBBON_Z + 1.85;
      const approachZ = THREE.MathUtils.lerp(FOYER_Z, closeZ, approach);
      camera.position.set(0, 1.65, THREE.MathUtils.lerp(approachZ, TOUR_START_Z, walk));
      camera.rotation.set(THREE.MathUtils.lerp(FOYER_PITCH, -.4, approach) * (1 - walk), 0, 0);
      if (walk === 1) {
        body.current.setTranslation({ x: 0, y: .85, z: TOUR_START_Z }, true);
        body.current.setNextKinematicTranslation({ x: 0, y: .85, z: TOUR_START_Z });
        onOpeningComplete();
      }
      return;
    }
    const locked=!!document.pointerLockElement||fallback.current;
    camera.getWorldDirection(direction);direction.y=0;direction.normalize();right.crossVectors(direction,camera.up).normalize();
    const forward=locked?Number(!!keys.current.KeyW||!!keys.current.ArrowUp)-Number(!!keys.current.KeyS||!!keys.current.ArrowDown):0;
    const strafe=locked?Number(!!keys.current.KeyD||!!keys.current.ArrowRight)-Number(!!keys.current.KeyA||!!keys.current.ArrowLeft):0;
    if (seated.current && (forward || strafe) && !theaterMove.current) {
      const path = [camera.position.clone(), new THREE.Vector3(0, STANDING_EYE, BENCH_EXIT_Z)];
      if (direction.z * forward + right.z * strafe > .1) {
        const side = Math.sign(direction.x * forward + right.x * strafe) || 1;
        path.push(new THREE.Vector3(side * (BENCH_HALF_WIDTH + .17), STANDING_EYE, BENCH_EXIT_Z));
      }
      theaterMove.current = {
        path,
        elapsed: 0,
        duration: path.length === 2 ? .28 : .5,
        endsSeated: false,
      };
    }
    const focus = theaterMove.current;
    const theaterFov = THREE.MathUtils.radToDeg(2 * Math.atan(3.05 / ((BENCH_Z - videoMemory.position[2]) * camera.aspect * .74)));
    const targetFov = locked && (focus ? focus.endsSeated : seated.current) ? Math.max(53, theaterFov) : 60;
    const fov = reducedMotion.current ? targetFov : THREE.MathUtils.damp(camera.fov, targetFov, 7, dt);
    if (Math.abs(camera.fov - fov) > .001) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    if (focus) {
      if (!locked) return;
      focus.elapsed += dt;
      const progress = reducedMotion.current ? 1 : Math.min(focus.elapsed / focus.duration, 1);
      const segment = progress * (focus.path.length - 1);
      const index = Math.min(Math.floor(segment), focus.path.length - 2);
      camera.position.lerpVectors(focus.path[index], focus.path[index + 1],
        THREE.MathUtils.smoothstep(segment - index, 0, 1));
      if (focus.facing) camera.quaternion.slerpQuaternions(focus.rotation, focus.facing,
        THREE.MathUtils.smoothstep(progress, 0, 1));
      const { x, z } = camera.position;
      body.current.setNextKinematicTranslation({ x, y: .85, z });
      velocity.current.set(0, 0, 0);
      if (progress === 1) {
        body.current.setTranslation({ x, y: .85, z }, true);
        seated.current = focus.endsSeated;
        theaterMove.current = null;
        if (focus.endsSeated && watching) onTheaterFocus();
      }
      return;
    }
    if (seated.current) return;
    const desired=direction.multiplyScalar(forward).add(right.multiplyScalar(strafe));if(desired.length()>0)desired.normalize().multiplyScalar(2.65);
    velocity.current.lerp(desired,1-Math.exp(-10*dt));let nx=pos.x+velocity.current.x*dt,nz=pos.z+velocity.current.z*dt;
    nx=THREE.MathUtils.clamp(nx,-3.63,3.63);nz=THREE.MathUtils.clamp(nz,endWallZ+.7,5.8);
    // Check swept movement against the central plinth, theater bench, and doors.
    if(nx>-2.04&&nx<2.04&&nz>centralWallZ-.55&&nz<centralWallZ+.55){if(pos.z>=centralWallZ+.55||pos.z<=centralWallZ-.55)nz=pos.z;else nx=pos.x;}
    if (Math.abs(nx) < BENCH_HALF_WIDTH && Math.abs(nz - BENCH_Z) < BENCH_HALF_DEPTH) {
      if (Math.abs(pos.z - BENCH_Z) >= BENCH_HALF_DEPTH) nz = pos.z;
      else nx = pos.x;
    }
    for(const [id,z] of [['entrance',0],['passage',passageDoorZ]]){ const clear=doorState[id]*3.6; if(Math.abs(nx)<3.8&&Math.abs(nx)+.28>clear&&Math.min(pos.z,nz)<z+.22&&Math.max(pos.z,nz)>z-.22)nz=pos.z; }
    body.current.setNextKinematicTranslation({x:nx,y:.85,z:nz});camera.position.set(nx,STANDING_EYE,nz);
  });
  return <><RigidBody ref={body} type="kinematicPosition" position={[0,.85,FOYER_Z]} colliders={false}><CuboidCollider args={[.25,.8,.25]}/></RigidBody><PointerLockControls pointerSpeed={LOOK_SENSITIVITY} selector="#enter-button" onLock={()=>{fallback.current=false;onLock(true);}} onUnlock={()=>onLock(false)}/></>;
}

export function VideoScreen({ onNear, onStop, videoRef, watching }) {
  const [playing, setPlaying] = useState(false);
  const poster = useTexture('/memories/videos/birthday-poster.webp');
  const video=React.useMemo(()=>{const el=document.createElement('video');el.src=videoMemory.video;el.preload='none';el.muted=true;el.playsInline=true;return el;},[]);
  const texture=React.useMemo(()=>{const t=new THREE.VideoTexture(video);t.colorSpace=THREE.SRGBColorSpace;return t;},[video]);
  useEffect(() => {
    videoRef.current = video;
    const showFilm = () => setPlaying(true);
    video.addEventListener('playing', showFilm);
    video.addEventListener('ended', onStop);
    return () => {
      videoRef.current = null;
      video.removeEventListener('playing', showFilm);
      video.removeEventListener('ended', onStop);
      video.pause();
      texture.dispose();
      video.removeAttribute('src');
      video.load();
    };
  }, [video, texture, videoRef, onStop]);
  const near = useProximity({
    ...videoMemory,
    onActivate: () => { video.preload = 'auto'; onNear(true); },
    onDeactivate: () => { onNear(false); setPlaying(false); onStop(); },
  });
  useEffect(() => { if (!watching) setPlaying(false); }, [watching]);
  return <group position={videoMemory.position}>
    <Box position={[0,0,-.1]} scale={[6.5,3.85,.18]} color="#28251f" metalness={.8}/><Box scale={[6.35,3.7,.04]} color={GOLD} metalness={.8}/><Box position={[0,0,.04]} scale={[6.28,3.63,.04]} color="#030504"/>
    <mesh position={[0,0,.07]}>
      <planeGeometry args={[6.1,3.43]}/>
      <meshBasicMaterial key={watching && playing ? 'film' : 'poster'}
        map={watching && playing ? texture : poster} toneMapped={false}/>
    </mesh>
    <pointLight position={[0,1,1]} color="#e8c89a" intensity={near.current ? 3 : 1} distance={6}/>
  </group>;
}

function Landing({ audio, introBlocked, onToggleAudio, onEnter, ready }) {
  const enterButton = useRef();
  useEffect(() => {
    const cutOnSpace = event => {
      if (event.code !== 'Space') return;
      event.preventDefault();
      if (!event.repeat) enterButton.current.click();
    };
    window.addEventListener('keydown', cutOnSpace);
    return () => window.removeEventListener('keydown', cutOnSpace);
  }, []);

  return <section className="landing" aria-labelledby="gallery-title" onClick={event => {
    if (introBlocked && !event.target.closest('button')) onToggleAudio();
  }}>
    <h1 id="gallery-title" className="visually-hidden">Happy Birthday</h1>
    <button type="button" className={introBlocked ? 'sound sound--prompt' : 'sound'} onClick={onToggleAudio}
      aria-label={introBlocked ? 'Play birthday music' : audio ? 'Mute sound' : 'Enable sound'}>
      <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor"
        strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 9h4l5-4v14l-5-4H3z"/>
        {audio ? <path d="M15 9a4 4 0 0 1 0 6m2.5-8.5a7.5 7.5 0 0 1 0 11"/> : <path d="m16 10 4 4m0-4-4 4"/>}
      </svg>
      {introBlocked && <span>Play birthday music</span>}
    </button>
    <div className="landing-entry">
      <button ref={enterButton} type="button" id="enter-button" className="enter" onClick={onEnter} disabled={!ready}>
        <kbd>Space</kbd> Cut ribbon
      </button>
    </div>
    <ul className="controls" aria-label="Tour controls">
      <li><span className="keyrow"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></span> Move</li>
      <li><span className="mouse-icon" aria-hidden="true"/> Look around</li>
      <li><kbd>Esc</kbd> Pause</li>
    </ul>
  </section>;
}

function App(){
  useEffect(() => {
    const blockContextMenu = event => event.preventDefault();
    const blockImageDrag = event => {
      if (event.target instanceof HTMLImageElement) event.preventDefault();
    };
    document.addEventListener('contextmenu', blockContextMenu, { capture: true });
    document.addEventListener('dragstart', blockImageDrag);
    document.querySelectorAll('img').forEach(image => { image.draggable = false; });
    return () => {
      document.removeEventListener('contextmenu', blockContextMenu, { capture: true });
      document.removeEventListener('dragstart', blockImageDrag);
    };
  }, []);
  const [phase,setPhase]=useState('landing'),[locked,setLocked]=useState(false),[audio,setAudio]=useState(true),[nearVideo,setNearVideo]=useState(false),[ready,setReady]=useState(false),[failed,setFailed]=useState(false);const videoRef=useRef();
  const [visit, setVisit] = useState(0);
  const [watching, setWatching] = useState(false);
  const [curtainOpening, setCurtainOpening] = useState(false);
  const [curtainOpen, setCurtainOpen] = useState(false);
  const openCurtain = useCallback(() => setCurtainOpening(true), []);
  const revealFilm = useCallback(() => setCurtainOpen(true), []);
  const filmRequest = useRef(0);
  const stopFilm = useCallback(() => {
    filmRequest.current++;
    const video = videoRef.current;
    if (video) {
      video.pause();
      video.currentTime = 0;
    }
    setWatching(false);
  }, []);
  const playFilm = useCallback(video => {
    const request = ++filmRequest.current;
    video.currentTime = 0;
    video.play().catch(() => {
      if (filmRequest.current === request) stopFilm();
    });
  }, [stopFilm]);
  useEffect(() => {
    const video = videoRef.current;
    if (watching && curtainOpen && video?.paused) playFilm(video);
  }, [watching, curtainOpen, playFilm]);
  useEffect(() => {
    if (phase !== 'tour' || !locked || !nearVideo || watching) return;
    const startFilm = event => {
      if (event.code !== 'Space' || event.repeat || event.target.closest?.('button')) return;
      const video = videoRef.current;
      if (!video) return;
      event.preventDefault();
      setWatching(true);
      if (curtainOpen) playFilm(video);
    };
    window.addEventListener('keydown', startFilm);
    return () => window.removeEventListener('keydown', startFilm);
  }, [phase, locked, nearVideo, watching, curtainOpen, playFilm]);
  const openingTime = useRef(0);
  const finishOpening = useCallback(() => setPhase('tour'), []);
  const musicRef=useRef();
  const introRef = useRef();
  const introFinished = useRef(false);
  const [introBlocked, setIntroBlocked] = useState(false);
  const playIntro = useCallback(() => {
    const intro = introRef.current;
    if (introFinished.current || !intro || intro.ended) return;
    intro.play().then(() => setIntroBlocked(false)).catch(error => {
      if (!introFinished.current && error.name === 'NotAllowedError') setIntroBlocked(true);
    });
  }, []);
  useEffect(() => {
    introRef.current.volume = .5;
    playIntro();
  }, [playIntro]);
  const toggleAudio = () => {
    if (introBlocked && audio) {
      playIntro();
      return;
    }
    setAudio(!audio);
    if (audio) introRef.current.pause();
    else playIntro();
  };
  const cutRibbon = () => {
    introFinished.current = true;
    introRef.current.pause();
    setIntroBlocked(false);
    const music = musicRef.current;
    music.currentTime = 0;
    music.volume = .35;
    if (music.paused) music.play().catch(() => {});
  };
  const enter = () => {
    setPhase('opening');
    // Use the entry gesture to start playback silently until the ribbon is cut.
    const music = musicRef.current;
    music.volume = 0;
    music.play().catch(() => {});
  };
  const goHome = () => {
    if (document.pointerLockElement) document.exitPointerLock();
    if (musicRef.current) {
      musicRef.current.pause();
      musicRef.current.currentTime = 0;
    }
    openingTime.current = 0;
    stopFilm();
    setNearVideo(false);
    setReady(false);
    setLocked(false);
    setVisit(value => value + 1);
    setPhase('landing');
  };
  return <main>
    <audio ref={introRef} src="/memories/audio/happy-birthday-intro.mp3" preload="none"/>
    <audio ref={musicRef} src="/memories/audio/final.mp3" loop muted={!audio} preload="none"/>
    <Canvas shadows dpr={[1,1.5]} camera={{position:[0,1.65,FOYER_Z],rotation:[FOYER_PITCH,0,0],fov: 60}} gl={{antialias:true,powerPreference:'high-performance',toneMapping:THREE.ACESFilmicToneMapping,toneMappingExposure:1.15}} onCreated={({gl})=>{gl.domElement.addEventListener('webglcontextlost',()=>setFailed(true));}}>
      <color attach="background" args={['#10110f']}/><fog attach="fog" args={['#11120f',15,corridorLength]}/><ambientLight intensity={.3} color="#b5b4a3"/>
      <GoldGlitter/>
      <Suspense fallback={null}>
        <Environment resolution={64} environmentIntensity={.25}>
          <Lightformer position={[0,5,-10]} rotation={[Math.PI/2,0,0]} scale={[5,35,1]} intensity={2} color="#e5c797"/>
          <Lightformer position={[0,2,5]} scale={[6,4,1]} intensity={.5} color="#e5c797"/>
        </Environment>
        <Physics gravity={[0,-9.81,0]}>
          <Architecture/>
          <FoyerHeart/>
          <BirthdayBanner/>
          <OpeningRibbon key={`ribbon-${visit}`} openingTime={openingTime}/>
          <FoyerSpotlight position={[-2.23,4.82,1.95]} aim={[-2.24,.96,1.23]} intensity={26} angle={.29}/>
          <FoyerSpotlight position={[0,4.82,3.18]} aim={[0,1.06,RIBBON_Z]} intensity={34} angle={.51}/>
          <CentralArtworkWall/>
          {memories.map((m,i)=><PhotoFrame key={m.id} memory={m} index={i}/>)}
          <SlidingGlassDoor key={visit} id="entrance" z={0}/>
          <SlidingGlassDoor id="passage" z={passageDoorZ}/>
          <VideoScreen key={`film-${visit}`} onNear={setNearVideo} onStop={stopFilm} videoRef={videoRef} watching={watching}/>
          <ScreenCurtain opening={curtainOpening} locked={locked} onOpen={revealFilm}/>
          <TheaterBench/>
          <Player key={`player-${visit}`} phase={phase} openingTime={openingTime} onRibbonCut={cutRibbon} onOpeningComplete={finishOpening} onLock={setLocked} onReady={setReady} watching={watching} onTheaterFocus={openCurtain}/>
          <FloorBalloons key={`floor-balloons-${visit}`} phase={phase}/>
          <CorridorBalloons key={`corridor-balloons-${visit}`}/>
          <ProximitySystem/>
        </Physics>
      </Suspense>
    </Canvas>
    <div className="vignette"/>
    {phase === 'landing' && <Landing audio={audio} introBlocked={introBlocked} onToggleAudio={toggleAudio} onEnter={enter} ready={ready}/>}
    {phase === 'tour' && !locked && <section className="pause" aria-label="Tour paused">
      <button type="button" id="enter-button" className="enter">Resume <span aria-hidden="true">→</span></button>
      <button type="button" className="enter" onClick={goHome}>Home</button>
    </section>}
    {failed&&<div className="error">The graphics context was interrupted. Please reload the page.</div>}
    {phase === 'tour' && locked && nearVideo && !watching && <div className="film-prompt" role="status"><kbd>Space</kbd> for a surprise</div>}
  </main>;
}
createRoot(document.getElementById('root')).render(<App/>);
