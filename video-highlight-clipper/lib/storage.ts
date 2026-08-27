import fs from "node:fs";
import path from "node:path";

const STORAGE_ROOT = path.join(process.cwd(), "storage");

const SAFE_ID = /^[a-zA-Z0-9-]+$/;

export function isSafeId(id: string): boolean {
  return SAFE_ID.test(id);
}

export function uploadDir(jobId: string): string {
  return path.join(STORAGE_ROOT, "uploads", jobId);
}

export function clipsDir(jobId: string): string {
  return path.join(STORAGE_ROOT, "clips", jobId);
}

export function ensureDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true });
}
