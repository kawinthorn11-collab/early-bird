import {validNest} from './nestProgress';
import {validCinema} from './cinemaProgress';
import {validShelf} from './shelfProgress';
import {validLife} from './lifeProgress';
import {validJourney} from './journey';
import { currentProgress, ROUND_PREFIX, STUDY_ROUND } from './freshStart';
import { packSync, unpackSync } from './syncFormat';
import { fingerprint, mergeProgress, mergeSettings, pickSynced, type SyncedSettings } from './syncMerge';
import type { Progress, Settings } from './types';

type Stored = { p: Progress; s?: SyncedSettings; sAt: number };
export type Local = { p: Progress; s: Settings; sAt: number };
const object = (x: unknown): x is Record<string,unknown> => !!x && typeof x==='object' && !Array.isArray(x);

// The study round is outside the optional gzip envelope. Recognize older
// envelopes before JSON parsing, but never let an old tab rewrite a newer one.
async function readRecord(raw:unknown):Promise<Stored> {
  const invalid=new Error('sync-invalid');
  if(typeof raw!=='string' || !raw) throw invalid;
  const tag=/^early-bird-study-([1-9]\d*):/.exec(raw);
  const version=tag ? Number(tag[1]) : undefined;
  if(version!==undefined && version>STUDY_ROUND) throw new Error('newer-study-round');
  let remote:unknown;
  try { remote=await unpackSync<unknown>(tag ? raw.slice(tag[0].length) : raw); }
  catch { throw invalid; }
  if(!object(remote) || !object(remote.p)) throw invalid;
  const {p,s,sAt}=remote;
  if(typeof p.round==='number' && p.round>STUDY_ROUND) throw new Error('newer-study-round');
  if(p.life!==undefined&&!validLife(p.life))throw invalid;
  if(p.shelf!==undefined&&!validShelf(p.shelf))throw invalid;
  if(p.cinema!==undefined&&!validCinema(p.cinema))throw invalid;
  if(p.nest!==undefined&&!validNest(p.nest))throw invalid;
  if(p.journey!==undefined&&!validJourney(p.journey))throw invalid;
  if((version!==undefined && version!==p.round) ||
    (p.round!==undefined && (!Number.isSafeInteger(p.round) || Number(p.round)<1)) ||
    !Number.isFinite(p.xp) || !object(p.days) || !Array.isArray(p.attempts) ||
    (s!==undefined && !object(s)) || (sAt!==undefined && !Number.isFinite(sAt))) throw invalid;
  return {p:p as Progress, s:s ? pickSynced(s as Settings) : undefined, sAt:Number(sAt??0)};
}

// null is reserved for a document that does not exist. Corrupt or unknown
// data in an existing document must stop the transaction before tx.set().
export async function reconcileRecord(mine: Local, raw: unknown): Promise<Local & {write?:string}> {
  const remote=raw===null ? null : await readRecord(raw);
  const p=remote ? mergeProgress(mine.p,remote.p) : currentProgress(mine.p);
  const s=mergeSettings(mine.s,mine.sAt,remote?.s,remote?.sAt??0);
  const sAt=Math.max(mine.sAt,remote?.sAt??0);
  const stored:Stored={p,s:pickSynced(s),sAt};
  if(typeof raw==='string' && raw.startsWith(ROUND_PREFIX) && fingerprint(stored)===fingerprint(remote)) {
    return { p,s,sAt };
  }
  const write=ROUND_PREFIX+await packSync(stored);
  if(new Blob([write]).size>=1_000_000) throw new Error('sync-size');
  return { p,s,sAt,write };
}
