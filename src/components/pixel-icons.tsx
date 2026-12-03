import { memo } from "react";

export type PixelIconName =
  | "home"
  | "tasks"
  | "calendar"
  | "inbox"
  | "projects"
  | "settings"
  | "signout"
  | "theme";

// x = currentColor, o = outline, w = cream, p = pink, g = sage, y = butter, s = sand
const ART: Record<PixelIconName, string[]> = {
  home: [
    "....pp....",
    "...pppp...",
    "..pppppp..",
    ".pppppppp.",
    "xxxxxxxxxx",
    ".xxxxxxxx.",
    ".xxooxxxx.",
    ".xxooxxxx.",
    ".xxooxxxx.",
    ".xxxxxxxx.",
  ],
  tasks: [
    ".xxxxxxxx.",
    ".xwwwwwwx.",
    ".xwwwwgwx.",
    ".xgwwgwwx.",
    ".xwggwwwx.",
    ".xwwwwwwx.",
    ".xooooowx.",
    ".xwwwwwwx.",
    ".xxxxxxxx.",
    "..........",
  ],
  calendar: [
    "..o....o..",
    ".xxxxxxxx.",
    ".xppppppx.",
    ".xxxxxxxx.",
    ".xwwwwwwx.",
    ".xwowowwx.",
    ".xwwwwwwx.",
    ".xwowowwx.",
    ".xwwwwwwx.",
    ".xxxxxxxx.",
  ],
  inbox: [
    "..........",
    "xxxxxxxxxx",
    "xwwwwwwwwx",
    "xowwwwwwox",
    "xwowwwwowx",
    "xwwowwowwx",
    "xwwwooowwx",
    "xwwwwwwwwx",
    "xxxxxxxxxx",
    "..........",
  ],
  projects: [
    ".oooooooo.",
    "osssssssso",
    "osssssssso",
    "oooooooooo",
    "osssyyssso",
    "osssyyssso",
    "osssssssso",
    "osssssssso",
    "oooooooooo",
    "..........",
  ],
  settings: [
    "....xx....",
    ".x.xxxx.x.",
    "..xxxxxx..",
    ".xxx..xxx.",
    "xxx....xxx",
    "xxx....xxx",
    ".xxx..xxx.",
    "..xxxxxx..",
    ".x.xxxx.x.",
    "....xx....",
  ],
  signout: [
    ".xxxxxx...",
    ".xwwwwx...",
    ".xwwwwx.p.",
    ".xwwwwx.pp",
    ".xwwwwpppp",
    ".xwwwwx.pp",
    ".xwowwx.p.",
    ".xwwwwx...",
    ".xwwwwx...",
    ".xxxxxx...",
  ],
  theme: [
    "...oooo...",
    "...owwo...",
    "...owwo...",
    "..oowwoo..",
    ".oppppppo.",
    "oppwpppppo",
    "opwppppppo",
    "oppppppppo",
    ".oppppppo.",
    "..oooooo..",
  ],
};

const COLORS: Record<string, string> = {
  x: "currentColor",
  o: "#14130f",
  w: "#fbf7ee",
  p: "#f2c4d0",
  g: "#bcd5c3",
  y: "#f0dcae",
  s: "#d8cbb3",
};

function PixelIconImpl({ name }: { name: PixelIconName }) {
  const rows = ART[name];
  const rects: Array<{ x: number; y: number; w: number; fill: string }> = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === "." || !COLORS[ch]) {
        x++;
        continue;
      }
      let end = x + 1;
      while (end < row.length && row[end] === ch) end++;
      rects.push({ x, y, w: end - x, fill: COLORS[ch] });
      x = end;
    }
  });
  return (
    <svg className="pixel-icon" viewBox="0 0 10 10" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w + 0.02} height={1.02} fill={r.fill} />
      ))}
    </svg>
  );
}

const PixelIcon = memo(PixelIconImpl);
export default PixelIcon;
