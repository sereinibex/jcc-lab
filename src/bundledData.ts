import jccNoticesRaw from './data/jcc-notices.json';
import s19DataRaw from './data/s19-data.json';
import s19MetaRaw from './data/s19-meta.json';
import './types/desktop';
import type {
  JccNoticesData,
  S19Data,
  S19MetaData
} from './types/s19';

export const s19Data = s19DataRaw as S19Data;
export const bundledMeta = s19MetaRaw as S19MetaData;
export const bundledNotices = jccNoticesRaw as JccNoticesData;
