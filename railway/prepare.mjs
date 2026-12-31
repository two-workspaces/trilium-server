// Runs before every start of Trilium. A fresh Trilium lets the first visitor set the password, and
// so does one whose password was reset. When there is no password yet, this starts Trilium on
// loopback only, creates the document and sets TRILIUM_PASSWORD through Trilium's own setup calls,
// and stops it again. Only then does start.sh open the public port.
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import { DatabaseSync } from "node:sqlite";

const env = process.env;
const MOUNT = "/home/node/trilium-data";
const DATA = env.TRILIUM_DATA_DIR || MOUNT;
const DB = env.TRILIUM_DOCUMENT_PATH || `${DATA}/document.db`;
const PRIVATE_PORT = 18080;
const log = (message) => console.log(`railway: ${message}`);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const escapeHtml = (text) =>
  String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const portOk = /^\d{2,5}$/.test(env.PORT || "8080") && Number(env.PORT || 8080) >= 1024 && Number(env.PORT || 8080) < 65536;

class SetupError extends Error {}

// Serves the reason with 200 on every path, so the deploy stays up and shows it.
function notice(message) {
  log(`not started. ${message}`);
  http.createServer((_req, res) => {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    res.end(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Trilium setup</title>
<body style="font:16px/1.5 system-ui,sans-serif;max-width:40em;margin:4em auto;padding:0 1em">
<h1>Trilium isn't running yet</h1><p>${escapeHtml(message)}</p>
<p>Your notes are untouched. Fix this in the service's settings on Railway and redeploy.</p></body>`);
  }).listen(portOk ? Number(env.PORT || 8080) : 8080, "::");
}

// "missing": no finished document. "open": a document without a password. "ready": nothing to do.
function state() {
  if (!fs.existsSync(DB) || fs.statSync(DB).size === 0) return "missing";
  let db;
  try {
    db = new DatabaseSync(DB, { timeout: 5000 });
    if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'options'").get()) return "missing";
    const option = (name) => db.prepare("SELECT value FROM options WHERE name = ?").get(name)?.value;
    if (option("initialized") !== "true") return "missing";
    return option("passwordVerificationHash") ? "ready" : "open";
  } catch (error) {
    throw new SetupError(`The notes database can't be read (${error.message}). Restore a volume backup of this service, or copy a file from the volume's backup folder over document.db.`);
  } finally {
    db?.close();
  }
}

function checkSettings() {
  if (!portOk) throw new SetupError("PORT must be 8080, the port the public domain points to.");
  if (env.RAILWAY_ENVIRONMENT_ID && env.RAILWAY_VOLUME_MOUNT_PATH !== MOUNT)
    throw new SetupError(`Attach a volume to this service at ${MOUNT}. Trilium keeps all notes there, and without it they would be lost at the next redeploy.`);
}

let child;
let output = "";
async function startPrivately() {
  child = spawn("node", ["./main.mjs"], {
    cwd: "/usr/src/app", stdio: ["ignore", "pipe", "pipe"],
    env: { ...env, TRILIUM_PASSWORD: "", HOME: "/home/node", TRILIUM_HOST: "127.0.0.1", TRILIUM_NETWORK_HOST: "127.0.0.1", TRILIUM_PORT: String(PRIVATE_PORT) },
  });
  // Kept back, and printed only when the first start fails.
  for (const stream of [child.stdout, child.stderr]) stream.on("data", (chunk) => { output = (output + chunk).slice(-4000); });
  for (let i = 0; i < 240; i++) {
    if (child.exitCode !== null) throw new Error(`Trilium stopped during its first start (${child.exitCode})`);
    try { if ((await fetch(`http://127.0.0.1:${PRIVATE_PORT}/api/health-check`)).ok) return; } catch { /* not up yet */ }
    await sleep(500);
  }
  throw new Error("Trilium didn't answer during its first start");
}

async function stop() {
  if (!child || child.exitCode !== null) return;
  const gone = new Promise((resolve) => child.once("exit", resolve));
  child.kill("SIGTERM");
  const force = setTimeout(() => child.kill("SIGKILL"), 15000);
  await gone;
  clearTimeout(force);
}

async function call(path, body) {
  const response = await fetch(`http://127.0.0.1:${PRIVATE_PORT}${path}`, {
    method: "POST", redirect: "manual", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  if (response.status >= 400) throw new Error(`${path} answered ${response.status}: ${(await response.text()).slice(0, 300)}`);
}

async function secure(before) {
  const password = (env.TRILIUM_PASSWORD ?? "").trim();
  if (password.length < 8)
    throw new SetupError("TRILIUM_PASSWORD must have at least 8 characters. It is the password you sign in with, and the template generates one.");
  await startPrivately();
  try {
    if (before === "missing") {
      log("first start: creating the document");
      const skip = /^(false|0|no|off)$/i.test(env.TRILIUM_DEMO_NOTES ?? "") ? "?skipDemoDb" : "";
      await call(`/api/setup/new-document${skip}`, { locale: env.TRILIUM_LANGUAGE || "en" });
      for (let i = 0; state() === "missing"; i++) {
        if (i > 240) throw new Error("creating the document took too long");
        await sleep(500);
      }
    }
    await call("/set-password", { password1: password, password2: password });
  } finally {
    await stop();
  }
  if (state() !== "ready") throw new Error("the password wasn't stored");
  log("the password from TRILIUM_PASSWORD is set");
}

for (const signal of ["SIGTERM", "SIGINT"]) process.on(signal, async () => { await stop(); process.exit(143); });

try {
  checkSettings();
  const before = state();
  if (before !== "ready") await secure(before);
} catch (error) {
  if (!(error instanceof SetupError)) {
    if (output) console.log(output);
    log(`preparing failed: ${error.message}`);
    process.exit(1);
  }
  notice(error.message);
}
