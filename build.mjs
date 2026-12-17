import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { build } from "esbuild";

// The browser script is bundled first, then embedded in the post step as a string.
const client = await build({
  entryPoints: ["src/client.js"],
  bundle: true,
  minify: true,
  format: "iife",
  target: "es2022",
  write: false,
});

const { metafile } = await build({
  entryPoints: ["src/main.js", "src/sampler.js", "src/post.js"],
  bundle: true,
  platform: "node",
  target: "node24",
  format: "esm",
  outdir: "dist",
  metafile: true,
  // Only downloads need unzip-stream, and this action never downloads. Leaving it out also leaves
  // out `buffers`, a dependency that states no license.
  alias: { "unzip-stream": "./src/unused.js" },
  define: { CLIENT_JS: JSON.stringify(client.outputFiles[0].text) },
  // Some dependencies are CommonJS and call require() at run time.
  banner: {
    js: 'import { createRequire as __cr } from "node:module"; const require = __cr(import.meta.url);',
  },
});

// dist/ contains copies of these packages, so their notices have to travel with it.
const roots = new Set(
  Object.keys(metafile.inputs)
    .map((path) => path.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//)?.[1])
    .filter(Boolean),
);
const notices = [...roots].sort().map((root) => {
  const { name, version, license } = JSON.parse(readFileSync(`${root}/package.json`, "utf8"));
  const files = readdirSync(root).filter((f) => /^(licen[cs]e|copying|notice)/i.test(f)).sort();
  if (!license && files.length === 0) throw new Error(`${name}@${version} states no license`);
  const readme = readdirSync(root).find((f) => /^readme/i.test(f));
  const fromReadme = readme
    ? readFileSync(`${root}/${readme}`, "utf8").match(/^#+ *licen[cs]e[\s\S]*/im)?.[0].trim()
    : "";
  const text = files.map((f) => readFileSync(`${root}/${f}`, "utf8").trim()).join("\n\n");
  return `${name} ${version} (${license ?? "see below"})\n\n${text || fromReadme || "The package ships no license file."}\n`;
});
writeFileSync("dist/THIRD_PARTY_LICENSES.txt", notices.join(`\n${"-".repeat(72)}\n\n`));
