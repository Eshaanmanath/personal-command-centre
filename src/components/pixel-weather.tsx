import { memo } from "react";

export type WeatherScene = "sunny" | "cloudy" | "rainy";

const W = 48;
const H = 36;

const COLORS = {
  sun: "#f0dcae",
  sunLight: "#fbf1cf",
  sunShade: "#e3c585",
  moon: "#ece5d6",
  moonShade: "#cfc7ea",
  cloud: "#fbf7ee",
  cloudShade: "#d8cbb3",
  nightCloud: "#a9a3c4",
  nightCloudShade: "#827c9f",
  rain: "#b9d2e6",
  star: "#fbf7ee",
  starPink: "#f2c4d0",
} as const;

type Grid = Array<Array<string | null>>;

function makeGrid(): Grid {
  return Array.from({ length: H }, () => Array<string | null>(W).fill(null));
}

function put(grid: Grid, x: number, y: number, color: string) {
  if (x >= 0 && x < W && y >= 0 && y < H) grid[y][x] = color;
}

function disc(grid: Grid, cx: number, cy: number, r: number, color: string) {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= (r - 0.35) ** 2) put(grid, x, y, color);
    }
  }
}

function sun(grid: Grid, cx: number, cy: number, r: number, rays: boolean) {
  disc(grid, cx, cy, r, COLORS.sun);
  // lower-right shade and upper-left highlight give the disc some form
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      if (grid[y]?.[x] !== COLORS.sun) continue;
      const d = (x - cx) + (y - cy);
      if (d >= r) put(grid, x, y, COLORS.sunShade);
      else if (d <= -r - 1) put(grid, x, y, COLORS.sunLight);
    }
  }
  if (!rays) return;
  const inner = r + 3;
  const outer = r + 6;
  for (let i = inner; i <= outer; i++) {
    put(grid, cx, cy - i, COLORS.sun);
    put(grid, cx, cy + i, COLORS.sun);
    put(grid, cx - i, cy, COLORS.sun);
    put(grid, cx + i, cy, COLORS.sun);
  }
  for (let i = inner - 1; i <= outer - 2; i++) {
    put(grid, cx - i, cy - i, COLORS.sunShade);
    put(grid, cx + i, cy - i, COLORS.sunShade);
    put(grid, cx - i, cy + i, COLORS.sunShade);
    put(grid, cx + i, cy + i, COLORS.sunShade);
  }
}

function moon(grid: Grid, cx: number, cy: number, r: number) {
  disc(grid, cx, cy, r, COLORS.moon);
  // bite out of the disc for the crescent
  const bx = cx + Math.round(r * 0.55);
  const by = cy - Math.round(r * 0.35);
  const br = r * 0.85;
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      if ((x - bx) ** 2 + (y - by) ** 2 <= br * br && grid[y]) grid[y][x] = null;
    }
  }
  // soft shade along the inner edge
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      if (grid[y]?.[x] === COLORS.moon && (grid[y]?.[x + 1] === null || grid[y + 1]?.[x] === null) && x > cx - r + 1) {
        put(grid, x, y, COLORS.moonShade);
      }
    }
  }
}

function cloud(grid: Grid, cx: number, by: number, w: number, light: string, shade: string) {
  const mask = new Set<string>();
  const mark = (x: number, y: number) => mask.add(`${x},${y}`);
  const half = Math.floor(w / 2);
  const h = Math.max(3, Math.round(w * 0.16));
  // flat base with rounded ends
  for (let y = by - h; y <= by; y++) {
    for (let x = cx - half; x <= cx + half; x++) {
      const edge = Math.min(x - (cx - half), cx + half - x);
      const corner = y === by - h || y === by ? 1 : 0;
      if (edge >= corner) mark(x, y);
    }
  }
  const bumps: Array<[number, number, number]> = [
    [cx - Math.round(w * 0.22), by - h, Math.round(w * 0.17)],
    [cx + Math.round(w * 0.02), by - h - Math.round(w * 0.08), Math.round(w * 0.25)],
    [cx + Math.round(w * 0.27), by - h + 1, Math.round(w * 0.15)],
  ];
  for (const [bx, byy, r] of bumps) {
    for (let y = byy - r; y <= byy + r; y++) {
      for (let x = bx - r; x <= bx + r; x++) {
        if ((x - bx) ** 2 + (y - byy) ** 2 <= r * r && y <= by) mark(x, y);
      }
    }
  }
  for (const key of mask) {
    const [x, y] = key.split(",").map(Number);
    const belowEmpty = !mask.has(`${x},${y + 1}`);
    put(grid, x, y, belowEmpty ? shade : light);
  }
}

function drops(grid: Grid, topY: number) {
  const count = 11;
  for (let i = 0; i < count; i++) {
    const x = 9 + Math.round(i * 3.05);
    const y = topY + ((i * 5) % 8);
    put(grid, x, y, COLORS.rain);
    put(grid, x - 1, y + 1, COLORS.rain);
    put(grid, x - 2, y + 2, COLORS.rain);
  }
}

function stars(grid: Grid, spots: Array<[number, number, boolean?]>) {
  for (const [x, y, big] of spots) {
    put(grid, x, y, COLORS.star);
    if (big) {
      put(grid, x - 1, y, COLORS.starPink);
      put(grid, x + 1, y, COLORS.starPink);
      put(grid, x, y - 1, COLORS.starPink);
      put(grid, x, y + 1, COLORS.starPink);
    }
  }
}

function build(scene: WeatherScene, night: boolean): Grid {
  const g = makeGrid();
  const light = night ? COLORS.nightCloud : COLORS.cloud;
  const shade = night ? COLORS.nightCloudShade : COLORS.cloudShade;

  if (scene === "sunny") {
    if (night) {
      moon(g, 24, 17, 9);
      stars(g, [[7, 7, true], [40, 9], [12, 26], [37, 27, true], [30, 5], [5, 17], [43, 19]]);
    } else {
      sun(g, 24, 18, 8, true);
      cloud(g, 36, 31, 14, light, shade);
    }
  } else if (scene === "cloudy") {
    if (night) {
      moon(g, 31, 11, 7);
      stars(g, [[8, 8, true], [42, 5], [19, 5], [44, 19]]);
    } else {
      sun(g, 31, 12, 6, false);
    }
    cloud(g, 19, 25, 28, light, shade);
    cloud(g, 36, 30, 16, light, shade);
  } else {
    if (night) {
      stars(g, [[6, 6], [41, 4, true], [24, 3]]);
    } else {
      sun(g, 36, 8, 4, false);
    }
    cloud(g, 21, 19, 30, light, shade);
    cloud(g, 36, 22, 14, light, shade);
    drops(g, 24);
  }
  return g;
}

function toRects(grid: Grid) {
  const rects: Array<{ x: number; y: number; w: number; fill: string }> = [];
  for (let y = 0; y < H; y++) {
    let x = 0;
    while (x < W) {
      const color = grid[y][x];
      if (!color) {
        x++;
        continue;
      }
      let end = x + 1;
      while (end < W && grid[y][end] === color) end++;
      rects.push({ x, y, w: end - x, fill: color });
      x = end;
    }
  }
  return rects;
}

const LABELS: Record<WeatherScene, string> = {
  sunny: "sunny",
  cloudy: "cloudy",
  rainy: "rainy",
};

function PixelWeatherImpl({ scene, night }: { scene: WeatherScene; night: boolean }) {
  const rects = toRects(build(scene, night));
  return (
    <svg
      className="pixel-weather"
      viewBox={`0 0 ${W} ${H}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={`Pixel art: ${LABELS[scene]} ${night ? "night" : "day"}`}
    >
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w + 0.02} height={1.02} fill={r.fill} />
      ))}
    </svg>
  );
}

const PixelWeather = memo(PixelWeatherImpl);
export default PixelWeather;
