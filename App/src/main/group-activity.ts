/**
    * @author Group DH Team
    * @see https://group-dh.com
    * @since 12/12/2026
**/

import { app } from 'electron';
import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export interface Tracker { progress(done: number, total: number): void; end(): void; }

const folder = () => join(app.getPath('appData'), 'Group DH');
const file = () => join(folder(), 'file.json');
const jobs = new Set<{ done: number; total: number }>();
let shown = false;
let delay: NodeJS.Timeout | null = null;
let beat: NodeJS.Timeout | null = null;
let last = 0;

function write(busy: boolean) {
  let done = 0, total = 0;
  for (const job of jobs) { done += job.done; total += job.total; }
  const progress = busy && total > 1 ? Math.round(Math.min(1, done / total) * 100) / 100 : -1;
  last = Date.now();
  try {
    mkdirSync(folder(), { recursive: true });
    writeFileSync(file() + '.tmp', JSON.stringify({ updated: new Date().toISOString(), pid: process.pid, busy, progress }), 'utf8');
    renameSync(file() + '.tmp', file());
  } catch {}
}

function settle() {
  if (jobs.size) {
    if (shown || delay) return;
    delay = setTimeout(() => {
      delay = null;
      if (!jobs.size) return;
      shown = true;
      write(true);
      beat = setInterval(() => write(true), 2000);
    }, 500);
    return;
  }
  if (delay) { clearTimeout(delay); delay = null; }
  if (beat) { clearInterval(beat); beat = null; }
  if (shown) { shown = false; write(false); }
}

export function trackTransfer(): Tracker {
  const job = { done: 0, total: 0 };
  jobs.add(job);
  settle();
  let ended = false;
  return {
    progress(done, total) {
      job.done = Math.max(0, done);
      job.total = Math.max(0, total);
      if (shown && Date.now() - last > 250) write(true);
    },
    end() {
      if (ended) return;
      ended = true;
      jobs.delete(job);
      settle();
    }
  };
}

export function startGroupActivity() {
  write(false);
  app.on('will-quit', () => { jobs.clear(); settle(); write(false); });
}