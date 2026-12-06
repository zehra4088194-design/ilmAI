// Node loader hooks used by the registry/integration tests: resolves "@/..." and extensionless imports,
// and transpiles .ts/.tsx with the TypeScript compiler (no bundler needed).
import { pathToFileURL, fileURLToPath } from "node:url";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, resolve as pathResolve } from "node:path";
import { createRequire } from "node:module";

const root = pathResolve(dirname(fileURLToPath(import.meta.url)), "..");
const ts = createRequire(import.meta.url)("typescript");
const EXT = [".ts", ".tsx", ".js", ".mjs"];

function tryFile(base) {
  if (existsSync(base) && statSync(base).isFile()) return base;
  for (const e of EXT) if (existsSync(base + e)) return base + e;
  for (const e of EXT) if (existsSync(pathResolve(base, "index" + e))) return pathResolve(base, "index" + e);
  return null;
}

export async function resolve(specifier, context, next) {
  let base = null;
  if (specifier.startsWith("@/")) base = pathResolve(root, "src", specifier.slice(2));
  else if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith("file:")) {
    base = pathResolve(dirname(fileURLToPath(context.parentURL)), specifier);
  }
  if (base) {
    const file = tryFile(base);
    if (file) return { url: pathToFileURL(file).href, shortCircuit: true };
  }
  return next(specifier, context);
}

export async function load(url, context, next) {
  if (url.startsWith("file:") && /\.(ts|tsx)$/.test(url) && !url.includes("/node_modules/")) {
    let src = readFileSync(fileURLToPath(url), "utf8");
    // Vite's import.meta.glob does not exist in node: emulate the one call the registry makes.
    if (/import\.meta\.glob\(\s*"\.\/\*\/index\.ts"/.test(src)) {
      const dir = dirname(fileURLToPath(url));
      const names = readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(pathResolve(dir, d.name, "index.ts"))).map((d) => d.name);
      const imports = names.map((n, i) => `import * as __m${i} from "./${n}/index.ts";`).join("\n");
      const obj = "{" + names.map((n, i) => `"./${n}/index.ts": __m${i}`).join(",") + "}";
      src = imports + "\n" + src.replace(/import\.meta\.glob\(\s*"\.\/\*\/index\.ts"[^)]*\)/, obj);
    }
    const out = ts.transpileModule(src, {
      fileName: fileURLToPath(url),
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX, verbatimModuleSyntax: false },
    });
    return { format: "module", source: out.outputText, shortCircuit: true };
  }
  return next(url, context);
}
