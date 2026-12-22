import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useRapier } from '@react-three/rapier';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { galleryLayout, videoMemory } from './data/memories';

export const BALLOON_PROFILE = [
  [0, -1.05], [.19, -1.02], [.40, -.91], [.62, -.75], [.81, -.52],
  [.94, -.26], [.97, .02], [.92, .35], [.79, .62], [.59, .82],
  [.33, .96], [.14, 1.01], [0, 1.02],
].map(([radius, height]) => new THREE.Vector2(radius, height));

export function kickBalloon(body, radius, offsetX, offsetZ, forwardX, forwardZ, velocity) {
  if (offsetX * forwardX + offsetZ * forwardZ < 0 || Math.hypot(velocity.x, velocity.z) > .68 || velocity.y > .16) return;
  const mass = body.mass();
  const side = Math.sign(offsetX * -forwardZ + offsetZ * forwardX) || 1;
  const pushX = forwardX * .58 - forwardZ * side * 1.15;
  const pushZ = forwardZ * .58 + forwardX * side * 1.15;
  body.applyImpulse({ x: pushX * mass, y: .9 * mass, z: pushZ * mass }, true);
  body.setAngvel({ x: pushZ / radius, y: 1.2 * side, z: -pushX / radius }, true);
}

const FLOOR_Y = -.08;
const WAKE_DISTANCE = 3.2;
const SLEEP_DISTANCE = 4.5;
const SWAY_DISTANCE = 16;

function placeBalloons() {
  let seed = 867;
  const random = () => {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  };
  return [
    [-3.5, galleryLayout.centralWallZ + 2.4, 43],
    [galleryLayout.passageDoorZ - 2.6, videoMemory.position[2] + 7.7, 27],
  ].flatMap(([start, end, count]) => Array.from({ length: count }, (_, index) => {
    const radius = .15 + random() * .12;
    const side = index % 2 === 0 ? -1 : 1;
    const x = side * (index % 5 === 0 ? .58 + random() * .43 : 1.35 + random() * 2.04);
    const z = THREE.MathUtils.lerp(start, end, (index + .2 + random() * .6) / count);
    const position = new THREE.Vector3(x, FLOOR_Y + radius, z);
    const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(random() * 2, random() * 6, random() * 2));
    return { radius, position, rotation, gold: index % 3 !== 1, body: null, swaying: false };
  }));
}

function buildBalloonGeometry() {
  const shell = new THREE.LatheGeometry(BALLOON_PROFILE, 18);
  const knot = new THREE.CylinderGeometry(.095, .042, .1, 8).translate(0, -1.07, 0);
  const geometry = mergeGeometries([shell, knot]);
  shell.dispose();
  knot.dispose();
  return geometry;
}

function writeInstance(mesh, index, balloon, transform, sway = 0) {
  transform.position.copy(balloon.position);
  transform.quaternion.copy(balloon.rotation);
  transform.rotateZ(sway);
  transform.scale.setScalar(balloon.radius);
  transform.updateMatrix();
  mesh.setMatrixAt(index, transform.matrix);
}

export function CorridorBalloons() {
  const { rapier, world } = useRapier();
  const instances = useRef();
  const previous = useRef(null);
  const reducedMotion = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const balloons = useMemo(placeBalloons, []);
  const geometry = useMemo(buildBalloonGeometry, []);
  const transform = useMemo(() => new THREE.Object3D(), []);

  useLayoutEffect(() => {
    const mesh = instances.current;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    balloons.forEach((balloon, index) => {
      mesh.setColorAt(index, new THREE.Color(balloon.gold ? '#d1a149' : '#222025'));
      writeInstance(mesh, index, balloon, transform);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
  }, [balloons, transform]);

  useEffect(() => () => {
    for (const balloon of balloons) {
      if (balloon.body?.isValid()) world.removeRigidBody(balloon.body);
      balloon.body = null;
    }
    geometry.dispose();
  }, [balloons, geometry, world]);

  useFrame(({ camera, clock }) => {
    const mesh = instances.current;
    if (!mesh) return;
    const { x, z } = camera.position;
    const dx = x - (previous.current?.x ?? x);
    const dz = z - (previous.current?.z ?? z);
    previous.current = { x, z };
    const travel = Math.hypot(dx, dz);
    let changed = false;

    balloons.forEach((balloon, index) => {
      const { position, rotation, radius } = balloon;
      const offsetX = position.x - x;
      const offsetZ = position.z - z;
      const distance = Math.hypot(offsetX, offsetZ);
      if (!balloon.body && distance < WAKE_DISTANCE) {
        const desc = rapier.RigidBodyDesc.dynamic().setTranslation(position.x, position.y, position.z)
          .setRotation(rotation).setGravityScale(.62).setLinearDamping(1.35).setAngularDamping(1.85);
        balloon.body = world.createRigidBody(desc);
        const collider = rapier.ColliderDesc.ball(radius).setDensity(.16).setRestitution(.56).setFriction(.32);
        world.createCollider(collider, balloon.body);
      }

      const body = balloon.body;
      if (body) {
        position.copy(body.translation());
        rotation.copy(body.rotation());
        if (distance > SLEEP_DISTANCE) {
          world.removeRigidBody(body);
          balloon.body = null;
          position.y = FLOOR_Y + radius;
        } else if (travel >= .001 && distance < radius + .52) {
          kickBalloon(body, radius, position.x - x, position.z - z, dx / travel, dz / travel, body.linvel());
        }
      }

      const sway = !body && !reducedMotion && distance < SWAY_DISTANCE;
      if (body || sway || balloon.swaying) {
        writeInstance(mesh, index, balloon, transform, sway ? Math.sin(clock.elapsedTime * 1.6 + index) * .075 : 0);
        changed = true;
      }
      balloon.swaying = sway;
    });
    if (changed) mesh.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={instances} args={[geometry, undefined, balloons.length]} frustumCulled={false} receiveShadow>
    <meshPhysicalMaterial color="white" metalness={.16} roughness={.44} clearcoat={.35} clearcoatRoughness={.32}/>
  </instancedMesh>;
}
