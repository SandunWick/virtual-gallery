import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
// One mutable registry and one update loop; proximity never triggers React renders.
const targets = new Map();
export function useProximity({ id, position, activationDistance, deactivationDistance = activationDistance + 1.5, onActivate, onDeactivate }) {
  const callbacks = useRef({ onActivate, onDeactivate });
  callbacks.current = { onActivate, onDeactivate };
  const active = useRef(false);
  useEffect(() => {
    targets.set(id, { position, activationDistance, deactivationDistance, active, callbacks });
    return () => { targets.delete(id); active.current = false; };
  }, [id, ...position, activationDistance, deactivationDistance]);
  return active;
}
export function ProximitySystem() {
  const { camera } = useThree();
  useFrame(() => targets.forEach(t => {
    const distance = Math.hypot(camera.position.x - t.position[0], camera.position.z - t.position[2]);
    if (!t.active.current && distance < t.activationDistance) { t.active.current = true; t.callbacks.current.onActivate?.(); }
    else if (t.active.current && distance > t.deactivationDistance) { t.active.current = false; t.callbacks.current.onDeactivate?.(); }
  }));
  return null;
}
