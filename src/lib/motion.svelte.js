// Motion helpers shared by the KPIs and the charts.
// One feel everywhere: a critically damped spring (no overshoot), started from the value on screen.
import { Spring } from 'svelte/motion';
import { cubicOut } from 'svelte/easing';
import { isPhone } from './sheet.js';

export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Critically damped spring as an easing, for d3 transitions: 1 − (1 + ωt)·e^(−ωt), normalised
const W = 9,
  step = (t) => 1 - (1 + W * t) * Math.exp(-W * t),
  END = step(1);
export const springOut = (t) => step(t) / END;

// Svelte transition for the floating panels: they slide in from `y` px lower (a number, or a
// function of the node) while growing from `scale` (from their transform-origin), and leave the
// same way. fade: false → no fade. Phones keep their sheet animation (CSS); reduced motion keeps
// a fade only.
export function pop(node, { duration = 320, y = 0, scale = 0.97, fade = true, easing = cubicOut }) {
  if (isPhone()) return { duration: 0 };
  if (reduced()) return { duration: 150, css: (t) => `opacity:${t}` };
  if (typeof y === 'function') y = y(node);
  return {
    duration,
    easing,
    css: (t, u) =>
      (fade ? `opacity:${t};` : '') + `transform:translateY(${u * y}px) scale(${scale + (1 - scale) * t});`,
  };
}

// A number that springs towards get(): counts up from 0 when created (after `delay` ms, to
// stagger a group), then follows every change from where it is, keeping its momentum.
// Call it while a component initialises; read `.current`.
export function counter(get, { delay = 0, ...options } = {}) {
  const s = new Spring(0, { stiffness: 0.08, damping: 0.6, ...options });
  const start = performance.now() + delay;
  $effect(() => {
    const v = get() || 0;
    if (reduced()) return void s.set(v, { instant: true });
    // a change during the delay keeps the original start time
    const wait = start - performance.now();
    if (wait <= 0) return void (s.target = v);
    const t = setTimeout(() => (s.target = v), wait);
    return () => clearTimeout(t);
  });
  return s;
}
