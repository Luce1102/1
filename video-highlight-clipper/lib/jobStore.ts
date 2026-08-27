import type { Job } from "./types";

// このツールは単一プロセスでのローカル/セルフホスト利用を想定した簡易実装のため、
// ジョブ状態はインメモリで保持する(サーバー再起動で失われる、複数インスタンスには非対応)。
const jobs = new Map<string, Job>();

export function createJob(job: Job): void {
  jobs.set(job.id, job);
}

export function getJob(id: string): Job | undefined {
  return jobs.get(id);
}

export function updateJob(id: string, patch: Partial<Job>): void {
  const job = jobs.get(id);
  if (!job) return;
  Object.assign(job, patch, { updatedAt: Date.now() });
}
