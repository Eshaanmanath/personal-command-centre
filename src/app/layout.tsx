import type { Metadata, Viewport } from "next";
import {
  Hanken_Grotesk,
  Kaushan_Script,
  Pixelify_Sans,
  Press_Start_2P,
  Syne,
  Oswald,
  Playfair_Display,
} from "next/font/google";
import "./globals.css";

/* ---- Clean theme fonts (default) ---- */
const sans = Hanken_Grotesk({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const script = Kaushan_Script({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-script",
  display: "swap",
});

/* ---- Pixel theme fonts. preload: false so they only download when that theme is used ---- */
const pixelUi = Pixelify_Sans({
  subsets: ["latin"],
  variable: "--font-pixel-ui",
  display: "swap",
  preload: false,
});

const pixelDisplay = Press_Start_2P({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-pixel-display",
  display: "swap",
  preload: false,
});

/* ---- Grit theme fonts: extended black, light condensed, and an italic accent ---- */
const gritWide = Syne({
  subsets: ["latin"],
  variable: "--font-grit-wide",
  display: "swap",
  preload: false,
});

const gritCond = Oswald({
  subsets: ["latin"],
  variable: "--font-grit-cond",
  display: "swap",
  preload: false,
});

const gritSerif = Playfair_Display({
  subsets: ["latin"],
  style: ["italic"],
  variable: "--font-grit-serif",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "Personal Command Centre",
  description: "Your personal productivity workspace",
};

export const viewport: Viewport = {
  themeColor: "#1e1e1c",
};

// Runs before first paint so the saved theme never flashes.
// Change DEFAULT_THEME to 'clean' or 'pixel' to start somewhere else. A theme picked with the dock button is remembered.
const DEFAULT_THEME = "grit";
const themeInit = `try{var t=localStorage.getItem('pcc-theme')||'${DEFAULT_THEME}';if(t==='pixel'||t==='grit'){document.documentElement.dataset.theme=t}}catch(e){var t='${DEFAULT_THEME}';if(t==='pixel'||t==='grit'){document.documentElement.dataset.theme=t}}`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const fontClasses = [
    sans.variable,
    script.variable,
    pixelUi.variable,
    pixelDisplay.variable,
    gritWide.variable,
    gritCond.variable,
    gritSerif.variable,
  ].join(" ");

  return (
    <html lang="en" className={fontClasses} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
      </head>
      <body>
        {/* Grit theme "diffusion": blurs a shape, then dithers its edge with noise so it breaks up into grain */}
        <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true" focusable="false">
          <filter id="diffuse-sand" x="-60%" y="-60%" width="220%" height="220%" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceAlpha" stdDeviation="40" result="blur" />
            <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="11" result="noise" />
            <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.6 0 0 0 -0.2" result="noiseAlpha" />
            <feComposite in="blur" in2="noiseAlpha" operator="arithmetic" k1="0" k2="1" k3="-1" k4="0" result="diff" />
            <feComponentTransfer in="diff" result="mask">
              <feFuncA type="linear" slope="14" intercept="0" />
            </feComponentTransfer>
            <feFlood floodColor="#d8cbb3" result="color" />
            <feComposite in="color" in2="mask" operator="in" />
          </filter>
          <filter id="diffuse-rose" x="-60%" y="-60%" width="220%" height="220%" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceAlpha" stdDeviation="40" result="blur" />
            <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="5" result="noise" />
            <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.6 0 0 0 -0.2" result="noiseAlpha" />
            <feComposite in="blur" in2="noiseAlpha" operator="arithmetic" k1="0" k2="1" k3="-1" k4="0" result="diff" />
            <feComponentTransfer in="diff" result="mask">
              <feFuncA type="linear" slope="14" intercept="0" />
            </feComponentTransfer>
            <feFlood floodColor="#f2c4d0" result="color" />
            <feComposite in="color" in2="mask" operator="in" />
          </filter>
          <filter id="diffuse-sand-sm" x="-60%" y="-60%" width="220%" height="220%" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceAlpha" stdDeviation="22" result="blur" />
            <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="3" result="noise" />
            <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.6 0 0 0 -0.2" result="noiseAlpha" />
            <feComposite in="blur" in2="noiseAlpha" operator="arithmetic" k1="0" k2="1" k3="-1" k4="0" result="diff" />
            <feComponentTransfer in="diff" result="mask">
              <feFuncA type="linear" slope="14" intercept="0" />
            </feComponentTransfer>
            <feFlood floodColor="#d8cbb3" result="color" />
            <feComposite in="color" in2="mask" operator="in" />
          </filter>
          <filter id="diffuse-rose-sm" x="-60%" y="-60%" width="220%" height="220%" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceAlpha" stdDeviation="24" result="blur" />
            <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="9" result="noise" />
            <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.6 0 0 0 -0.2" result="noiseAlpha" />
            <feComposite in="blur" in2="noiseAlpha" operator="arithmetic" k1="0" k2="1" k3="-1" k4="0" result="diff" />
            <feComponentTransfer in="diff" result="mask">
              <feFuncA type="linear" slope="14" intercept="0" />
            </feComponentTransfer>
            <feFlood floodColor="#f2c4d0" result="color" />
            <feComposite in="color" in2="mask" operator="in" />
          </filter>
        </svg>
        {children}
      </body>
    </html>
  );
}
