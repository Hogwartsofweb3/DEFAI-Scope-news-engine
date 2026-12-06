import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import type { Font } from "satori";

const require = createRequire(import.meta.url);

let cachedFonts: Font[] | null = null;

function tryReadFont(candidates: string[]): Buffer | null {
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        return fs.readFileSync(candidate);
      }
    } catch {
      // continue
    }
  }
  return null;
}

function resolveFontsourceFile(pkg: string, filename: string): string | null {
  try {
    const pkgJson = require.resolve(`${pkg}/package.json`);
    const dir = path.dirname(pkgJson);
    const target = path.join(dir, "files", filename);
    return fs.existsSync(target) ? target : null;
  } catch {
    return null;
  }
}

export function loadGraphicsFonts(): Font[] {
  if (cachedFonts) return cachedFonts;

  const jakartaRegular = tryReadFont(
    [
      resolveFontsourceFile(
        "@fontsource/plus-jakarta-sans",
        "plus-jakarta-sans-latin-500-normal.woff"
      ),
      resolveFontsourceFile(
        "@fontsource/plus-jakarta-sans",
        "plus-jakarta-sans-latin-400-normal.woff"
      ),
      "C:/Windows/Fonts/segoeui.ttf",
      "C:/Windows/Fonts/arial.ttf",
      "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ].filter(Boolean) as string[]
  );

  const jakartaBold = tryReadFont(
    [
      resolveFontsourceFile(
        "@fontsource/plus-jakarta-sans",
        "plus-jakarta-sans-latin-700-normal.woff"
      ),
      resolveFontsourceFile(
        "@fontsource/plus-jakarta-sans",
        "plus-jakarta-sans-latin-800-normal.woff"
      ),
      "C:/Windows/Fonts/segoeuib.ttf",
      "C:/Windows/Fonts/arialbd.ttf",
      "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ].filter(Boolean) as string[]
  );

  const monoRegular = tryReadFont(
    [
      resolveFontsourceFile(
        "@fontsource/jetbrains-mono",
        "jetbrains-mono-latin-600-normal.woff"
      ),
      resolveFontsourceFile(
        "@fontsource/jetbrains-mono",
        "jetbrains-mono-latin-400-normal.woff"
      ),
      "C:/Windows/Fonts/consola.ttf",
      "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",
    ].filter(Boolean) as string[]
  );

  const fonts: Font[] = [];

  if (jakartaRegular) {
    fonts.push({
      name: "Plus Jakarta Sans",
      data: jakartaRegular,
      weight: 500,
      style: "normal",
    });
  }
  if (jakartaBold) {
    fonts.push({
      name: "Plus Jakarta Sans",
      data: jakartaBold,
      weight: 700,
      style: "normal",
    });
  }
  if (monoRegular) {
    fonts.push({
      name: "JetBrains Mono",
      data: monoRegular,
      weight: 600,
      style: "normal",
    });
  }

  if (fonts.length === 0) {
    throw new Error("No compatible TTF/WOFF fonts found for Satori renderer.");
  }

  cachedFonts = fonts;
  return fonts;
}
