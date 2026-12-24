import { apiRequestJson, getApiBase } from './curatedSync';
import type { CuratedCompRecord, CuratedCompsStore } from '../types/s19';
import type { SandboxEntry } from './workshopStorage';
import type { Weights } from './advisor';
import type { AppTab } from '../store/useAppStore';

export type Mode =
  | 'home'
  | 'list'
  | 'form'
  | 'tiers'
  | 'dataj'
  | 'stats'
  | 'review'
  | 'submissions'
  | 'notice'
  | 'feedback'
  | 'config'
  | 'release'
  | 'backup';
interface Doc {
  id: string;
  revision: string;
  updatedAt: string;
}
export interface Config extends Doc {
  weights: Weights;
  hidden: AppTab[];
  home: AppTab;
  limit: number;
  message: string;
  download: string;
  refresh: number;
  reviewNew: boolean;
}
export interface Notice extends Doc {
  title: string;
  text: string;
  enabled: boolean;
  start: string;
  end: string;
  platform: string;
  popup: boolean;
  once: boolean;
}
export interface Review extends Doc {
  state: string;
  signature: string;
  report: string;
}
export interface Feedback extends Doc {
  category: string;
  platform: string;
  version: string;
  text: string;
  reply: string;
  status: string;
  created: string;
  replyUpdatedAt?: string;
  userReadAt?: string;
  image: boolean;
  imageCount?: number;
  merged: string;
}
export interface CompSubmission extends Doc {
  name: string;
  author: string;
  playstyle: string;
  notes: string;
  jccCode: string;
  workshopCode: string;
  level: number;
  platform: string;
  units: SandboxEntry[];
  status: string;
  reply: string;
  created: string;
}
export interface Release extends Doc {
  version: string;
  sha256: string;
  size: number;
  builtAt: string;
  platforms: string[];
  percent: number;
  notes: string;
  policy: string;
  start: string;
  minVersion: string;
  testDevice: string;
}
export interface Activity {
  seq: number;
  kind: string;
  id: string;
  action: string;
  at: string;
}
export interface Dashboard {
  warning?: string;
  store: CuratedCompsStore;
  groups: {
    notice?: Notice[];
    config?: Config[];
    feedback?: Feedback[];
    submission?: CompSubmission[];
    review?: Review[];
    release?: Release[];
    package?: Release[];
  };
  backups: { id: string; created: string }[];
  metrics: { category: string; item: string; total: number }[];
  sessions: { id: string; expires: number; agent: string; created: number }[];
  activity: Activity[];
}
export interface PublicData {
  config: Partial<Config>;
  notices: Notice[];
  review: Review[];
}
export interface History {
  seq: number;
  at: string;
  previous: CuratedCompRecord;
}
export type Command = {
  action: string;
  id?: string;
  revision?: string;
  value?: unknown;
  seq?: number;
  changes?: unknown[];
};
export async function call<T>(token: string, body?: unknown) {
  const res = await apiRequestJson<T>(getApiBase() + (token ? '/operations' : '/community'), {
    token,
    method: body ? 'POST' : 'GET',
    body,
  });
  if (!res.ok || !res.data) throw new Error(res.error || '请求失败');
  return res.data;
}
export function dateText(value?: string | number) {
  return value ? new Date(value).toLocaleString('zh-CN', { hour12: false }) : '立即';
}
export function localDate(value?: string) {
  if (!value) return '';
  const d = new Date(value);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
export const iso = (v: string) => (v ? new Date(v).toISOString() : '');
const events: Record<string, number> = {};
let timer: number | undefined;
export function count(category: string, item: string) {
  if (typeof window === 'undefined' || typeof window.setTimeout !== 'function' || !item) return;
  const key = category + '|' + item;
  events[key] = (events[key] || 0) + 1;
  if (timer) return;
  timer = window.setTimeout(() => {
    timer = undefined;
    const copy = { ...events };
    for (const k in events) delete events[k];
    void call('', { action: 'count', events: copy }).catch(() => {});
  }, 5000);
}
