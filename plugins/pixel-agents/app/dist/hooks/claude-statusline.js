#!/usr/bin/env node
"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// server/src/providers/hook/claude/hooks/claude-statusline.ts
var import_child_process = require("child_process");

// core/src/constants.ts
var USAGE_API_PREFIX = "/api/usage";
var SERVER_JSON_DIR = ".pixel-agents";
var SERVER_JSON_NAME = "server.json";

// server/src/constants.ts
var PAUSED_SPAWN_END_MS = 10 * 6e4;
var CONTEXT_SEED_TAIL_BYTES = 256 * 1024;
var SERVERS_DIR = "servers";
var MIN_PORT = 1;
var MAX_PORT = 65535;
var SERVER_REGISTRY_PROTOCOL_VERSION = 1;

// server/src/serverConfig.ts
function isStandaloneAccess(value) {
  return isRecord(value) && typeof value.terminal === "boolean" && typeof value.host === "string" && Array.isArray(value.allowedHosts) && value.allowedHosts.every((h) => typeof h === "string");
}
function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function isServerTarget(value) {
  if (!isRecord(value)) return false;
  return Number.isSafeInteger(value.port) && value.port >= MIN_PORT && value.port <= MAX_PORT && Number.isSafeInteger(value.pid) && value.pid > 0 && typeof value.token === "string" && value.token.length > 0 && (value.debugLog === void 0 || typeof value.debugLog === "string");
}
function isServerConfig(value) {
  if (!isServerTarget(value) || !isRecord(value)) return false;
  return Number.isSafeInteger(value.startedAt) && value.startedAt >= 0 && typeof value.servesSpa === "boolean" && value.protocol === SERVER_REGISTRY_PROTOCOL_VERSION && (value.standalone === void 0 || isStandaloneAccess(value.standalone));
}

// server/src/providers/hook/claude/constants.ts
var STATUSLINE_WRAP_FLAG = "--wrap";
var CONVERSATION_TITLE_SCAN_BYTES = 256 * 1024;

// server/src/providers/hook/claude/hooks/serverRegistry.ts
var fs = __toESM(require("fs"));
var http = __toESM(require("http"));
var os = __toESM(require("os"));
var path = __toESM(require("path"));
var SERVER_JSON = path.join(os.homedir(), SERVER_JSON_DIR, SERVER_JSON_NAME);
var SERVERS_REGISTRY_DIR = path.join(os.homedir(), SERVER_JSON_DIR, SERVERS_DIR);
function isProcessAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}
function readRegistry(debug) {
  let files;
  try {
    files = fs.readdirSync(SERVERS_REGISTRY_DIR).filter((f) => f.endsWith(".json"));
  } catch {
    return [];
  }
  const live = [];
  for (const file of files) {
    const filePath = path.join(SERVERS_REGISTRY_DIR, file);
    try {
      const entry = JSON.parse(fs.readFileSync(filePath, "utf-8"));
      if (!isServerConfig(entry)) {
        debug(`registry-skip reason=malformed file=${file} err=invalid-server-config`);
        continue;
      }
      if (isProcessAlive(entry.pid)) {
        live.push(entry);
      } else {
        debug(`registry-skip reason=dead-pid file=${file} pid=${entry.pid}`);
      }
    } catch (e) {
      debug(
        `registry-skip reason=malformed file=${file} err=${e instanceof Error ? e.message : String(e)}`
      );
    }
  }
  return live;
}
function liveServers(debug, label) {
  const servers = readRegistry(debug);
  if (servers.length > 0) return servers;
  try {
    const legacy = JSON.parse(fs.readFileSync(SERVER_JSON, "utf-8"));
    if (!isServerTarget(legacy)) {
      throw new Error("invalid legacy server config");
    }
    return [legacy];
  } catch (e) {
    debug(
      `exit reason=no-server-json ${label} path=${SERVER_JSON} err=${e instanceof Error ? e.message : String(e)}`
    );
    return null;
  }
}
function postToServer(server, post) {
  const { path: urlPath, body, label, debug, timeoutMs } = post;
  debug(`POST ${label} port=${server.port}`);
  return new Promise((resolve) => {
    try {
      const req = http.request(
        {
          hostname: "127.0.0.1",
          port: server.port,
          path: urlPath,
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Content-Length": Buffer.byteLength(body),
            Authorization: `Bearer ${server.token}`
          },
          timeout: timeoutMs
        },
        (res) => {
          debug(`POST-done ${label} status=${res.statusCode} port=${server.port}`);
          res.resume();
          resolve();
        }
      );
      req.on("error", (err) => {
        debug(`POST-error ${label} port=${server.port} err=${err.message}`);
        resolve();
      });
      req.on("timeout", () => {
        debug(`POST-timeout ${label} port=${server.port}`);
        req.destroy();
        resolve();
      });
      req.end(body);
    } catch (err) {
      debug(
        `POST-error ${label} port=${server.port} err=${err instanceof Error ? err.message : String(err)}`
      );
      resolve();
    }
  });
}

// server/src/providers/hook/claude/hooks/claude-statusline.ts
var USAGE_POST_TIMEOUT_MS = 1e3;
var noDebug = () => {
};
function wrappedCommand(argv) {
  const at = argv.indexOf(STATUSLINE_WRAP_FLAG);
  if (at < 0 || at + 1 >= argv.length) return void 0;
  const decoded = Buffer.from(argv[at + 1], "base64url").toString("utf-8");
  return decoded.trim() === "" ? void 0 : decoded;
}
function reportOf(input) {
  let data;
  try {
    data = JSON.parse(input);
  } catch {
    return null;
  }
  if (!isRecord(data)) return null;
  const body = {};
  if (isRecord(data.rate_limits)) body.rate_limits = data.rate_limits;
  const window = data.context_window;
  if (typeof data.session_id === "string" && isRecord(window) && typeof window.used_percentage === "number") {
    body.session_id = data.session_id;
    body.context_window = {
      used_percentage: window.used_percentage,
      context_window_size: window.context_window_size
    };
  }
  return Object.keys(body).length > 0 ? body : null;
}
function runWrapped(command, input) {
  return new Promise((resolve) => {
    const child = (0, import_child_process.spawn)(command, { shell: true, stdio: ["pipe", "inherit", "inherit"] });
    const forward = (signal) => () => {
      child.kill(signal);
      process.exit(1);
    };
    process.once("SIGTERM", forward("SIGTERM"));
    process.once("SIGINT", forward("SIGINT"));
    child.on("error", () => resolve(1));
    child.on("close", (code) => resolve(code ?? 1));
    child.stdin.on("error", () => {
    });
    child.stdin.end(input);
  });
}
async function report(payload) {
  const servers = liveServers(noDebug, "usage");
  if (!servers) return;
  const body = JSON.stringify(payload);
  await Promise.all(
    servers.map(
      (server) => postToServer(server, {
        path: `${USAGE_API_PREFIX}/claude`,
        body,
        label: "usage",
        debug: noDebug,
        timeoutMs: USAGE_POST_TIMEOUT_MS
      })
    )
  );
}
async function main() {
  let input = "";
  for await (const chunk of process.stdin) input += chunk;
  const payload = reportOf(input);
  const reporting = payload ? report(payload).catch(() => {
  }) : Promise.resolve();
  const command = wrappedCommand(process.argv.slice(2));
  const exitCode = command === void 0 ? 0 : await runWrapped(command, input);
  await reporting;
  return exitCode;
}
main().then((code) => process.exit(code)).catch(() => process.exit(0));
