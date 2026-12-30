import { count } from '../../engine/operations';
import { Capacitor } from '@capacitor/core';
import { Media } from '@capacitor-community/media';
import { copyTextToClipboard } from '../../engine/clipboard';
import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  MetaComp,
  S19Augment,
  S19Equip,
  S19Trait,
  S19Unit
} from '../../types/s19';
import { matchesUnitSearch } from '../ui/Common';
import { CompFilter, CompsTabProps } from './CompsTypes';

export function useComps({
  data,
  metaData,
  curatedComps = [],
  curatedLoading = false,
  focusedCompId = null,
  onConsumeFocusedComp,
  isAdminAuthed = false,
  onOpenAdmin,
  onQuickTierChange,
  onToggleRecommendComp,
  onToggleHideComp,
  refreshing,
  isDesktop = false,
  latestNotice,
  hasUnreadNotice = false,
  onOpenNotices,
  onOpenDeepGuide,
  onPinComp,
  onRefreshMeta,
  onSendCompToPivot,
  onSendCompToSandbox,
  onInspectUnit,
  onInspectTrait,
  onInspectEquip,
  onToast,
}: CompsTabProps) {
  const [filter, setFilter] = useState<CompFilter>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [expandedUnlockKey, setExpandedUnlockKey] = useState<string | null>(null);
  const [expandedRewardKey, setExpandedRewardKey] = useState<string | null>(null);
  const [expandedAugmentKey, setExpandedAugmentKey] = useState<string | null>(null);
  const [expandedMobileCompId, setExpandedMobileCompId] = useState<string | null>(null);
  const [mobileTransitionOpenId, setMobileTransitionOpenId] = useState<string | null>(null);
  const [boardStageMap, setBoardStageMap] = useState<Record<string, 'final' | 'early'>>({});
  const [guideStageMap, setGuideStageMap] = useState<Record<string, string>>({});
  const [lightboxImage, setLightboxImage] = useState<{ url: string; title: string } | null>(null);
  const [shareComp, setShareComp] = useState<MetaComp | null>(null);
  const [savingImageUrl, setSavingImageUrl] = useState<string | null>(null);
  const [savingTierCompId, setSavingTierCompId] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  // Hide share-card button on older iOS IPA shells that lack Info.plist photo-library permission (Media plugin)
  const canShareCard = !(
    Capacitor.isNativePlatform() &&
    Capacitor.getPlatform() === 'ios' &&
    !Capacitor.isPluginAvailable('Media')
  );

  const unitsByName = useMemo(() => {
    const m: Record<string, S19Unit> = {};
    for (const u of data.units) m[u.name] = u;
    return m;
  }, [data.units]);
  const traitsByName = useMemo(() => {
    const m: Record<string, S19Trait> = {};
    for (const t of data.traits) m[t.name] = t;
    return m;
  }, [data.traits]);
  const equipsById = useMemo(() => {
    const m = new Map<number, S19Equip>();
    for (const eq of data.equips || []) m.set(eq.id, eq);
    return m;
  }, [data.equips]);
  const augmentsById = useMemo(() => {
    const m = new Map<string, S19Augment>();
    for (const a of data.augments || []) m.set(a.id, a);
    return m;
  }, [data.augments]);

  const allComps = useMemo(() => {
    const pinnedOfficial = metaData.comps.filter((c) => c.curated && c.pinned !== false);
    const normalOfficial = metaData.comps.filter((c) => !(c.curated && c.pinned !== false));
    const pinnedCurated = [
      ...curatedComps.filter((c) => c.pinned !== false),
      ...pinnedOfficial,
    ].sort(
      (a, b) =>
        a.tierRank - b.tierRank ||
        (a.order ?? 100000) - (b.order ?? 100000) ||
        (a.avgRank ?? 9.9) - (b.avgRank ?? 9.9)
    );
    const normalCurated = curatedComps.filter((c) => c.pinned === false);
    const blended = [...normalCurated, ...normalOfficial].sort(
      (a, b) =>
        a.tierRank - b.tierRank ||
        (a.avgRank ?? 9.9) - (b.avgRank ?? 9.9) ||
        (b.top4Rate ?? 0) - (a.top4Rate ?? 0)
    );
    return [...pinnedCurated, ...blended];
  }, [curatedComps, metaData.comps]);

  const curatedTotalCount = useMemo(
    () => allComps.filter((c) => Boolean(c.curated)).length,
    [allComps]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allComps.filter((c) => {
      if (filter === 'curated' && !c.curated) return false;
      if ((filter === 'S+' || filter === 'S' || filter === 'A') && c.tier.toUpperCase() !== filter) return false;
      if (filter === 'smeech' && !c.hasSmeech) return false;
      if (filter === 'fast8' && !(c.playstyle || '').includes('8') && !(c.playstyle || '').includes('9')) return false;
      if (filter === 'reroll' && !(c.playstyle || '').includes('三') && !(c.playstyle || '').includes('慢D')) return false;
      if (!q) return true;
      if (c.name.toLowerCase().includes(q)) return true;
      if ((c.notes || '').toLowerCase().includes(q)) return true;
      if ((c.author || '').toLowerCase().includes(q)) return true;
      return c.units.some((cu) => {
        const u = unitsByName[cu.name];
        return u ? matchesUnitSearch(u, q) : cu.name.toLowerCase().includes(q);
      });
    });
  }, [allComps, filter, search, unitsByName]);

  const activeComp: MetaComp | null = useMemo(() => {
    if (!filtered.length) return null;
    if (selectedId) {
      const hit = filtered.find((c) => c.id === selectedId);
      if (hit) return hit;
    }
    return filtered[0];
  }, [filtered, selectedId]);

  useEffect(() => {
    if (!focusedCompId) return;
    setFilter('all');
    setSearch('');
    setSelectedId(focusedCompId);
    setExpandedMobileCompId(focusedCompId);
    onConsumeFocusedComp?.();
    const targetId = `mobile-comp-${focusedCompId}`;
    window.requestAnimationFrame(() => {
      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }, [focusedCompId, onConsumeFocusedComp]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }
      if (typing) return;
      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'ArrowDown' && filtered.length > 0) {
        e.preventDefault();
        const curIdx = activeComp ? filtered.findIndex((c) => c.id === activeComp.id) : -1;
        const nextIdx = (curIdx + 1) % filtered.length;
        setSelectedId(filtered[nextIdx].id);
      } else if (e.key === 'ArrowUp' && filtered.length > 0) {
        e.preventDefault();
        const curIdx = activeComp ? filtered.findIndex((c) => c.id === activeComp.id) : 0;
        const nextIdx = (curIdx - 1 + filtered.length) % filtered.length;
        setSelectedId(filtered[nextIdx].id);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [filtered, activeComp]);

  useEffect(()=>{
    const comp=window.innerWidth>=1024?activeComp:filtered.find(c=>c.id===expandedMobileCompId);
    if(comp) count('详情',comp.name);
  }, [activeComp?.id,expandedMobileCompId]);
  const handleCopyCode = async (comp: MetaComp) => {
    const code = (comp.jccCode || '').trim();
    if (!code) {
      onToast('该阵容暂无官方阵容码');
      return;
    }
    const ok = await copyTextToClipboard(code);
    if (ok) {
      count('复制', comp.name);
      onToast(`已复制「${comp.name}」金铲铲阵容码`);
      return;
    }
    try {
      window.prompt('当前设备限制了自动写入剪贴板，请长按全选复制阵容码：', code);
    } catch {
      // ignore
    }
    onToast(`阵容码：${code}`);
  };

  const handleSaveInfographic = async (url: string, title: string) => {
    if (!url || savingImageUrl) return;
    setSavingImageUrl(url);
    try {
      const res = await fetch(url, { mode: 'cors' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const safeName = `${title.replace(/[\\/:*?"<>|]/g, '_')}-一图流.jpg`;
      if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('Media')) {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('读取图片失败'));
          reader.readAsDataURL(blob);
        });
        await Media.savePhoto({ path: dataUrl, fileName: safeName });
        count('分享', `${title}(一图流)`);
        onToast('已保存高清一图流到相册');
        return;
      }
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = safeName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(objUrl), 4000);
      count('分享', `${title}(一图流)`);
      onToast('已开始下载高清一图流');
    } catch {
      window.open(url, '_blank', 'noopener,noreferrer');
      onToast('已在新窗口打开原图，可长按或右键保存');
    } finally {
      setSavingImageUrl(null);
    }
  };

  return {
    activeComp, allComps, augmentsById, boardStageMap, canShareCard, curatedComps, curatedLoading,
    curatedTotalCount, data, equipsById, expandedAugmentKey, expandedMobileCompId, expandedRewardKey,
    expandedUnlockKey, filter, filtered, guideStageMap, handleCopyCode, handleSaveInfographic,
    hasUnreadNotice, isAdminAuthed, isDesktop, latestNotice, lightboxImage, metaData,
    mobileTransitionOpenId, onInspectEquip, onInspectTrait, onInspectUnit, onOpenAdmin,
    onOpenDeepGuide, onOpenNotices, onPinComp, onQuickTierChange, onRefreshMeta, onSendCompToPivot,
    onSendCompToSandbox, onToast, onToggleHideComp, onToggleRecommendComp, refreshing,
    savingImageUrl, savingTierCompId, search, searchInputRef, setBoardStageMap,
    setExpandedAugmentKey, setExpandedMobileCompId, setExpandedRewardKey, setExpandedUnlockKey,
    setFilter, setGuideStageMap, setLightboxImage, setMobileTransitionOpenId, setSavingTierCompId,
    setSearch, setSelectedId, setShareComp, shareComp, traitsByName, unitsByName,
  };
}

export type CompsModel = ReturnType<typeof useComps>;
