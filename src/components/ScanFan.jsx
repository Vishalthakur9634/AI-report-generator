import React from 'react';

const CENTER = [300, -40];
const at = (radius, degrees) => {
  const angle = (degrees * Math.PI) / 180;
  return `${(CENTER[0] + radius * Math.sin(angle)).toFixed(1)} ${(CENTER[1] + radius * Math.cos(angle)).toFixed(1)}`;
};
const arc = (radius, from, to) => `M${at(radius, from)}A${radius} ${radius} 0 0 ${from < to ? 0 : 1} ${at(radius, to)}`;
const wedge = (inner, outer, from, to) =>
  `${arc(outer, from, to)}L${at(inner, to)}A${inner} ${inner} 0 0 1 ${at(inner, from)}Z`;

// [inner radius, outer radius, from, to, opacity]: soft tissue layers of a scan
const LAYERS = [
  [90, 132, -38, 38, 0.2], [140, 158, -38, 14, 0.34], [168, 236, -38, -6, 0.16], [176, 228, 2, 38, 0.24],
  [246, 262, -30, 38, 0.38], [272, 356, -38, -14, 0.22], [280, 340, -4, 24, 0.13], [366, 384, -38, 30, 0.3],
  [396, 452, -26, 38, 0.15],
];

/** Decorative ultrasound fan, the shape the logo is drawn from. */
const ScanFan = ({ className, fit = 'slice' }) => (
  <svg className={className} viewBox="0 0 600 440" preserveAspectRatio={`xMidYMin ${fit}`} fill="none" aria-hidden="true">
    <path d={wedge(70, 470, -38, 38)} fill="#2c379c" />
    {LAYERS.map(([inner, outer, from, to, opacity]) => (
      <path key={`${inner}${from}`} d={wedge(inner, outer, from, to)} fill="#aab4ff" opacity={opacity} />
    ))}
    <path d={arc(306, -9, 17)} stroke="#ffd04a" strokeWidth="9" strokeLinecap="round" />
    <path d={arc(70, -38, 38)} stroke="#fff" strokeWidth="7" strokeLinecap="round" />
  </svg>
);

export default ScanFan;
