import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { galleryLayout } from './data/memories';

// One draw call for the whole corridor; movement and fading stay on the GPU.
export function GoldGlitter() {
  const material = useRef();
  const particles = useMemo(() => {
    const count = 1400;
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions.set([
        (Math.random() - .5) * 7.2,
        4.7,
        galleryLayout.endWallZ + .6 + Math.random() * (galleryLayout.frontZ - galleryLayout.endWallZ - 1.2),
      ], i * 3);
      seeds.set([Math.random(), Math.random(), Math.random()], i * 3);
    }
    return { positions, seeds };
  }, []);
  const uniforms = useMemo(() => ({ time: { value: 0 }, pixelRatio: { value: 1 } }), []);
  useFrame(({ gl }, dt) => {
    material.current.uniforms.time.value += Math.min(dt, .05);
    material.current.uniforms.pixelRatio.value = gl.getPixelRatio();
  });

  return <points frustumCulled={false}>
    <bufferGeometry>
      <bufferAttribute attach="attributes-position" args={[particles.positions, 3]}/>
      <bufferAttribute attach="attributes-seed" args={[particles.seeds, 3]}/>
    </bufferGeometry>
    <shaderMaterial ref={material} uniforms={uniforms} transparent depthWrite={false}
      blending={THREE.AdditiveBlending} toneMapped={false}
      vertexShader={`
        attribute vec3 seed;
        uniform float time;
        uniform float pixelRatio;
        varying float opacity;
        varying float glint;
        void main() {
          float progress = fract(seed.x + time * mix(.065, .105, seed.y));
          vec3 p = position;
          p.y -= progress * 4.4;
          p.x += sin(time * .55 + seed.z * 6.283) * .16;
          p.z += cos(time * .4 + seed.x * 6.283) * .12;
          vec4 viewPosition = modelViewMatrix * vec4(p, 1.0);
          float distanceToCamera = length(viewPosition.xyz);
          // Fade in at the ceiling and gradually disappear on the way down.
          opacity = smoothstep(0.0, .1, progress) * pow(1.0 - progress, 1.35);
          opacity *= smoothstep(.35, 1.2, distanceToCamera) * (1.0 - smoothstep(12.0, 25.0, distanceToCamera));
          glint = pow(.5 + .5 * sin(time * mix(2.0, 4.5, seed.z) + seed.x * 30.0), 10.0);
          gl_PointSize = clamp(mix(14.0, 25.0, seed.z) / max(1.0, -viewPosition.z), 1.0, 7.0) * pixelRatio;
          gl_Position = projectionMatrix * viewPosition;
        }
      `}
      fragmentShader={`
        varying float opacity;
        varying float glint;
        void main() {
          vec2 p = gl_PointCoord - .5;
          float radius = length(p);
          float core = 1.0 - smoothstep(.04, .28, radius);
          float halo = (1.0 - smoothstep(.12, .5, radius)) * .18;
          float rays = exp(-abs(p.x) * 65.0) + exp(-abs(p.y) * 65.0);
          float sparkle = rays * (1.0 - smoothstep(.08, .48, radius)) * glint * .45;
          float alpha = (core + halo + sparkle) * opacity * (.4 + .6 * glint);
          if (alpha < .008) discard;
          vec3 gold = mix(vec3(1.0, .62, .16), vec3(1.0, .91, .64), glint);
          gl_FragColor = vec4(gold, alpha);
        }
      `}/>
  </points>;
}
