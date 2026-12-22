'use client';

import styles from './SacredGeometryScene.module.css';

type Props = { phase: number; staticMotion?: boolean };

const flowerCenters: [number, number][] = [
  [0, 0],
  ...Array.from({ length: 6 }, (_, i): [number, number] => [Math.cos(i * Math.PI / 3) * 48, Math.sin(i * Math.PI / 3) * 48]),
  ...Array.from({ length: 12 }, (_, i): [number, number] => {
    const radius = i % 2 === 0 ? 96 : 48 * Math.sqrt(3);
    const angle = i * Math.PI / 6;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius];
  }),
];

const metatronNodes: [number, number][] = Array.from({ length: 12 }, (_, i): [number, number] => {
  const radius = i < 6 ? 56 : 112;
  const ringIndex = i % 6;
  const a = (ringIndex * Math.PI) / 3 - Math.PI / 2;
  return [180 + Math.cos(a) * radius, 180 + Math.sin(a) * radius];
});

function SriYantra() {
  const upward = [0, 1, 2, 3].map((i) => {
    const y = 76 + i * 13;
    const spread = 84 - i * 8;
    return `180,${y} ${180 - spread},${232 + i * 3} ${180 + spread},${232 + i * 3}`;
  });
  const downward = [0, 1, 2, 3, 4].map((i) => {
    const y = 105 + i * 10;
    const spread = 82 - i * 7;
    return `180,${270 - i * 4} ${180 - spread},${y} ${180 + spread},${y}`;
  });
  return (
    <g className={styles.yantra}>
      <circle cx="180" cy="180" r="142" className={styles.outerRing} />
      <circle cx="180" cy="180" r="126" className={styles.innerRing} />
      {upward.map((points, i) => <polygon key={`u${i}`} points={points} className={styles.triangle} />)}
      {downward.map((points, i) => <polygon key={`d${i}`} points={points} className={styles.triangleSoft} />)}
      <circle cx="180" cy="180" r="8" className={styles.bindu} />
      <circle cx="180" cy="180" r="19" className={styles.binduHalo} />
      {Array.from({ length: 12 }, (_, i) => (
        <ellipse key={i} cx="180" cy="48" rx="10" ry="27" transform={`rotate(${i * 30} 180 180)`} className={styles.petal} />
      ))}
    </g>
  );
}

function FlowerOfLife() {
  return (
    <g className={styles.flower}>
      <circle cx="180" cy="180" r="144" className={styles.outerRing} />
      {flowerCenters.map(([x, y], i) => (
        <circle data-flower-circle="" key={i} cx={180 + x} cy={180 + y} r="48" className={styles.flowerCircle} style={{ animationDelay: `${i * 110}ms` }} />
      ))}
      <circle cx="180" cy="180" r="7" className={styles.bindu} />
    </g>
  );
}

function TorusAndMetatron() {
  return (
    <>
      <g className={styles.torus}>
        <ellipse cx="180" cy="180" rx="132" ry="48" className={styles.torusLine} />
        <ellipse cx="180" cy="180" rx="132" ry="48" transform="rotate(60 180 180)" className={styles.torusLine} />
        <ellipse cx="180" cy="180" rx="132" ry="48" transform="rotate(120 180 180)" className={styles.torusLine} />
        <ellipse cx="180" cy="180" rx="62" ry="132" className={styles.torusInner} />
        <path d="M180 42 C270 90 270 270 180 318 C90 270 90 90 180 42Z" className={styles.flowPath} />
      </g>
      <g className={styles.metatron}>
        <circle cx="180" cy="180" r="112" className={styles.metatronRing} />
        {metatronNodes.map(([x, y], i) => <line key={`c-${i}`} x1="180" y1="180" x2={x} y2={y} className={styles.metatronLine} />)}
        {metatronNodes.map(([x, y], i) => metatronNodes.slice(i + 1).map(([x2, y2], j) => (
          <line key={`${i}-${j}`} x1={x} y1={y} x2={x2} y2={y2} className={styles.metatronFine} />
        )))}
        {metatronNodes.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4" className={styles.node} />)}
        <circle cx="180" cy="180" r="5" className={styles.bindu} />
      </g>
    </>
  );
}

export default function SacredGeometryScene({ phase, staticMotion = false }: Props) {
  const safePhase = Math.max(0, Math.min(2, phase));
  const labels = ['Sri Yantra (interpretación visual)', 'Flor de la Vida', 'Toroide y Cubo de Metatrón (interpretación visual)'];
  return (
    <div className={styles.frame} data-geometry-phase={safePhase} data-static-motion={staticMotion}>
      <svg className={styles.art} viewBox="0 0 360 360" role="img" aria-label={labels[safePhase]} focusable="false">
        <defs>
          <radialGradient id="sacredCore">
            <stop offset="0" stopColor="#fff8d9" />
            <stop offset=".25" stopColor="#e8cf8b" stopOpacity=".9" />
            <stop offset="1" stopColor="#d8b76a" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="180" cy="180" r="156" className={styles.aura} />
        <g key={safePhase} className={styles.phaseEnter}>{safePhase === 0 ? <SriYantra /> : safePhase === 1 ? <FlowerOfLife /> : <TorusAndMetatron />}</g>
        <circle cx="180" cy="180" r="34" fill="url(#sacredCore)" className={styles.corePulse} />
      </svg>
      <span className={styles.caption}>{safePhase === 0 ? 'Sri Yantra' : safePhase === 1 ? 'Flor de la Vida' : 'Toroide · Metatrón'}</span>
    </div>
  );
}
