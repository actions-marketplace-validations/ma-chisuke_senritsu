import { appendFileSync, readFileSync } from "node:fs";
import { parseSample } from "./proc.js";

const [file, intervalMs] = [process.argv[2], Number(process.argv[3])];

const read = (path) => {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return "";
  }
};

function sample() {
  const raw = {
    stat: read("/proc/stat"),
    meminfo: read("/proc/meminfo"),
    net: read("/proc/net/dev"),
    disk: read("/proc/diskstats"),
    psiCpu: read("/proc/pressure/cpu"),
    psiMemory: read("/proc/pressure/memory"),
    psiIo: read("/proc/pressure/io"),
  };
  appendFileSync(file, JSON.stringify(parseSample(raw, Date.now())) + "\n");
}

process.on("SIGTERM", () => {
  sample();
  const { user, system } = process.cpuUsage();
  const self = { cpuMs: (user + system) / 1000, rssBytes: process.memoryUsage.rss() };
  appendFileSync(file, JSON.stringify({ self }) + "\n");
  process.exit(0);
});

sample();
setInterval(sample, intervalMs);
