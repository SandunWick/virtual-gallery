import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const ROWS = 24;
const COLUMNS = 128;
const OUTSIDE_EDGE = 3.72;
const CLOSED_WIDTH = 3.75;
const OPEN_WIDTH = .52;
const OPEN_DELAY_SECONDS = .65;
const RAIL_TRAVEL_SECONDS = 4;
const SETTLE_SECONDS = .95;

function shapePanel(panel) {
  const positions = panel.geometry.attributes.position;
  for (let row = 0; row <= ROWS; row++) {
    const drop = row / ROWS;
    const pull = panel.pull[row];
    const width = THREE.MathUtils.lerp(CLOSED_WIDTH, OPEN_WIDTH, pull);
    const sway = panel.speed[row] * drop * .13;
    for (let column = 0; column <= COLUMNS; column++) {
      const along = column / COLUMNS;
      const foldAngle = along * 14 * Math.PI * 2
        + Math.sin(along * 11 + panel.phase) * drop * .38 + sway * along * 4;
      const fold = Math.cos(foldAngle);
      const depth = (.075 + .038 * drop + .075 * pull) * (fold + .2 * Math.cos(foldAngle * 2));
      positions.setXYZ(row * (COLUMNS + 1) + column,
        -OUTSIDE_EDGE + along * width,
        2.09 - drop * 4.46 + drop ** 4 * (.014 * fold + pull * .033 * along),
        .38 + depth + sway * along);
    }
  }
  positions.needsUpdate = true;
  panel.geometry.computeVertexNormals();
}

function createPanel(phase) {
  const geometry = new THREE.PlaneGeometry(1, 1, COLUMNS, ROWS);
  geometry.attributes.position.setUsage(THREE.DynamicDrawUsage);
  const panel = { geometry, phase, pull: new Float32Array(ROWS + 1), speed: new Float32Array(ROWS + 1) };
  shapePanel(panel);
  return panel;
}

function advancePanel(panel, rail, dt) {
  panel.pull[0] = rail;
  // The rail pins the top row. Tension between rows carries its motion down the hanging fabric.
  for (let row = 1; row <= ROWS; row++) {
    const pull = panel.pull[row];
    const above = panel.pull[row - 1];
    const below = panel.pull[Math.min(row + 1, ROWS)];
    const stiffness = THREE.MathUtils.lerp(80, 30, row / ROWS);
    panel.speed[row] += (stiffness * (rail - pull) + 48 * (above + below - 2 * pull) - 10 * panel.speed[row]) * dt;
  }
  for (let row = 1; row <= ROWS; row++) panel.pull[row] += panel.speed[row] * dt;
}

export function TheaterCurtain({ position, pile, opening, locked, onOpen }) {
  const panels = useMemo(() => [createPanel(.2), createPanel(1.6)], []);
  const animation = useRef({ finished: false, delay: OPEN_DELAY_SECONDS, elapsed: 0 });
  useEffect(() => () => panels.forEach(panel => panel.geometry.dispose()), [panels]);

  useFrame((_, delta) => {
    const state = animation.current;
    if (!locked || !opening || state.finished) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let dt = Math.min(delta, .05);
    if (!reducedMotion && state.delay > 0) {
      const wait = Math.min(dt, state.delay);
      state.delay -= wait;
      dt -= wait;
      if (dt === 0) return;
    }
    const steps = Math.max(1, Math.ceil(dt * 120));
    for (let step = 0; step < steps; step++) {
      state.elapsed += dt / steps;
      for (const panel of panels) {
        const rail = THREE.MathUtils.smootherstep(state.elapsed - panel.phase * .06, 0, RAIL_TRAVEL_SECONDS);
        advancePanel(panel, rail, dt / steps);
      }
    }
    state.finished = reducedMotion || state.elapsed >= RAIL_TRAVEL_SECONDS + SETTLE_SECONDS;
    for (const panel of panels) {
      if (state.finished) {
        panel.pull.fill(1);
        panel.speed.fill(0);
      }
      shapePanel(panel);
    }
    if (state.finished) onOpen();
  });

  return <group position={position}>
    <mesh position={[0,2.1,.34]}>
      <boxGeometry args={[7.58,.14,.55]}/>
      <meshStandardMaterial color="#260910" roughness={.92}/>
    </mesh>
    {panels.map((panel, index) => <mesh key={index} geometry={panel.geometry}
      scale={[index === 0 ? 1 : -1,1,1]} position={[0,0,index * .018]} frustumCulled={false}>
      <meshPhysicalMaterial color="#6e1727" bumpMap={pile} bumpScale={.018}
        roughness={.91} sheen={.9} sheenColor="#7a1a28" sheenRoughness={.79} side={THREE.DoubleSide}/>
    </mesh>)}
  </group>;
}
