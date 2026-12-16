import fs from "node:fs";

const MAX_WIDTH = 42;
const MAX_HEIGHT = 23;

const [file, artFile] = process.argv.slice(2);
const hostname = process.env.HOSTNAME_LABEL ?? "";
const caption = process.env.CAPTION ?? "";
const artColor = process.env.ART_COLOR || "#3fb950";
const texts = (process.env.TEXTS ?? "").split("|").map((t) => t.trim()).filter(Boolean);
const len = (s) => [...s].length;

function fail(message) {
  console.error(message);
  process.exit(1);
}

const lines = fs.readFileSync(artFile, "utf8").replaceAll("\t", "    ").split(/\r?\n/).map((l) => l.trimEnd());
while (lines.length && !lines[0]) lines.shift();
while (lines.length && !lines.at(-1)) lines.pop();
if (!lines.length) fail("art.txt is empty.");
const indent = Math.min(...lines.filter(Boolean).map((l) => l.length - l.trimStart().length));
const art = lines.map((l) => l.slice(indent));
const width = Math.max(...art.map(len));

if (width > MAX_WIDTH) fail(`The art is ${width} columns wide; the maximum is ${MAX_WIDTH}.`);
if (art.length > MAX_HEIGHT) fail(`The art has ${art.length} lines; the maximum is ${MAX_HEIGHT}.`);
if (len(caption) > MAX_WIDTH) fail(`CAPTION is longer than ${MAX_WIDTH} characters.`);
if (len(hostname) > 30) fail("HOSTNAME_LABEL is longer than 30 characters.");
for (const t of texts) if (len(t) > 60) fail(`This text is longer than 60 characters: ${t}`);

let code = fs.readFileSync(file, "utf8").replaceAll("\r\n", "\n");
function replace(search, replacement) {
  if (!code.includes(search)) fail(`Not found in the package (did the version change?): ${search}`);
  code = code.replaceAll(search, () => replacement);
}

replace("text: `${githubId}@MacBook`", `text: githubId + ${JSON.stringify(hostname ? "@" + hostname : "")}`);

const artRow = 2 + Math.floor((MAX_HEIGHT - art.length) / 2);
const artCol = 2 + Math.floor((MAX_WIDTH - width) / 2);
replace('drawPane(grid, palette, 1, 0, 14, 45, "0:profile", true);', 'drawPane(grid, palette, 1, 0, 38, 45, "0:profile", true);');
replace("CAT.forEach((line, i) => grid.put(3 + i, 2, line, palette.cat, true));",
  `${JSON.stringify(art)}.forEach((line, i) => grid.put(${artRow} + i, ${artCol}, line, ${JSON.stringify(artColor)}, true));`);
replace('grid.put(9, 3, "~ meow ~", palette.dim);',
  `grid.put(25, ${2 + Math.floor((MAX_WIDTH - len(caption)) / 2)}, ${JSON.stringify(caption)}, palette.mute);`);
replace("const infoX = 15;", "const infoX = 8;");
replace("grid.put(2, infoX", "grid.put(27, infoX");
replace("grid.put(3, infoX", "grid.put(28, infoX");
replace("grid.put(4 + i, infoX", "grid.put(29 + i, infoX");
replace("grid.put(12, infoX", "grid.put(37, infoX");

replace("drawGraphPane(grid, palette, data, today);\n  drawLanguagesPane(grid, palette, data);\n  drawStatusBar(grid,",
  `const shift = (f, c) => ({ setGroup: grid.setGroup, put: (row, col, ...rest) => grid.put(row + f, col + c, ...rest) });
  drawGraphPane(shift(0, 46), palette, data, today);
  drawLanguagesPane(shift(12, -27), palette, data);
  drawStatusBar(shift(12, 0),`);
replace("drawPane(grid, palette, 15, 0, 26, 72,", "drawPane(grid, palette, 15, 0, 26, 65,");
replace('grid.put(25, 56, "less"', 'grid.put(25, 49, "less"');
replace("grid.put(25, 61 + i", "grid.put(25, 54 + i");
replace('grid.put(25, 67, "more"', 'grid.put(25, 60, "more"');
replace("drawPane(grid, palette, 15, 73, 26, 111,", "drawPane(grid, palette, 15, 73, 26, 138,");
replace("const barCols = 16;", "const barCols = 40;");
replace("truncateFit(name, 11)", "truncateFit(name, 15)");
replace("grid.put(row, 87", "grid.put(row, 91");
replace("grid.put(row, 104,", "grid.put(row, 133,");

replace("const ROWS = 29;", "const ROWS = 41;");
replace("gridTop + 27 * LINE_H", "gridTop + 39 * LINE_H");
replace("GRID_Y + 27 * LINE_H", "GRID_Y + 39 * LINE_H");

if (texts.length) {
  const start = code.indexOf('  svg.push(`<text x="${commandX.toFixed(1)}"');
  const end = code.indexOf("  svg.push(`<g transform=", start);
  if (start < 0 || end < 0) fail("Command line not found in the package (did the version change?).");
  code = code.slice(0, start) + `  svg.push(...loopingText(${JSON.stringify(texts)}, commandX, promptY, palette));\n` + code.slice(end);
  code += `
function loopingText(texts, x, y, palette) {
  const events = [];
  let t = 0;
  texts.forEach((text, i) => {
    const total = [...text].length;
    for (let n = 0; n <= total; n += 1) { events.push([t, i, n]); t += 0.08; }
    t += 1.8;
    for (let n = total - 1; n >= 0; n -= 1) { events.push([t, i, n]); t += 0.035; }
    t += 0.4;
  });
  const animate = (attr, valueOf) => {
    const pairs = events.map((e) => [(e[0] / t).toFixed(5), valueOf(e)]).filter((p, j, a) => j === 0 || p[1] !== a[j - 1][1]);
    return \`<animate attributeName="\${attr}" calcMode="discrete" dur="\${t.toFixed(2)}s" repeatCount="indefinite" keyTimes="\${pairs.map((p) => p[0]).join(";")}" values="\${pairs.map((p) => p[1]).join(";")}"/>\`;
  };
  const px = (n) => (n * CELL_W).toFixed(1);
  const out = texts.map((text, i) => {
    const total = [...text].length;
    return \`<clipPath id="loop\${i}"><rect x="\${x}" y="\${y - 16}" width="\${i === 0 ? px(total) : 0}" height="22">\${animate("width", (e) => (e[1] === i ? px(e[2]) : 0))}</rect></clipPath>\`
      + \`<text x="\${x.toFixed(1)}" y="\${y}" font-size="\${FONT_SIZE + 1}" font-family="Consolas, Menlo, monospace" fill="\${palette.fg}" textLength="\${px(total)}" lengthAdjust="spacingAndGlyphs" clip-path="url(#loop\${i})">\${escapeXml(text)}</text>\`;
  });
  out.push(\`<rect x="\${x}" y="\${y - 13}" width="\${CELL_W}" height="17" fill="\${palette.fg}">\${animate("x", (e) => (x + e[2] * CELL_W + 1).toFixed(1))}<animate attributeName="opacity" calcMode="discrete" dur="1s" repeatCount="indefinite" keyTimes="0;0.5" values="1;0"/></rect>\`);
  return out;
}
`;
}
fs.writeFileSync(file, code);