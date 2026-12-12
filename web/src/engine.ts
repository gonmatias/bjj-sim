// Carga el motor de Python (bjjsim) dentro de Pyodide y lo expone con tipos.

import type { Edge, Info, MatchState, PlayResult, RivalStyle } from "./types";

export const PYODIDE_VERSION = "0.27.7";
export const PYODIDE_URL = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;

interface PyodideLike {
  FS: { mkdirTree(path: string): void; writeFile(path: string, data: string): void };
  runPython(code: string): unknown;
  pyimport(name: string): Record<string, (...args: unknown[]) => string>;
}

type LoadPyodide = (opts: { indexURL: string }) => Promise<PyodideLike>;

declare global {
  interface Window {
    loadPyodide?: LoadPyodide;
  }
}

export interface Engine {
  info(): Info;
  graph(): Edge[];
  newMatch(rival: RivalStyle, turns: number, seed?: number | null): MatchState;
  play(moveId: string): PlayResult;
  replay(rival: RivalStyle, turns: number, seed: number, moveIds: string[]): MatchState;
}

const HOME = "/home/pyodide";

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`No se pudo cargar ${src}`));
    document.head.appendChild(s);
  });
}

/** baseUrl: dónde están los archivos py/ copiados por scripts/copy-engine.mjs. */
export async function loadEngine(baseUrl: string): Promise<Engine> {
  if (!window.loadPyodide) await loadScript(`${PYODIDE_URL}pyodide.js`);
  const pyodide = await window.loadPyodide!({ indexURL: PYODIDE_URL });

  const manifest: { files: string[] } = await (await fetch(`${baseUrl}py/manifest.json`)).json();
  await Promise.all(
    manifest.files.map(async (file) => {
      const text = await (await fetch(`${baseUrl}py/${file}`)).text();
      const dir = file.split("/").slice(0, -1).join("/");
      pyodide.FS.mkdirTree(`${HOME}/${dir}`);
      pyodide.FS.writeFile(`${HOME}/${file}`, text);
    }),
  );
  pyodide.runPython(`import sys\nif "${HOME}" not in sys.path: sys.path.insert(0, "${HOME}")`);
  const api = pyodide.pyimport("bjjsim.web_api");

  return {
    info: () => JSON.parse(api.info()),
    graph: () => JSON.parse(api.graph()),
    newMatch: (rival, turns, seed = null) => JSON.parse(api.new_match(rival, turns, seed)),
    play: (moveId) => JSON.parse(api.play(moveId)),
    replay: (rival, turns, seed, moveIds) => JSON.parse(api.replay(rival, turns, seed, moveIds.join(","))),
  };
}
