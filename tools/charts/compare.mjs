import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import { build } from "vite";
import tailwindcss from "@tailwindcss/vite";
import { chromium } from "playwright-core";
import sharp from "sharp";
import { measure, pitch, width, height, regressions } from "./measure.mjs";

const out = resolve(".chart-report");
const refs = resolve(".chart-references");
const baseline = resolve(refs, "baseline.json");
const mode = process.argv[2];
if (process.argv.length > 3 || (mode && !["--record", "--check", "--strict"].includes(mode))) {
  throw Error("Use one of --record, --check or --strict");
}
const raw = { width, height, channels: 3 };
const save = (data, file) => sharp(data, { raw }).png().toFile(resolve(out, file));

// Use the real component and Tailwind styles without booting the clinic app.
// The page has no server, account, cookies or network access.
const bundle = await build({
  configFile: false,
  logLevel: "error",
  envFile: false,
  resolve: { alias: { "@": resolve("src") } },
  plugins: [tailwindcss()],
  esbuild: { jsx: "automatic" },
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    write: false,
    lib: { entry: resolve("tools/charts/scenes.tsx"), name: "Charts", formats: ["iife"] },
  },
});
const assets = bundle[0].output;
const browser = await chromium.launch({
  channel: process.env.CHART_BROWSER || (process.platform === "win32" ? "msedge" : "chrome"),
});
try {
  const page = await browser.newPage({ viewport: { width, height: 340 }, deviceScaleFactor: 1 });
  await page.route("**/*", (route) => route.abort());
  await page.setContent('<!doctype html><div id="chart"></div>');
  await page.addStyleTag({ content: assets.find((a) => a.fileName.endsWith(".css")).source });
  await page.addScriptTag({ content: assets.find((a) => a.type === "chunk").code });
  const { steps, positions } = await page.evaluate(() => ({
    steps: window.Charts.steps,
    positions: window.Charts.positions,
  }));
  await mkdir(out, { recursive: true });
  await mkdir(refs, { recursive: true });
  const files = (await readdir(refs)).filter((name) => name.endsWith(".png"));
  const known = new Set(steps.map((step) => step.id + ".png"));
  if (known.size !== steps.length || files.some((file) => !known.has(file)))
    throw Error("Unknown or duplicate chart reference ID");
  const report = [];
  for (const [index, step] of steps.entries()) {
    const id = step.id;
    const rows = await page.evaluate((index) => {
      window.Charts.draw(index);
      return [18, 48].map((n) => {
        const rect = document
          .querySelector('[data-tooth-graphic="' + n + '"]')
          .getBoundingClientRect();
        return { y: rect.y, h: rect.height, w: rect.width };
      });
    }, index);
    // Each row includes two pixels of clearance above/below the SVG, never
    // the FDI number labels. Capture both arches in a single browser frame.
    const screenshot = await page.screenshot();
    const strips = await Promise.all(
      rows.map((row) => {
        if (Math.round(row.w) !== pitch - 2 || Math.round(row.h) !== pitch * 2 - 4)
          throw Error("Unexpected chart dimensions: " + JSON.stringify(row));
        return sharp(screenshot)
          .extract({ left: 0, top: Math.round(row.y) - 2, width, height: height / 2 })
          .removeAlpha()
          .raw()
          .toBuffer();
      }),
    );
    const image = Buffer.concat(strips);
    const entry = {
      ...step,
      actual: id + ".actual.png",
      reference: null,
      diff: null,
      measurements: null,
    };
    await save(image, entry.actual);
    if (files.includes(id + ".png")) {
      const ref = sharp(resolve(refs, id + ".png"), { limitInputPixels: 4_000_000 });
      const meta = await ref.metadata();
      if (meta.format !== "png" || meta.width !== width || meta.height !== height)
        throw Error(id + " requires a 672×168 PNG");
      const reference = await ref
        .flatten({ background: "white" })
        .toColourspace("srgb")
        .raw()
        .toBuffer();
      const { diff, measurements } = measure(image, reference, positions);
      entry.source = createHash("sha256").update(reference).digest("hex");
      entry.reference = id + ".reference.png";
      entry.diff = id + ".diff.png";
      entry.measurements = measurements;
      await save(reference, entry.reference);
      await save(diff, entry.diff);
      console.log(
        id,
        "changed pixels:",
        measurements.reduce((n, m) => n + m.changed, 0),
        "mean RGB error:",
        (measurements.reduce((n, m) => n + m.error, 0) / 32).toFixed(3),
      );
    }
    report.push(entry);
  }
  const template = await readFile("tools/charts/report.html", "utf8");
  const data = JSON.stringify(report, null, 2);
  await writeFile(resolve(out, "report.json"), data);
  await writeFile(
    resolve(out, "index.html"),
    template.replace("/*CHART_DATA*/", () => data.replaceAll("<", "\\u003c")),
  );
  console.log(
    files.length,
    "of",
    steps.length,
    "frames have a reference.",
    resolve(out, "index.html"),
  );
  if (mode === "--record") {
    if (!files.length) throw Error("Cannot record without reference images");
    const snapshot = report
      .filter((f) => f.measurements)
      .map(({ id, source, measurements }) => ({ id, source, measurements }));
    await writeFile(baseline, JSON.stringify(snapshot, null, 2));
    console.log("Saved local reference errors for", snapshot.length, "frames");
  }
  if (mode === "--check") {
    const problems = regressions(JSON.parse(await readFile(baseline, "utf8")), report);
    if (problems.length) {
      console.error(problems.join("\n"));
      process.exitCode = 1;
    } else console.log("No increase in recorded per-tooth error");
  }
  if (
    mode === "--strict" &&
    report.some((frame) => !frame.measurements || frame.measurements.some((m) => m.error !== 0))
  )
    process.exitCode = 1;
} finally {
  await browser.close();
}
