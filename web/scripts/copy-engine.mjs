// Copia el motor de Python y los datos a public/py para que el navegador los cargue en Pyodide.
// El motor no se duplica en el repo: se copia en cada build desde ../bjjsim y ../data.
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const web = join(dirname(fileURLToPath(import.meta.url)), "..");
const root = join(web, "..");
const out = join(web, "public", "py");

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, "bjjsim"), { recursive: true });
mkdirSync(join(out, "data"), { recursive: true });

const files = [];
for (const f of readdirSync(join(root, "bjjsim")).filter((f) => f.endsWith(".py")).sort()) {
  writeFileSync(join(out, "bjjsim", f), readFileSync(join(root, "bjjsim", f)));
  files.push(`bjjsim/${f}`);
}

// Por las dudas: ningún link a Notion llega al sitio, aunque alguien lo vuelva a poner en el JSON.
const data = JSON.parse(readFileSync(join(root, "data", "techniques.json"), "utf8"));
for (const t of [...data.techniques, ...(data.generic_moves ?? [])]) delete t.notion_url;
writeFileSync(join(out, "data", "techniques.json"), JSON.stringify(data));
files.push("data/techniques.json");

writeFileSync(join(out, "manifest.json"), JSON.stringify({ files }, null, 2));
console.log(`Motor copiado a public/py (${files.length} archivos)`);
