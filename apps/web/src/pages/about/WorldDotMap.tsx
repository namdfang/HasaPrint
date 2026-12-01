import React, { useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

type LonLat = [number, number];

// Đường bao lục địa rất thô (kinh độ, vĩ độ) — chỉ để rải chấm trang trí, không dùng cho mục đích địa lý.
const LAND: LonLat[][] = [
  // Bắc Mỹ
  [[-168, 66], [-162, 70], [-140, 70], [-120, 72], [-95, 74], [-80, 72], [-62, 66], [-56, 52], [-66, 45], [-70, 42], [-76, 35], [-81, 31], [-80, 25], [-84, 30], [-90, 29], [-97, 26], [-97, 21], [-92, 18], [-87, 21], [-88, 15], [-83, 10], [-77, 8], [-80, 7], [-86, 12], [-92, 14], [-105, 20], [-110, 23], [-115, 30], [-118, 34], [-124, 40], [-124, 48], [-130, 54], [-140, 60], [-152, 58], [-165, 54], [-160, 58], [-166, 62]],
  // Greenland
  [[-55, 60], [-44, 60], [-22, 70], [-18, 78], [-30, 83], [-60, 82], [-72, 78], [-58, 70]],
  // Nam Mỹ
  [[-77, 8], [-60, 10], [-50, 0], [-35, -5], [-39, -15], [-48, -26], [-58, -38], [-65, -42], [-68, -55], [-74, -50], [-73, -38], [-71, -20], [-76, -14], [-81, -5], [-80, 1]],
  // Á-Âu
  [[-10, 36], [-9, 43], [-2, 44], [-5, 48], [2, 51], [8, 55], [5, 59], [10, 64], [18, 70], [30, 71], [42, 67], [55, 70], [70, 73], [80, 74], [100, 78], [115, 74], [130, 71], [140, 72], [160, 70], [180, 68], [180, 64], [170, 60], [160, 58], [160, 52], [156, 51], [150, 59], [140, 54], [140, 48], [135, 43], [129, 35], [126, 35], [122, 40], [121, 31], [117, 24], [110, 21], [108, 16], [109, 12], [105, 9], [100, 13], [103, 1], [98, 8], [98, 16], [94, 17], [91, 22], [86, 20], [80, 15], [77, 8], [73, 17], [72, 21], [67, 25], [57, 25], [56, 27], [50, 30], [48, 29], [52, 24], [56, 26], [59, 22], [52, 16], [43, 12], [39, 21], [35, 28], [34, 31], [36, 36], [27, 37], [26, 40], [23, 36], [20, 40], [13, 45], [18, 40], [16, 38], [8, 44], [3, 43], [-1, 37], [-6, 36]],
  // Châu Phi
  [[-17, 21], [-17, 15], [-12, 7], [-5, 5], [5, 4], [9, 4], [10, -2], [13, -12], [12, -17], [15, -27], [18, -34], [25, -34], [32, -29], [35, -24], [41, -15], [40, -10], [44, 0], [51, 11], [43, 12], [38, 18], [33, 30], [25, 32], [20, 31], [10, 37], [0, 36], [-6, 36], [-10, 30], [-16, 26]],
  // Úc
  [[114, -22], [114, -34], [123, -34], [131, -31], [138, -35], [146, -39], [150, -37], [153, -28], [146, -19], [142, -11], [136, -12], [130, -12], [124, -16]],
  // Đảo: Anh, Nhật, Borneo, Sumatra, Madagascar, New Zealand
  [[-5, 50], [1, 51], [-2, 57], [-6, 58], [-5, 54]],
  [[130, 31], [141, 36], [142, 44], [140, 41], [135, 34]],
  [[109, -2], [117, 7], [119, 0], [116, -4]],
  [[95, 5], [106, -6], [102, -4]],
  [[44, -25], [50, -15], [48, -13], [44, -17]],
  [[172, -41], [178, -38], [173, -35], [167, -46], [170, -46]],
];

const W = 1000;
const H = 460;
const LAT_TOP = 80;
const LAT_BOTTOM = -56;
const STEP = 3.2;

const project = ([lon, lat]: LonLat) => ({
  x: ((lon + 180) / 360) * W,
  y: ((LAT_TOP - lat) / (LAT_TOP - LAT_BOTTOM)) * H,
});

function inside([x, y]: LonLat, poly: LonLat[]) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

const HUB: LonLat = [-97, 38];
const ORIGINS: { label: string; at: LonLat; below?: boolean }[] = [
  { label: 'Vietnam', at: [106, 16] },
  { label: 'UK', at: [-2, 53] },
  { label: 'EU', at: [12, 48], below: true },
  { label: 'Australia', at: [134, -25] },
];

function arcPath(from: LonLat, to: LonLat) {
  const a = project(from);
  const b = project(to);
  const lift = Math.min(170, Math.abs(a.x - b.x) * 0.35);
  return `M ${a.x} ${a.y} Q ${(a.x + b.x) / 2} ${Math.min(a.y, b.y) - lift} ${b.x} ${b.y}`;
}

export default function WorldDotMap() {
  const reduce = useReducedMotion();

  const dots = useMemo(() => {
    const out: { x: number; y: number }[] = [];
    for (let lat = LAT_TOP; lat >= LAT_BOTTOM; lat -= STEP) {
      for (let lon = -180; lon <= 180; lon += STEP) {
        if (LAND.some((poly) => inside([lon, lat], poly))) out.push(project([lon, lat]));
      }
    }
    return out;
  }, []);

  const hub = project(HUB);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Sellers worldwide shipping through HasaPrint's US facility">
      <g className="fill-ink-tertiary/25 dark:fill-white/15">
        {dots.map((d) => (
          <circle key={`${d.x.toFixed(1)}-${d.y.toFixed(1)}`} cx={d.x} cy={d.y} r={2.1} />
        ))}
      </g>

      {ORIGINS.map((o, i) => {
        const p = project(o.at);
        const labelY = o.below ? p.y + 14 : p.y - 32;
        return (
          <g key={o.label}>
            <motion.path
              d={arcPath(o.at, HUB)}
              fill="none"
              className="stroke-primary-500/70 dark:stroke-primary-400/70"
              strokeWidth={1.6}
              strokeDasharray="1 6"
              strokeLinecap="round"
              initial={reduce ? false : { pathLength: 0, opacity: 0 }}
              whileInView={{ pathLength: 1, opacity: 1 }}
              viewport={{ once: true, margin: '-80px' }}
              transition={{ duration: 1.6, delay: 0.3 + i * 0.25, ease: [0.16, 1, 0.3, 1] }}
            />
            <motion.g
              initial={reduce ? false : { opacity: 0, y: 6 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-80px' }}
              transition={{ duration: 0.5, delay: 0.15 + i * 0.25 }}
            >
              <circle cx={p.x} cy={p.y} r={5} className="fill-primary-600 dark:fill-primary-400" />
              <circle cx={p.x} cy={p.y} r={9} className="fill-primary-500/20" />
              <rect x={p.x - 34} y={labelY} width={68} height={20} rx={10} className="fill-[#1d1d1f] dark:fill-white" />
              <text
                x={p.x}
                y={labelY + 13.5}
                textAnchor="middle"
                className="fill-white text-[10.5px] font-semibold dark:fill-[#1d1d1f]"
              >
                {o.label}
              </text>
            </motion.g>
          </g>
        );
      })}

      {/* Xưởng US: vòng sóng lan */}
      {!reduce &&
        [0, 1].map((k) => (
          <motion.circle
            key={k}
            cx={hub.x}
            cy={hub.y}
            r={8}
            className="fill-none stroke-primary-500"
            strokeWidth={1.5}
            animate={{ r: [8, 34], opacity: [0.7, 0] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: 'easeOut', delay: k * 1.2 }}
          />
        ))}
      <circle cx={hub.x} cy={hub.y} r={8} className="fill-primary-600 stroke-white dark:fill-primary-400" strokeWidth={3} />
      <rect x={hub.x - 66} y={hub.y + 16} width={132} height={24} rx={12} className="fill-primary-600" />
      <text x={hub.x} y={hub.y + 32} textAnchor="middle" className="fill-white text-[11px] font-semibold">
        HasaPrint · USA
      </text>
    </svg>
  );
}
