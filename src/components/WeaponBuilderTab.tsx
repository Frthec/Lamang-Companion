import { memo, useCallback, useEffect, useMemo, useState } from "react";
import {
  Crosshair,
  Save,
  Copy,
  Share2,
  Download,
  Trash2,
  RotateCcw,
  Wrench,
  Search,
  AlertTriangle,
  CheckCircle2,
  Lock,
  Ban,
  BookOpen,
  PlusCircle,
  X,
  FolderOpen,
  Layers,
  Shield,
  Sliders,
  Sparkles,
  FileText,
  ChevronRight,
  Package,
} from "lucide-react";
import type { CharacterProfile, WikiEntryMeta } from "../types";
import {
  FIREARMS,
  FIREARM_BY_CID,
  PART_BY_CID,
  PART_CATEGORY_LABELS,
  WEAPON_CATEGORY_LABELS,
  WEAPON_CATEGORY_ORDER,
  WEAPON_DATASET,
  buildStarterConfiguration,
  cloneChildren,
  computeBuildStats,
  decodeBuildCode,
  encodeBuildCode,
  formatArmorClass,
  formatBuildTextSummary,
  formatSignedPercent,
  formatStoppingPower,
  formatUsdPrice,
  formatWeightKg,
  getCaliberLabel,
  getCompatibleAmmo,
  getFireModeLabel,
  getItemName,
  getSlotLabel,
  getSlotSortOrder,
  isPartDisabledBySockets,
  isSlotDisabled,
  setPartAtPath,
  type BuildNode,
  type ComputedBuildStats,
  type WeaponBuild,
  type WeaponCategory,
  type WeaponFirearm,
  type WeaponPart,
  type WeaponSlotDef,
} from "../data/weaponBuilderEngine";
import { normalizeSearch } from "../utils/search";

interface WeaponBuilderTabProps {
  wikiPath: string;
  activeChar: CharacterProfile;
  wikiByName: Map<string, WikiEntryMeta>;
  savedBuilds: WeaponBuild[];
  onSaveBuilds: (next: WeaponBuild[]) => Promise<void> | void;
  selectedFirearmCid?: number | null;
  selectedBuildId?: string | null;
  onOpenWikiEntry: (entry: WikiEntryMeta) => void;
  onPushPartsToTodo: (
    label: string,
    items: { item: string; enName?: string; qty: number }[],
  ) => void;
  notify: (msg: string) => void;
}

type SidebarMode = "weapons" | "builds";
type PartSortMode =
  | "default"
  | "recoil"
  | "ergo"
  | "moa"
  | "price_asc"
  | "weight_asc";

interface ActiveSlotContext {
  path: string[];
  slotDef: WeaponSlotDef;
  parentName: string;
  currentPartCid: number | null;
}

function buildWikiImageUrl(wikiPath: string, imageFile?: string): string | null {
  if (!wikiPath || !imageFile) return null;
  const sep = wikiPath.includes("\\") ? "\\" : "/";
  const base = wikiPath.replace(/[\\/]+$/, "");
  const normalizedFile = imageFile.replace(/[\\/]+/g, sep);
  const absPath = `${base}${sep}images${sep}${normalizedFile}`;
  return `wiki-asset://local/?p=${encodeURIComponent(absPath)}`;
}

function copyToClipboardSafe(text: string): Promise<void> {
  if (window.gzw?.copyText) {
    return window.gzw.copyText(text);
  }
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text);
  }
  return Promise.resolve();
}

function formatPartVendorTag(part: WeaponPart): {
  label: string;
  isLootOnly: boolean;
  minRank: number;
} {
  if (!part.v || part.v.length === 0) {
    return { label: "Butin uniquement", isLootOnly: true, minRank: 99 };
  }
  const best = [...part.v].sort((a, b) => a.r - b.r || a.p - b.p)[0];
  return {
    label: `${best.v} R.${best.r}`,
    isLootOnly: false,
    minRank: best.r,
  };
}

function formatFirearmVendorTag(fw: WeaponFirearm): {
  label: string;
  isLootOnly: boolean;
} {
  if (!fw.v || fw.v.length === 0) {
    return { label: "Butin uniquement", isLootOnly: true };
  }
  const best = [...fw.v].sort((a, b) => a.r - b.r || a.p - b.p)[0];
  return { label: `${best.v} R.${best.r}`, isLootOnly: false };
}

/** Collect every stat chip for an attachment so the user sees its complete stats everywhere */
function getPartStatChips(part: WeaponPart): {
  label: string;
  tone: "green" | "red" | "amber" | "blue" | "neutral";
}[] {
  const chips: {
    label: string;
    tone: "green" | "red" | "amber" | "blue" | "neutral";
  }[] = [];
  const s = part.s;

  if (s.moa && s.moa > 0) {
    chips.push({ label: `${s.moa.toFixed(2)} MOA`, tone: "blue" });
  }
  if (s.moaMod) {
    chips.push({
      label: `MOA ${formatSignedPercent(s.moaMod)}`,
      tone: s.moaMod < 0 ? "green" : "red",
    });
  }
  if (s.recoil) {
    chips.push({
      label: `Recul ${formatSignedPercent(s.recoil)}`,
      tone: s.recoil > 0 ? "green" : "red",
    });
  }
  if (s.ergo) {
    chips.push({
      label: `Ergo ${formatSignedPercent(s.ergo)}`,
      tone: s.ergo > 0 ? "green" : "red",
    });
  }
  if (s.muzEff) {
    chips.push({
      label: `Bouche ${formatSignedPercent(s.muzEff)}`,
      tone: s.muzEff > 0 ? "green" : "red",
    });
  }
  if (s.loud) {
    chips.push({
      label: `Son ${formatSignedPercent(s.loud)}`,
      tone: s.loud < 0 ? "green" : "red",
    });
  }
  if (s.reload) {
    chips.push({
      label: `Recharg. ${formatSignedPercent(s.reload)}`,
      tone: s.reload < 0 ? "green" : "red",
    });
  }
  if (s.velMod) {
    chips.push({
      label: `Vélocité ${formatSignedPercent(s.velMod)}`,
      tone: s.velMod > 0 ? "green" : "red",
    });
  }
  if (s.rpmMod) {
    chips.push({
      label: `Cadence ${formatSignedPercent(s.rpmMod)}`,
      tone: s.rpmMod > 0 ? "green" : "red",
    });
  }
  if (s.armStam) {
    chips.push({
      label: `End. bras ${formatSignedPercent(s.armStam)}`,
      tone: s.armStam < 0 ? "green" : "amber",
    });
  }
  if (s.cap) {
    chips.push({ label: `${s.cap} coups`, tone: "blue" });
  }
  if (s.zLvl) {
    chips.push({ label: `Loupe ${s.zLvl}x`, tone: "blue" });
  } else if (s.zMin && s.zMax) {
    chips.push({
      label: s.zMin === s.zMax ? `Zoom ${s.zMin}x` : `Zoom ${s.zMin}–${s.zMax}x`,
      tone: "blue",
    });
  }
  if (s.lens) {
    chips.push({ label: `Ø ${s.lens}mm`, tone: "neutral" });
  }
  if (s.nvg) {
    chips.push({ label: "NVG", tone: "green" });
  }
  if (s.ret && s.ret > 1) {
    chips.push({ label: `${s.ret} réticules`, tone: "neutral" });
  }
  return chips;
}

function getDefaultFirearmCid(): number {
  const m4 = FIREARMS.find((f) => f.name === "M4A1");
  return m4 ? m4.cid : FIREARMS[0].cid;
}

export const WeaponBuilderTab = memo(function WeaponBuilderTab({
  wikiPath,
  activeChar,
  wikiByName,
  savedBuilds,
  onSaveBuilds,
  selectedFirearmCid,
  selectedBuildId,
  onOpenWikiEntry,
  onPushPartsToTodo,
  notify,
}: WeaponBuilderTabProps) {
  const [sidebarMode, setSidebarMode] = useState<SidebarMode>("weapons");
  const [weaponQuery, setWeaponQuery] = useState("");
  const [weaponCat, setWeaponCat] = useState<WeaponCategory | "ALL">("ALL");
  const [buildQuery, setBuildQuery] = useState("");

  // Active workbench build state
  const [activeBuildId, setActiveBuildId] = useState<string | null>(null);
  const [buildName, setBuildName] = useState<string>("M4A1 — Build personnalisé");
  const [firearmCid, setFirearmCid] = useState<number>(getDefaultFirearmCid);
  const [rootChildren, setRootChildren] = useState<Record<string, BuildNode>>(
    () => buildStarterConfiguration(getDefaultFirearmCid()).rootChildren,
  );
  const [ammoCid, setAmmoCid] = useState<number | null>(
    () => buildStarterConfiguration(getDefaultFirearmCid()).ammoCid,
  );
  const [buildNotes, setBuildNotes] = useState<string>("");
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);

  // Slot picker & hover preview state
  const [selectedSlotPathKey, setSelectedSlotPathKey] = useState<string | null>(
    null,
  );
  const [partQuery, setPartQuery] = useState("");
  const [partSort, setPartSort] = useState<PartSortMode>("default");
  const [onlyBuyable, setOnlyBuyable] = useState(false);
  const [hoveredPartCid, setHoveredPartCid] = useState<number | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  // Share / Import modal state
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [importInput, setImportInput] = useState("");

  // Sync external navigation from Spotlight
  useEffect(() => {
    if (selectedBuildId) {
      const found = savedBuilds.find((b) => b.id === selectedBuildId);
      if (found) {
        setActiveBuildId(found.id);
        setBuildName(found.name);
        setFirearmCid(found.firearmCid);
        setRootChildren(cloneChildren(found.rootChildren));
        setAmmoCid(found.ammoCid);
        setBuildNotes(found.notes || "");
        setHasUnsavedChanges(false);
        setSelectedSlotPathKey(null);
        setHoveredPartCid(null);
        setSidebarMode("builds");
      }
    }
  }, [selectedBuildId, savedBuilds]);

  useEffect(() => {
    if (
      typeof selectedFirearmCid === "number" &&
      FIREARM_BY_CID.has(selectedFirearmCid)
    ) {
      const fw = FIREARM_BY_CID.get(selectedFirearmCid)!;
      const starter = buildStarterConfiguration(selectedFirearmCid);
      setActiveBuildId(null);
      setFirearmCid(selectedFirearmCid);
      setBuildName(`${getItemName(fw)} — Build`);
      setRootChildren(starter.rootChildren);
      setAmmoCid(starter.ammoCid);
      setBuildNotes("");
      setHasUnsavedChanges(false);
      setSelectedSlotPathKey(null);
      setHoveredPartCid(null);
    }
  }, [selectedFirearmCid]);

  useEffect(() => {
    setImgFailed(false);
  }, [firearmCid]);

  const firearm = useMemo(
    () => FIREARM_BY_CID.get(firearmCid) ?? FIREARMS[0],
    [firearmCid],
  );

  const compatibleAmmos = useMemo(
    () => getCompatibleAmmo(firearm.cal),
    [firearm.cal],
  );

  const stats = useMemo(
    () => computeBuildStats(firearmCid, rootChildren, ammoCid)!,
    [firearmCid, rootChildren, ammoCid],
  );

  // Build lookup of all active slot contexts in the current weapon tree
  const slotContextMap = useMemo(() => {
    const map = new Map<string, ActiveSlotContext>();
    const walk = (
      parentName: string,
      slots: WeaponSlotDef[],
      children: Record<string, BuildNode>,
      parentPath: string[],
    ) => {
      for (const sl of slots) {
        const path = [...parentPath, sl.s];
        const key = path.join("/");
        const node = children[sl.s];
        map.set(key, {
          path,
          slotDef: sl,
          parentName,
          currentPartCid: node ? node.partCid : null,
        });
        if (node) {
          const part = PART_BY_CID.get(node.partCid);
          if (part?.slots) {
            walk(getItemName(part), part.slots, node.children, path);
          }
        }
      }
    };
    walk(getItemName(firearm), firearm.slots, rootChildren, []);
    return map;
  }, [firearm, rootChildren]);

  const activeSlotCtx = useMemo(() => {
    if (!selectedSlotPathKey) return null;
    return slotContextMap.get(selectedSlotPathKey) ?? null;
  }, [selectedSlotPathKey, slotContextMap]);

  // Live hover preview stats (computed when hovering a candidate part in the picker!)
  const previewStats = useMemo<ComputedBuildStats | null>(() => {
    if (!activeSlotCtx || hoveredPartCid === null) return null;
    if (hoveredPartCid === activeSlotCtx.currentPartCid) return null;
    const { nextChildren } = setPartAtPath(
      firearm,
      rootChildren,
      activeSlotCtx.path,
      hoveredPartCid,
    );
    return computeBuildStats(firearmCid, nextChildren, ammoCid);
  }, [activeSlotCtx, hoveredPartCid, firearm, firearmCid, rootChildren, ammoCid]);

  const liveShareCode = useMemo(() => {
    try {
      return encodeBuildCode({
        name: buildName,
        firearmCid,
        ammoCid,
        rootChildren,
      });
    } catch {
      return "";
    }
  }, [buildName, firearmCid, ammoCid, rootChildren]);

  const importPreview = useMemo(() => {
    if (!importInput.trim()) return null;
    const decoded = decodeBuildCode(importInput);
    if (!decoded.ok) return decoded;
    const previewComputed = computeBuildStats(
      decoded.firearmCid,
      decoded.rootChildren,
      decoded.ammoCid,
    );
    if (!previewComputed) {
      return { ok: false as const, error: "Impossible de calculer les stats." };
    }
    return {
      ok: true as const,
      decoded,
      stats: previewComputed,
    };
  }, [importInput]);

  // Sidebar weapon list
  const filteredFirearms = useMemo(() => {
    const q = normalizeSearch(weaponQuery);
    return FIREARMS.filter((f) => {
      if (weaponCat !== "ALL" && f.cat !== weaponCat) return false;
      if (!q) return true;
      const hay = normalizeSearch(
        `${getItemName(f)} ${f.name} ${f.mfr} ${getCaliberLabel(f.cal)} ${f.cal} ${WEAPON_CATEGORY_LABELS[f.cat]}`,
      );
      return hay.includes(q);
    }).sort((a, b) => getItemName(a).localeCompare(getItemName(b), "fr"));
  }, [weaponQuery, weaponCat]);

  // Sidebar saved builds with computed summary stats
  const savedBuildsWithStats = useMemo(() => {
    const q = normalizeSearch(buildQuery);
    return savedBuilds
      .map((b) => ({
        build: b,
        stats: computeBuildStats(b.firearmCid, b.rootChildren, b.ammoCid),
      }))
      .filter(({ build, stats: st }) => {
        if (!st) return false;
        if (!q) return true;
        const hay = normalizeSearch(
          `${build.name} ${getItemName(st.firearm)} ${st.firearm.name} ${getCaliberLabel(st.firearm.cal)} ${build.notes || ""}`,
        );
        return hay.includes(q);
      })
      .sort((a, b) => b.build.updatedAt - a.build.updatedAt);
  }, [savedBuilds, buildQuery]);

  // Candidate parts for the currently selected slot
  const candidateParts = useMemo(() => {
    if (!activeSlotCtx) return [];
    const q = normalizeSearch(partQuery);

    // Compute disabled sockets EXCLUDING the part currently mounted in this exact slot (so swapping works properly)
    const { nextChildren: withoutCurrent } = setPartAtPath(
      firearm,
      rootChildren,
      activeSlotCtx.path,
      null,
    );
    const disabledWithoutCurrent = computeBuildStats(
      firearmCid,
      withoutCurrent,
      ammoCid,
    )!.disabledSockets;

    const list = activeSlotCtx.slotDef.a
      .map((cid) => PART_BY_CID.get(cid))
      .filter((p): p is WeaponPart => Boolean(p))
      .map((part) => {
        const blocked = isPartDisabledBySockets(part, disabledWithoutCurrent);
        const vendor = formatPartVendorTag(part);
        return { part, blocked, vendor };
      })
      .filter(({ part, vendor }) => {
        if (onlyBuyable && vendor.isLootOnly) return false;
        if (!q) return true;
        const hay = normalizeSearch(
          `${getItemName(part)} ${part.name} ${part.sn || ""} ${part.mfr} ${vendor.label} ${PART_CATEGORY_LABELS[part.cat] || ""}`,
        );
        return hay.includes(q);
      });

    list.sort((a, b) => {
      if (a.blocked !== b.blocked) return a.blocked ? 1 : -1;
      switch (partSort) {
        case "recoil":
          return (b.part.s.recoil ?? -999) - (a.part.s.recoil ?? -999) || a.part.p - b.part.p;
        case "ergo":
          return (b.part.s.ergo ?? -999) - (a.part.s.ergo ?? -999) || a.part.p - b.part.p;
        case "moa": {
          const aVal = a.part.s.moa ?? a.part.s.moaMod ?? 999;
          const bVal = b.part.s.moa ?? b.part.s.moaMod ?? 999;
          return aVal - bVal || a.part.p - b.part.p;
        }
        case "price_asc":
          return a.part.p - b.part.p || getItemName(a.part).localeCompare(getItemName(b.part), "fr");
        case "weight_asc":
          return a.part.w - b.part.w || getItemName(a.part).localeCompare(getItemName(b.part), "fr");
        default:
          return (
            a.vendor.minRank - b.vendor.minRank ||
            a.part.tier - b.part.tier ||
            getItemName(a.part).localeCompare(getItemName(b.part), "fr")
          );
      }
    });

    return list;
  }, [
    activeSlotCtx,
    partQuery,
    partSort,
    onlyBuyable,
    firearm,
    firearmCid,
    rootChildren,
    ammoCid,
  ]);

  // Handlers
  const handleSelectFirearm = useCallback((fw: WeaponFirearm) => {
    const starter = buildStarterConfiguration(fw.cid);
    setActiveBuildId(null);
    setFirearmCid(fw.cid);
    setBuildName(`${getItemName(fw)} — Build`);
    setRootChildren(starter.rootChildren);
    setAmmoCid(starter.ammoCid);
    setBuildNotes("");
    setHasUnsavedChanges(false);
    setSelectedSlotPathKey(null);
    setHoveredPartCid(null);
    setPartQuery("");
  }, []);

  const handleEquipPart = useCallback(
    (slotPath: string[], partCid: number | null) => {
      const { nextChildren, removedNames } = setPartAtPath(
        firearm,
        rootChildren,
        slotPath,
        partCid,
      );
      setRootChildren(nextChildren);
      setHasUnsavedChanges(true);
      setHoveredPartCid(null);

      // If equipping a magazine with defaultAmmo and no ammo selected yet, pick it
      if (partCid !== null && ammoCid === null) {
        const part = PART_BY_CID.get(partCid);
        if (part?.s.defAmmo) {
          const foundAmmo = compatibleAmmos.find((a) => a.id === part.s.defAmmo);
          if (foundAmmo) setAmmoCid(foundAmmo.cid);
        }
      }

      if (removedNames.length > 0) {
        notify(
          `Pièce(s) incompatible(s) retirée(s) : ${removedNames.slice(0, 3).join(", ")}${removedNames.length > 3 ? "…" : ""}`,
        );
      }
    },
    [firearm, rootChildren, ammoCid, compatibleAmmos, notify],
  );

  const handleApplyStarter = useCallback(() => {
    const starter = buildStarterConfiguration(firearmCid);
    setRootChildren(starter.rootChildren);
    setAmmoCid(starter.ammoCid);
    setHasUnsavedChanges(true);
    setSelectedSlotPathKey(null);
    setHoveredPartCid(null);
    notify(`Configuration de base appliquée pour ${getItemName(firearm)}`);
  }, [firearmCid, firearm.name, notify]);

  const handleStripAll = useCallback(() => {
    setRootChildren({});
    setHasUnsavedChanges(true);
    setSelectedSlotPathKey(null);
    setHoveredPartCid(null);
    notify(`${getItemName(firearm)} démontée (carcasse nue)`);
  }, [firearm.name, notify]);

  const handleSaveBuild = useCallback(
    async (asNew = false) => {
      const trimmedName = buildName.trim() || `${getItemName(firearm)} — Build`;
      const now = Date.now();
      let nextBuilds: WeaponBuild[];
      let savedId: string;

      if (!asNew && activeBuildId && savedBuilds.some((b) => b.id === activeBuildId)) {
        savedId = activeBuildId;
        nextBuilds = savedBuilds.map((b) =>
          b.id === activeBuildId
            ? {
                ...b,
                name: trimmedName,
                firearmCid,
                ammoCid,
                rootChildren: cloneChildren(rootChildren),
                notes: buildNotes.trim() || undefined,
                updatedAt: now,
              }
            : b,
        );
      } else {
        savedId = `wb-${now}-${Math.random().toString(36).slice(2, 7)}`;
        const created: WeaponBuild = {
          id: savedId,
          name: trimmedName,
          firearmCid,
          ammoCid,
          rootChildren: cloneChildren(rootChildren),
          notes: buildNotes.trim() || undefined,
          characterId: activeChar.id,
          createdAt: now,
          updatedAt: now,
        };
        nextBuilds = [created, ...savedBuilds];
      }

      setActiveBuildId(savedId);
      setBuildName(trimmedName);
      setHasUnsavedChanges(false);
      await onSaveBuilds(nextBuilds);
      notify(`Build sauvegardé en local : « ${trimmedName} »`);
    },
    [
      activeBuildId,
      activeChar.id,
      ammoCid,
      buildName,
      buildNotes,
      firearm.name,
      firearmCid,
      notify,
      onSaveBuilds,
      rootChildren,
      savedBuilds,
    ],
  );

  const handleLoadSavedBuild = useCallback(
    (b: WeaponBuild) => {
      setActiveBuildId(b.id);
      setBuildName(b.name);
      setFirearmCid(b.firearmCid);
      setRootChildren(cloneChildren(b.rootChildren));
      setAmmoCid(b.ammoCid);
      setBuildNotes(b.notes || "");
      setHasUnsavedChanges(false);
      setSelectedSlotPathKey(null);
      setHoveredPartCid(null);
      notify(`Build chargé : « ${b.name} »`);
    },
    [notify],
  );

  const handleDuplicateSavedBuild = useCallback(
    async (b: WeaponBuild) => {
      const now = Date.now();
      const dup: WeaponBuild = {
        ...b,
        id: `wb-${now}-${Math.random().toString(36).slice(2, 7)}`,
        name: `${b.name} (copie)`,
        rootChildren: cloneChildren(b.rootChildren),
        createdAt: now,
        updatedAt: now,
      };
      await onSaveBuilds([dup, ...savedBuilds]);
      notify(`Build dupliqué : « ${dup.name} »`);
    },
    [onSaveBuilds, savedBuilds, notify],
  );

  const handleDeleteSavedBuild = useCallback(
    async (b: WeaponBuild) => {
      const next = savedBuilds.filter((x) => x.id !== b.id);
      if (activeBuildId === b.id) {
        setActiveBuildId(null);
        setHasUnsavedChanges(true);
      }
      await onSaveBuilds(next);
      notify(`Build supprimé : « ${b.name} »`);
    },
    [activeBuildId, onSaveBuilds, savedBuilds, notify],
  );

  const handleCopyShareCode = useCallback(
    async (code: string, label = "Code de build") => {
      if (!code) return;
      await copyToClipboardSafe(code);
      notify(`${label} copié dans le presse-papiers !`);
    },
    [notify],
  );

  const handleImportCode = useCallback(
    async (saveImmediately: boolean) => {
      if (!importPreview || !importPreview.ok) return;
      const { decoded } = importPreview;
      setFirearmCid(decoded.firearmCid);
      setRootChildren(cloneChildren(decoded.rootChildren));
      setAmmoCid(decoded.ammoCid);
      setBuildName(decoded.name);
      setBuildNotes("");
      setSelectedSlotPathKey(null);
      setHoveredPartCid(null);

      if (saveImmediately) {
        const now = Date.now();
        const newBuild: WeaponBuild = {
          id: `wb-${now}-${Math.random().toString(36).slice(2, 7)}`,
          name: decoded.name,
          firearmCid: decoded.firearmCid,
          ammoCid: decoded.ammoCid,
          rootChildren: cloneChildren(decoded.rootChildren),
          characterId: activeChar.id,
          createdAt: now,
          updatedAt: now,
        };
        setActiveBuildId(newBuild.id);
        setHasUnsavedChanges(false);
        await onSaveBuilds([newBuild, ...savedBuilds]);
        notify(`Build importé et sauvegardé : « ${decoded.name} »`);
      } else {
        setActiveBuildId(null);
        setHasUnsavedChanges(true);
        notify(`Build importé dans l'éditeur : « ${decoded.name} »`);
      }
      setImportInput("");
      setShareModalOpen(false);
    },
    [importPreview, activeChar.id, onSaveBuilds, savedBuilds, notify],
  );

  const handleOpenWikiItem = useCallback(
    (name: string, wikiName?: string) => {
      const match =
        (wikiName ? wikiByName.get(wikiName.toLowerCase()) : undefined) ??
        wikiByName.get(name.toLowerCase());
      if (match) {
        onOpenWikiEntry(match);
      } else {
        notify(`Aucune fiche Wiki trouvée pour « ${name} »`);
      }
    },
    [wikiByName, onOpenWikiEntry, notify],
  );

  const handleSendBuildToTodo = useCallback(() => {
    const itemsMap = new Map<string, { item: string; enName?: string; qty: number }>();
    const add = (frName: string, enName: string) => {
      const prev = itemsMap.get(frName);
      if (prev) prev.qty += 1;
      else itemsMap.set(frName, { item: frName, enName, qty: 1 });
    };
    add(getItemName(firearm), firearm.name);
    for (const mp of stats.mountedParts) {
      if (!mp.welded) add(getItemName(mp.part), mp.part.name);
    }
    onPushPartsToTodo(
      `Build : ${buildName.trim() || getItemName(firearm)}`,
      Array.from(itemsMap.values()),
    );
  }, [firearm.name, stats.mountedParts, buildName, onPushPartsToTodo]);

  // Helper to render stat delta pill when hovering a candidate part
  const renderDelta = (
    current: number | null,
    preview: number | null,
    opts: {
      unit?: string;
      decimals?: number;
      lowerIsBetter?: boolean;
      prefix?: string;
    } = {},
  ) => {
    if (current === null || preview === null) return null;
    const diff = Math.round((preview - current) * 1000) / 1000;
    if (Math.abs(diff) < 0.005) return null;
    const isGood = opts.lowerIsBetter ? diff < 0 : diff > 0;
    const sign = diff > 0 ? "+" : "";
    const formatted =
      opts.decimals !== undefined
        ? diff.toFixed(opts.decimals)
        : String(Math.round(diff * 10) / 10);
    return (
      <span
        className={`wb-delta ${isGood ? "wb-delta-good" : "wb-delta-bad"}`}
      >
        {sign}
        {opts.prefix || ""}
        {formatted}
        {opts.unit || ""}
      </span>
    );
  };

  // Recursive slot tree renderer
  const renderSlotNodes = (
    _parentName: string,
    slots: WeaponSlotDef[],
    children: Record<string, BuildNode>,
    parentPath: string[],
    depth: number,
  ) => {
    const sorted = [...slots].sort(
      (a, b) => getSlotSortOrder(a) - getSlotSortOrder(b),
    );

    return sorted.map((sl) => {
      const path = [...parentPath, sl.s];
      const pathKey = path.join("/");
      const node = children[sl.s];
      const part = node ? PART_BY_CID.get(node.partCid) : undefined;
      const disabled = isSlotDisabled(sl, stats.disabledSockets);
      const isSelected = selectedSlotPathKey === pathKey;
      const isCriticalMissing = Boolean(sl.c) && !node && !disabled;
      const isWelded = Boolean(sl.w);
      const partChips = part ? getPartStatChips(part).slice(0, 3) : [];
      const vendorTag = part ? formatPartVendorTag(part) : null;
      const slotPartImg = part ? buildWikiImageUrl(wikiPath, part.img) : null;

      return (
        <div key={pathKey} className="wb-slot-branch">
          <div
            className={`wb-slot-row ${isSelected ? "active" : ""} ${
              isCriticalMissing ? "missing-critical" : ""
            } ${disabled ? "disabled" : ""} ${part ? "filled" : "empty"}`}
            style={{ marginLeft: depth * 16 }}
            onClick={() => {
              if (disabled || isWelded) return;
              setSelectedSlotPathKey(pathKey);
              setPartQuery("");
              setHoveredPartCid(null);
            }}
          >
            {slotPartImg && (
              <div className="wb-slot-thumb-box">
                <img
                  src={slotPartImg}
                  alt={part?.name || ""}
                  className="wb-slot-thumb"
                  loading="lazy"
                  onError={(e) => {
                    const box = e.currentTarget.parentElement;
                    if (box) box.style.display = "none";
                  }}
                />
              </div>
            )}
            <div className="wb-slot-row-main">
              <div className="wb-slot-header-line">
                {depth > 0 && <ChevronRight size={12} className="wb-tree-arrow" />}
                <span className="wb-slot-label">{getSlotLabel(sl.s)}</span>
                {sl.c && (
                  <span
                    className={`wb-mini-badge ${
                      part ? "wb-badge-ok" : "wb-badge-crit"
                    }`}
                    title="Pièce critique requise pour que l'arme fonctionne"
                  >
                    {part ? "Critique ✓" : "Critique !"}
                  </span>
                )}
                {isWelded && (
                  <span className="wb-mini-badge wb-badge-muted">
                    <Lock size={10} /> Intégré
                  </span>
                )}
                {disabled && (
                  <span className="wb-mini-badge wb-badge-disabled">
                    <Ban size={10} /> Bloqué
                  </span>
                )}
                {!part && !disabled && !isWelded && (
                  <span className="wb-mini-badge wb-badge-count">
                    {sl.a.length} compatible{sl.a.length > 1 ? "s" : ""}
                  </span>
                )}
              </div>

              {part ? (
                <div className="wb-slot-part-line">
                  <span className="wb-slot-part-name">{getItemName(part)}</span>
                  <div className="wb-slot-part-meta">
                    {vendorTag && (
                      <span
                        className={`wb-mini-badge ${
                          vendorTag.isLootOnly ? "wb-badge-loot" : "wb-badge-vendor"
                        }`}
                      >
                        {vendorTag.label}
                      </span>
                    )}
                    <span className="wb-slot-price">{formatUsdPrice(part.p)}</span>
                    <span className="wb-slot-weight">{part.w.toFixed(2)} kg</span>
                  </div>
                </div>
              ) : (
                <div className="wb-slot-empty-hint">
                  {disabled
                    ? "Incompatible avec une pièce déjà montée"
                    : "Cliquer pour choisir un accessoire…"}
                </div>
              )}

              {partChips.length > 0 && (
                <div className="wb-chip-row" style={{ marginTop: 4 }}>
                  {partChips.map((ch, idx) => (
                    <span key={idx} className={`wb-stat-chip wb-chip-${ch.tone}`}>
                      {ch.label}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {part && !isWelded && (
              <button
                className="wb-unmount-btn"
                title="Retirer cette pièce"
                onClick={(e) => {
                  e.stopPropagation();
                  handleEquipPart(path, null);
                }}
              >
                <X size={13} />
              </button>
            )}
          </div>

          {part && part.slots && part.slots.length > 0 && (
            <div className="wb-slot-children">
              {renderSlotNodes(
                part.name,
                part.slots,
                node!.children,
                path,
                depth + 1,
              )}
            </div>
          )}
        </div>
      );
    });
  };

  const heroImageUrl = buildWikiImageUrl(wikiPath, firearm.img);
  const firearmVendor = formatFirearmVendorTag(firearm);
  const hasWikiEntry = Boolean(
    (firearm.wiki && wikiByName.has(firearm.wiki.toLowerCase())) ||
      wikiByName.has(firearm.name.toLowerCase()),
  );

  // Normalized bar values for visual stat gauges
  const recoilBarPct = Math.max(0, Math.min(100, stats.recoilControl * 1.4));
  const ergoBarPct = Math.max(0, Math.min(100, ((stats.ergonomics + 40) / 110) * 100));
  const moaBarPct =
    stats.effectiveMoa !== null
      ? Math.max(5, Math.min(100, 100 - ((stats.effectiveMoa - 0.5) / 8) * 100))
      : 0;

  return (
    <div className="wb-layout">
      {/* ==================== LEFT SIDEBAR ==================== */}
      <aside className="wb-sidebar">
        <div className="wb-sidebar-tabs">
          <button
            className={`wb-seg-btn ${sidebarMode === "weapons" ? "active" : ""}`}
            onClick={() => setSidebarMode("weapons")}
          >
            <Crosshair size={14} /> Armes ({FIREARMS.length})
          </button>
          <button
            className={`wb-seg-btn ${sidebarMode === "builds" ? "active" : ""}`}
            onClick={() => setSidebarMode("builds")}
          >
            <FolderOpen size={14} /> Mes Builds ({savedBuilds.length})
          </button>
        </div>

        {sidebarMode === "weapons" ? (
          <>
            <div className="wb-sidebar-controls">
              <div className="wb-search-wrap">
                <Search size={14} className="wb-search-icon" />
                <input
                  className="input wb-search-input"
                  placeholder="Arme, calibre, fabricant…"
                  value={weaponQuery}
                  onChange={(e) => setWeaponQuery(e.target.value)}
                />
              </div>
              <div className="wb-cat-pills">
                <button
                  className={`wb-pill ${weaponCat === "ALL" ? "active" : ""}`}
                  onClick={() => setWeaponCat("ALL")}
                >
                  Toutes
                </button>
                {WEAPON_CATEGORY_ORDER.map((cat) => (
                  <button
                    key={cat}
                    className={`wb-pill ${weaponCat === cat ? "active" : ""}`}
                    onClick={() => setWeaponCat(cat)}
                  >
                    {cat === "AssaultRifle"
                      ? "Assaut"
                      : cat === "Rifle"
                        ? "DMR/Sniper"
                        : cat === "SMG"
                          ? "PM"
                          : cat === "Shotgun"
                            ? "Pompe"
                            : "Pistolet"}
                  </button>
                ))}
              </div>
            </div>

            <div className="wb-sidebar-list">
              {filteredFirearms.map((fw) => {
                const isActive = fw.cid === firearmCid;
                const vInfo = formatFirearmVendorTag(fw);
                const fwImg = buildWikiImageUrl(wikiPath, fw.img);
                return (
                  <div
                    key={fw.id}
                    className={`wb-weapon-card ${isActive ? "active" : ""}`}
                    onClick={() => handleSelectFirearm(fw)}
                  >
                    <div className="wb-weapon-card-row">
                      {fwImg && (
                        <div className="wb-weapon-thumb-box">
                          <img
                            src={fwImg}
                            alt=""
                            className="wb-weapon-thumb"
                            loading="lazy"
                            onError={(e) => {
                              const box = e.currentTarget.parentElement;
                              if (box) box.style.display = "none";
                            }}
                          />
                        </div>
                      )}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="wb-weapon-card-top">
                          <span className="wb-weapon-card-name">{getItemName(fw)}</span>
                          <span className="wb-weapon-card-price">
                            {formatUsdPrice(fw.p)}
                          </span>
                        </div>
                        <div className="wb-weapon-card-sub">
                          <span>{getCaliberLabel(fw.cal)}</span>
                          <span>•</span>
                          <span>{fw.rpm} RPM</span>
                          <span>•</span>
                          <span className={vInfo.isLootOnly ? "wb-text-amber" : ""}>
                            {vInfo.label}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
              {filteredFirearms.length === 0 && (
                <div className="wb-empty-state">
                  Aucune arme ne correspond à « {weaponQuery} ».
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="wb-sidebar-controls">
              <div className="wb-search-wrap">
                <Search size={14} className="wb-search-icon" />
                <input
                  className="input wb-search-input"
                  placeholder="Filtrer mes builds sauvegardés…"
                  value={buildQuery}
                  onChange={(e) => setBuildQuery(e.target.value)}
                />
              </div>
              <button
                className="btn btn-accent"
                style={{ width: "100%", justifyContent: "center" }}
                onClick={() => setShareModalOpen(true)}
              >
                <Download size={14} /> Importer un code (LCW1-…)
              </button>
            </div>

            <div className="wb-sidebar-list">
              {savedBuildsWithStats.map(({ build, stats: bStats }) => {
                if (!bStats) return null;
                const isActive = build.id === activeBuildId;
                return (
                  <div
                    key={build.id}
                    className={`wb-saved-card ${isActive ? "active" : ""}`}
                    onClick={() => handleLoadSavedBuild(build)}
                  >
                    <div className="wb-saved-card-top">
                      <div style={{ minWidth: 0 }}>
                        <div className="wb-saved-card-name">{build.name}</div>
                        <div className="wb-saved-card-sub">
                          {getItemName(bStats.firearm)} • {getCaliberLabel(bStats.firearm.cal)}
                        </div>
                      </div>
                      {!bStats.isOperational && (
                        <span title="Arme non fonctionnelle (pièce critique manquante)">
                          <AlertTriangle size={14} color="#ef4444" />
                        </span>
                      )}
                    </div>
                    <div className="wb-chip-row" style={{ marginTop: 6 }}>
                      <span className="wb-stat-chip wb-chip-blue">
                        {bStats.effectiveMoa !== null
                          ? `${bStats.effectiveMoa.toFixed(2)} MOA`
                          : "MOA —"}
                      </span>
                      <span className="wb-stat-chip wb-chip-green">
                        Recul {formatSignedPercent(bStats.recoilControl)}
                      </span>
                      <span className="wb-stat-chip wb-chip-amber">
                        Ergo {formatSignedPercent(bStats.ergonomics)}
                      </span>
                      <span className="wb-stat-chip wb-chip-neutral">
                        {formatUsdPrice(bStats.totalPrice)}
                      </span>
                    </div>
                    <div className="wb-saved-card-actions">
                      <button
                        className="btn btn-sm"
                        title="Copier le code de partage sans serveur"
                        onClick={(e) => {
                          e.stopPropagation();
                          try {
                            const code = encodeBuildCode(build);
                            handleCopyShareCode(code, `Code de « ${build.name} »`);
                          } catch {
                            notify("Impossible d'encoder ce build.");
                          }
                        }}
                      >
                        <Share2 size={12} /> Code
                      </button>
                      <button
                        className="btn btn-sm"
                        title="Dupliquer ce build"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDuplicateSavedBuild(build);
                        }}
                      >
                        <Copy size={12} />
                      </button>
                      <button
                        className="btn btn-sm btn-red"
                        title="Supprimer ce build"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteSavedBuild(build);
                        }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}

              {savedBuildsWithStats.length === 0 && (
                <div className="wb-empty-state">
                  {savedBuilds.length === 0
                    ? "Aucun build sauvegardé en local pour le moment. Configure une arme et clique sur « Sauvegarder » !"
                    : `Aucun build trouvé pour « ${buildQuery} ».`}
                </div>
              )}
            </div>
          </>
        )}
      </aside>

      {/* ==================== CENTER WORKBENCH ==================== */}
      <section className="wb-center">
        {/* Top Build Toolbar */}
        <div className="wb-toolbar">
          <div className="wb-toolbar-left">
            <input
              className="input wb-name-input"
              value={buildName}
              onChange={(e) => {
                setBuildName(e.target.value);
                setHasUnsavedChanges(true);
              }}
              placeholder="Nom de ton build (ex. M4A1 CQB Silencieux)…"
              maxLength={48}
            />
            {stats.isOperational ? (
              <span className="tag tag-green" title="Toutes les pièces critiques sont montées">
                <CheckCircle2 size={12} /> Opérationnelle
              </span>
            ) : (
              <span
                className="tag tag-red"
                title={`Manque : ${stats.missingCriticalSlots.map((m) => `${m.slotLabel} (${m.parentName})`).join(", ")}`}
              >
                <AlertTriangle size={12} /> {stats.missingCriticalSlots.length} critique(s) manquante(s)
              </span>
            )}
            {hasUnsavedChanges && (
              <span className="wb-unsaved-dot" title="Modifications non sauvegardées">
                • modifié
              </span>
            )}
          </div>

          <div className="wb-toolbar-actions">
            <button
              className="btn btn-accent"
              onClick={() => handleSaveBuild(false)}
              title="Sauvegarder ce build en local sur ta machine"
            >
              <Save size={14} /> {activeBuildId ? "Mettre à jour" : "Sauvegarder"}
            </button>
            {activeBuildId && (
              <button
                className="btn"
                onClick={() => handleSaveBuild(true)}
                title="Enregistrer comme un nouveau build séparé"
              >
                <Copy size={14} /> Enregistrer sous…
              </button>
            )}
            <button
              className="btn btn-green"
              onClick={() => setShareModalOpen(true)}
              title="Partager ou importer un build avec un code sans serveur (LCW1-…)"
            >
              <Share2 size={14} /> Partager / Importer
            </button>
            <button
              className="btn"
              onClick={handleApplyStarter}
              title="Monter automatiquement une configuration fonctionnelle de base"
            >
              <Sparkles size={14} /> Config de base
            </button>
            <button
              className="btn"
              onClick={handleStripAll}
              title="Retirer tous les accessoires (carcasse nue)"
            >
              <RotateCcw size={14} /> Démonter
            </button>
          </div>
        </div>

        {/* Weapon Hero Header + Ammo selector */}
        <div className="wb-hero">
          <div className="wb-hero-visual">
            {heroImageUrl && !imgFailed ? (
              <img
                src={heroImageUrl}
                alt={firearm.name}
                className="wb-hero-img"
                onError={() => setImgFailed(true)}
              />
            ) : (
              <div className="wb-hero-placeholder">
                <Crosshair size={30} />
              </div>
            )}
          </div>

          <div className="wb-hero-info">
            <div className="wb-hero-title-row">
              <h2 className="wb-hero-title">{getItemName(firearm)}</h2>
              <span className="tag tag-amber">
                {WEAPON_CATEGORY_LABELS[firearm.cat]}
              </span>
              <span className="tag tag-blue">{getCaliberLabel(firearm.cal)}</span>
              <span
                className={`tag ${
                  firearmVendor.isLootOnly ? "tag-red" : "tag-green"
                }`}
              >
                {firearmVendor.label}
              </span>
              {hasWikiEntry && (
                <button
                  className="btn btn-sm"
                  onClick={() => handleOpenWikiItem(firearm.name, firearm.wiki)}
                  title="Ouvrir la fiche de cette arme dans le Wiki"
                >
                  <BookOpen size={12} /> Fiche Wiki
                </button>
              )}
            </div>

            <div className="wb-hero-meta">
              <span>Fabricant : <strong>{firearm.mfr || "—"}</strong></span>
              <span>•</span>
              <span>Mode : <strong>{getFireModeLabel(firearm)}</strong></span>
              <span>•</span>
              <span>Cadence base : <strong>{firearm.rpm} RPM</strong></span>
              <span>•</span>
              <span>Carcasse : <strong>{firearm.w.toFixed(2)} kg</strong> ({firearm.grid || "—"})</span>
              <span>•</span>
              <span>Prix carcasse : <strong>{formatUsdPrice(firearm.p)}</strong></span>
              {firearm.dur > 0 && (
                <>
                  <span>•</span>
                  <span>Durabilité : <strong>{firearm.dur.toLocaleString("fr-FR")} tirs</strong></span>
                </>
              )}
            </div>

            <div className="wb-hero-ammo-row">
              <label className="wb-ammo-label">
                <Shield size={13} /> Munition :
              </label>
              <select
                className="select wb-ammo-select"
                value={ammoCid === null ? "" : String(ammoCid)}
                onChange={(e) => {
                  const val = e.target.value;
                  setAmmoCid(val === "" ? null : Number(val));
                  setHasUnsavedChanges(true);
                }}
              >
                <option value="">— Aucune munition sélectionnée —</option>
                {compatibleAmmos.map((a) => (
                  <option key={a.id} value={a.cid}>
                    {getItemName(a)} — {a.vel} m/s • Arrêté par {formatArmorClass(a.armor)} • {formatUsdPrice(a.p)}/balle
                  </option>
                ))}
              </select>
              <button
                className="btn btn-sm"
                onClick={handleSendBuildToTodo}
                title={`Envoyer toutes les pièces de ce build dans la To-Do de ${activeChar.name}`}
              >
                <PlusCircle size={13} /> Envoyer à la To-Do
              </button>
            </div>
          </div>
        </div>

        {/* Missing critical slots alert banner */}
        {!stats.isOperational && (
          <div className="wb-alert-banner">
            <AlertTriangle size={15} />
            <div>
              <strong>Arme non fonctionnelle — emplacements critiques vides :</strong>{" "}
              {stats.missingCriticalSlots.map((m, idx) => (
                <button
                  key={m.path.join("/")}
                  className="wb-alert-slot-link"
                  onClick={() => {
                    setSelectedSlotPathKey(m.path.join("/"));
                    setPartQuery("");
                  }}
                >
                  {idx > 0 ? ", " : ""}
                  {m.slotLabel} ({m.parentName})
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Dual Workspace: Slot Tree (Left) + Part Picker or Full Parts Stats Table (Right) */}
        <div className="wb-workbench-split">
          {/* Recursive Slot Tree */}
          <div className="wb-pane wb-tree-pane">
            <div className="wb-pane-header">
              <div className="wb-pane-title">
                <Wrench size={14} /> Emplacements ({stats.mountedParts.length} montés)
              </div>
              <span className="wb-pane-hint">Clique un emplacement pour modifier</span>
            </div>
            <div className="wb-pane-scroll">
              {renderSlotNodes(firearm.name, firearm.slots, rootChildren, [], 0)}
            </div>
          </div>

          {/* Right sub-pane: Part Picker (when a slot is selected) OR Complete Parts Breakdown Table */}
          <div className="wb-pane wb-picker-pane">
            {activeSlotCtx ? (
              <>
                <div className="wb-pane-header">
                  <div style={{ minWidth: 0 }}>
                    <div className="wb-pane-title">
                      <Sliders size={14} /> {getSlotLabel(activeSlotCtx.slotDef.s)}
                    </div>
                    <div className="wb-pane-sub">
                      Sur : <strong>{activeSlotCtx.parentName}</strong> • {candidateParts.length} accessoire(s)
                    </div>
                  </div>
                  <button
                    className="btn btn-sm"
                    onClick={() => {
                      setSelectedSlotPathKey(null);
                      setHoveredPartCid(null);
                    }}
                    title="Fermer le sélecteur et afficher le détail complet des pièces montées"
                  >
                    <X size={13} /> Fermer
                  </button>
                </div>

                <div className="wb-picker-filters">
                  <div className="wb-search-wrap" style={{ flex: 1 }}>
                    <Search size={13} className="wb-search-icon" />
                    <input
                      className="input wb-search-input"
                      placeholder="Chercher un accessoire, marchand, fabricant…"
                      value={partQuery}
                      onChange={(e) => setPartQuery(e.target.value)}
                      autoFocus
                    />
                  </div>
                  <select
                    className="select wb-sort-select"
                    value={partSort}
                    onChange={(e) => setPartSort(e.target.value as PartSortMode)}
                    title="Trier les accessoires"
                  >
                    <option value="default">Tri : Rang / Nom</option>
                    <option value="recoil">Tri : Meilleur Recul</option>
                    <option value="ergo">Tri : Meilleure Ergo</option>
                    <option value="moa">Tri : Meilleure Précision (MOA)</option>
                    <option value="price_asc">Tri : Prix croissant</option>
                    <option value="weight_asc">Tri : Poids croissant</option>
                  </select>
                  <label className="wb-check-label" title="Masquer les pièces butin uniquement">
                    <input
                      type="checkbox"
                      checked={onlyBuyable}
                      onChange={(e) => setOnlyBuyable(e.target.checked)}
                    />
                    Marchands
                  </label>
                </div>

                <div
                  className="wb-pane-scroll"
                  onMouseLeave={() => setHoveredPartCid(null)}
                >
                  {activeSlotCtx.currentPartCid !== null && (
                    <div
                      className="wb-candidate-card wb-candidate-remove"
                      onClick={() => handleEquipPart(activeSlotCtx.path, null)}
                    >
                      <X size={14} /> Retirer l'accessoire actuellement monté
                    </div>
                  )}

                  {candidateParts.map(({ part, blocked, vendor }) => {
                    const isEquipped = activeSlotCtx.currentPartCid === part.cid;
                    const chips = getPartStatChips(part);
                    const partImg = buildWikiImageUrl(wikiPath, part.img);
                    const partWikiMatch =
                      (part.wiki && wikiByName.has(part.wiki.toLowerCase())) ||
                      wikiByName.has(part.name.toLowerCase());

                    return (
                      <div
                        key={part.id}
                        className={`wb-candidate-card ${isEquipped ? "equipped" : ""} ${
                          blocked ? "blocked" : ""
                        }`}
                        onMouseEnter={() => {
                          if (!blocked) setHoveredPartCid(part.cid);
                        }}
                        onClick={() => {
                          if (blocked) {
                            notify(
                              `« ${getItemName(part)} » est bloqué par une autre pièce montée.`,
                            );
                            return;
                          }
                          handleEquipPart(activeSlotCtx.path, part.cid);
                        }}
                      >
                        <div className="wb-candidate-top">
                          <div className="wb-candidate-head">
                            {partImg && (
                              <div className="wb-candidate-thumb-box">
                                <img
                                  src={partImg}
                                  alt={part.name}
                                  className="wb-candidate-thumb"
                                  loading="lazy"
                                  onError={(e) => {
                                    const box = e.currentTarget.parentElement;
                                    if (box) box.style.display = "none";
                                  }}
                                />
                              </div>
                            )}
                            <div style={{ minWidth: 0 }}>
                              <div className="wb-candidate-name">
                                {getItemName(part)}
                                {isEquipped && (
                                  <span className="wb-mini-badge wb-badge-ok" style={{ marginLeft: 6 }}>
                                    Monté
                                  </span>
                                )}
                                {blocked && (
                                  <span className="wb-mini-badge wb-badge-disabled" style={{ marginLeft: 6 }}>
                                    Conflit
                                  </span>
                                )}
                              </div>
                              <div className="wb-candidate-sub">
                                <span>{part.mfr || "—"}</span>
                                <span>•</span>
                                <span
                                  className={
                                    vendor.isLootOnly ? "wb-text-amber" : "wb-text-green"
                                  }
                                >
                                  {vendor.label}
                                </span>
                                {part.slots && part.slots.length > 0 && (
                                  <>
                                    <span>•</span>
                                    <span>
                                      +{part.slots.length} emplacement{part.slots.length > 1 ? "s" : ""}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="wb-candidate-right">
                            <div className="wb-candidate-price">
                              {formatUsdPrice(part.p)}
                            </div>
                            <div className="wb-candidate-weight">
                              {part.w.toFixed(3)} kg
                            </div>
                            {partWikiMatch && (
                              <button
                                className="wb-icon-link"
                                title="Voir la fiche Wiki"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenWikiItem(part.name, part.wiki);
                                }}
                              >
                                <BookOpen size={12} />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="wb-chip-row" style={{ marginTop: 6 }}>
                          {chips.length > 0 ? (
                            chips.map((ch, idx) => (
                              <span
                                key={idx}
                                className={`wb-stat-chip wb-chip-${ch.tone}`}
                              >
                                {ch.label}
                              </span>
                            ))
                          ) : (
                            <span className="wb-stat-chip wb-chip-neutral">
                              Support / Structure
                            </span>
                          )}
                          {part.s.dur && part.s.dur > 0 && (
                            <span className="wb-stat-chip wb-chip-neutral">
                              Dur. {part.s.dur.toLocaleString("fr-FR")}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {candidateParts.length === 0 && (
                    <div className="wb-empty-state">
                      Aucun accessoire compatible trouvé avec ces filtres.
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="wb-pane-header">
                  <div className="wb-pane-title">
                    <Layers size={14} /> Détail complet des accessoires montés
                  </div>
                  <span className="wb-pane-hint">
                    {stats.mountedParts.length} pièce(s) + carcasse
                  </span>
                </div>
                <div className="wb-pane-scroll">
                  {/* Base firearm breakdown row */}
                  <div className="wb-breakdown-card wb-breakdown-base">
                    <div className="wb-breakdown-top">
                      <div className="wb-breakdown-head">
                        {heroImageUrl && !imgFailed && (
                          <div className="wb-breakdown-thumb-box">
                            <img
                              src={heroImageUrl}
                              alt={firearm.name}
                              className="wb-breakdown-thumb"
                              loading="lazy"
                            />
                          </div>
                        )}
                        <div>
                          <span className="wb-mini-badge wb-badge-vendor">Base</span>{" "}
                          <strong>{getItemName(firearm)}</strong>
                        </div>
                      </div>
                      <div className="wb-breakdown-nums">
                        <span>{formatUsdPrice(firearm.p)}</span>
                        <span>•</span>
                        <span>{firearm.w.toFixed(3)} kg</span>
                      </div>
                    </div>
                    <div className="wb-chip-row" style={{ marginTop: 5 }}>
                      {firearm.moa > 0 && (
                        <span className="wb-stat-chip wb-chip-blue">
                          {firearm.moa.toFixed(2)} MOA
                        </span>
                      )}
                      {firearm.ergo !== 0 && (
                        <span
                          className={`wb-stat-chip ${
                            firearm.ergo > 0 ? "wb-chip-green" : "wb-chip-red"
                          }`}
                        >
                          Ergo {formatSignedPercent(firearm.ergo)}
                        </span>
                      )}
                      <span className="wb-stat-chip wb-chip-neutral">
                        {firearm.rpm} RPM
                      </span>
                      <span className="wb-stat-chip wb-chip-neutral">
                        {firearm.vel} m/s
                      </span>
                      {firearm.db > 0 && (
                        <span className="wb-stat-chip wb-chip-neutral">
                          {firearm.db} dB
                        </span>
                      )}
                      {firearm.dur > 0 && (
                        <span className="wb-stat-chip wb-chip-neutral">
                          Dur. {firearm.dur.toLocaleString("fr-FR")}
                        </span>
                      )}
                    </div>
                  </div>

                  {stats.mountedParts.map((mp) => {
                    const chips = getPartStatChips(mp.part);
                    const vendor = formatPartVendorTag(mp.part);
                    const mpImg = buildWikiImageUrl(wikiPath, mp.part.img);
                    return (
                      <div
                        key={mp.path.join("/")}
                        className="wb-breakdown-card"
                        onClick={() => {
                          if (!mp.welded) {
                            setSelectedSlotPathKey(mp.path.join("/"));
                            setPartQuery("");
                          }
                        }}
                      >
                        <div className="wb-breakdown-top">
                          <div className="wb-breakdown-head">
                            {mpImg && (
                              <div className="wb-breakdown-thumb-box">
                                <img
                                  src={mpImg}
                                  alt={mp.part.name}
                                  className="wb-breakdown-thumb"
                                  loading="lazy"
                                  onError={(e) => {
                                    const box = e.currentTarget.parentElement;
                                    if (box) box.style.display = "none";
                                  }}
                                />
                              </div>
                            )}
                            <div style={{ minWidth: 0 }}>
                              <span className="wb-breakdown-slot">{mp.slotLabel}</span>
                              <div className="wb-breakdown-name">
                                {getItemName(mp.part)}
                                {mp.welded && (
                                  <span className="wb-mini-badge wb-badge-muted" style={{ marginLeft: 6 }}>
                                    Intégré
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="wb-breakdown-nums">
                            <span className={vendor.isLootOnly ? "wb-text-amber" : "wb-text-green"}>
                              {vendor.label}
                            </span>
                            <span>•</span>
                            <span>{formatUsdPrice(mp.part.p)}</span>
                            <span>•</span>
                            <span>{mp.part.w.toFixed(3)} kg</span>
                          </div>
                        </div>
                        <div className="wb-chip-row" style={{ marginTop: 5 }}>
                          {chips.length > 0 ? (
                            chips.map((ch, idx) => (
                              <span
                                key={idx}
                                className={`wb-stat-chip wb-chip-${ch.tone}`}
                              >
                                {ch.label}
                              </span>
                            ))
                          ) : (
                            <span className="wb-stat-chip wb-chip-neutral">
                              Structure / Support
                            </span>
                          )}
                          {mp.part.s.dur && mp.part.s.dur > 0 && (
                            <span className="wb-stat-chip wb-chip-neutral">
                              Dur. {mp.part.s.dur.toLocaleString("fr-FR")}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {/* Optional local build notes */}
                  <div className="wb-notes-box">
                    <label className="wb-notes-label">
                      <FileText size={13} /> Notes personnelles sur ce build (sauvegardées en local)
                    </label>
                    <textarea
                      className="input wb-notes-textarea"
                      rows={2}
                      placeholder="Ex. Idéal pour Fort Narith de nuit, utiliser M855A1…"
                      value={buildNotes}
                      onChange={(e) => {
                        setBuildNotes(e.target.value);
                        setHasUnsavedChanges(true);
                      }}
                    />
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* ==================== RIGHT STATS & COST PANEL ==================== */}
      <aside className="wb-stats-panel">
        <div className="wb-stats-header">
          <div className="wb-pane-title">
            <Crosshair size={14} /> Statistiques totales
          </div>
          {previewStats && (
            <span className="tag tag-amber">Aperçu survol</span>
          )}
        </div>

        <div className="wb-stats-scroll">
          {/* Primary 4 KPI cards */}
          <div className="wb-kpi-grid">
            <div className="wb-kpi-card">
              <div className="wb-kpi-label">Précision (MOA)</div>
              <div className="wb-kpi-value">
                {stats.effectiveMoa !== null
                  ? `${stats.effectiveMoa.toFixed(2)}`
                  : "—"}
                <span className="wb-kpi-unit"> MOA</span>
                {renderDelta(
                  stats.effectiveMoa,
                  previewStats?.effectiveMoa ?? null,
                  { decimals: 2, lowerIsBetter: true },
                )}
              </div>
              <div className="wb-kpi-sub">
                Base : {stats.baseMoa !== null ? `${stats.baseMoa.toFixed(2)}` : "Canon requis"}
                {stats.totalMoaMod !== 0 && ` (${formatSignedPercent(stats.totalMoaMod)})`}
              </div>
              <div className="progress-bar" style={{ marginTop: 6 }}>
                <div
                  className="progress-fill"
                  style={{ width: `${moaBarPct}%`, background: "#38bdf8" }}
                />
              </div>
            </div>

            <div className="wb-kpi-card">
              <div className="wb-kpi-label">Contrôle du recul</div>
              <div className="wb-kpi-value">
                {formatSignedPercent(stats.recoilControl)}
                {renderDelta(
                  stats.recoilControl,
                  previewStats?.recoilControl ?? null,
                  { unit: "%" },
                )}
              </div>
              <div className="wb-kpi-sub">Plus élevé = recul plus stable</div>
              <div className="progress-bar" style={{ marginTop: 6 }}>
                <div
                  className="progress-fill full"
                  style={{ width: `${recoilBarPct}%` }}
                />
              </div>
            </div>

            <div className="wb-kpi-card">
              <div className="wb-kpi-label">Ergonomie</div>
              <div className="wb-kpi-value">
                {formatSignedPercent(stats.ergonomics)}
                {renderDelta(
                  stats.ergonomics,
                  previewStats?.ergonomics ?? null,
                  { unit: "%" },
                )}
              </div>
              <div className="wb-kpi-sub">Vitesse et stabilité de visée</div>
              <div className="progress-bar" style={{ marginTop: 6 }}>
                <div
                  className="progress-fill"
                  style={{ width: `${ergoBarPct}%` }}
                />
              </div>
            </div>

            <div className="wb-kpi-card">
              <div className="wb-kpi-label">Poids total</div>
              <div className="wb-kpi-value">
                {stats.unloadedWeight.toFixed(2)}
                <span className="wb-kpi-unit"> kg</span>
                {renderDelta(
                  stats.unloadedWeight,
                  previewStats?.unloadedWeight ?? null,
                  { decimals: 2, unit: " kg", lowerIsBetter: true },
                )}
              </div>
              <div className="wb-kpi-sub">
                {stats.ammoWeight > 0
                  ? `Chargée : ${stats.loadedWeight.toFixed(2)} kg (+${(stats.ammoWeight * 1000).toFixed(0)} g)`
                  : `Carcasse ${stats.baseWeight.toFixed(2)} + Pièces ${stats.partsWeight.toFixed(2)}`}
              </div>
            </div>
          </div>

          {/* Complete Secondary Stats Table */}
          <div className="wb-stat-section">
            <div className="wb-stat-section-title">Performances complètes</div>

            <div className="wb-stat-row">
              <span>Efficacité bouche</span>
              <span className="wb-stat-val">
                {formatSignedPercent(stats.muzzleEfficiency)}
                {renderDelta(
                  stats.muzzleEfficiency,
                  previewStats?.muzzleEfficiency ?? null,
                  { unit: "%" },
                )}
              </span>
            </div>

            <div className="wb-stat-row">
              <span>Temps de rechargement</span>
              <span className="wb-stat-val">
                <span
                  className={
                    stats.reloadSpeed < 0
                      ? "wb-text-green"
                      : stats.reloadSpeed > 0
                        ? "wb-text-red"
                        : ""
                  }
                >
                  {formatSignedPercent(stats.reloadSpeed)}
                </span>
                {renderDelta(
                  stats.reloadSpeed,
                  previewStats?.reloadSpeed ?? null,
                  { unit: "%", lowerIsBetter: true },
                )}
              </span>
            </div>

            <div className="wb-stat-row">
              <span>Endurance des bras</span>
              <span className="wb-stat-val">
                {formatSignedPercent(stats.armStamina)}
                {renderDelta(
                  stats.armStamina,
                  previewStats?.armStamina ?? null,
                  { unit: "%", lowerIsBetter: true },
                )}
              </span>
            </div>

            <div className="wb-stat-row">
              <span>Réduction sonore</span>
              <span className="wb-stat-val">
                {stats.loudnessReduction !== 0 ? (
                  <span className="wb-text-green">
                    {formatSignedPercent(stats.loudnessReduction)} (~{stats.effectiveNoiseDb} dB)
                  </span>
                ) : (
                  <span>
                    0% ({stats.baseNoiseDb > 0 ? `${stats.baseNoiseDb} dB` : "—"})
                  </span>
                )}
                {renderDelta(
                  stats.loudnessReduction,
                  previewStats?.loudnessReduction ?? null,
                  { unit: "%", lowerIsBetter: true },
                )}
              </span>
            </div>

            <div className="wb-stat-row">
              <span>Cadence de tir</span>
              <span className="wb-stat-val">
                {stats.effectiveFireRate} RPM
                {stats.fireRateMod !== 0 && (
                  <span className="wb-text-green">
                    {" "}
                    ({formatSignedPercent(stats.fireRateMod)})
                  </span>
                )}
                {renderDelta(
                  stats.effectiveFireRate,
                  previewStats?.effectiveFireRate ?? null,
                  { decimals: 0, unit: " RPM" },
                )}
              </span>
            </div>

            <div className="wb-stat-row">
              <span>Vitesse à la bouche</span>
              <span className="wb-stat-val">
                {stats.effectiveMuzzleVelocity} m/s
                {stats.speedMod !== 0 && (
                  <span
                    className={
                      stats.speedMod > 0 ? "wb-text-green" : "wb-text-red"
                    }
                  >
                    {" "}
                    ({formatSignedPercent(stats.speedMod)})
                  </span>
                )}
                {renderDelta(
                  stats.effectiveMuzzleVelocity,
                  previewStats?.effectiveMuzzleVelocity ?? null,
                  { decimals: 0, unit: " m/s" },
                )}
              </span>
            </div>

            <div className="wb-stat-row">
              <span>Capacité du chargeur</span>
              <span className="wb-stat-val">
                {stats.capacity > 0 ? `${stats.capacity} coups` : "Aucun chargeur"}
                {renderDelta(
                  stats.capacity,
                  previewStats?.capacity ?? null,
                  { decimals: 0 },
                )}
              </span>
            </div>

            <div className="wb-stat-row">
              <span>Durabilité (arme / min. pièce)</span>
              <span className="wb-stat-val">
                {stats.weaponDurability > 0
                  ? stats.weaponDurability.toLocaleString("fr-FR")
                  : "—"}
                {stats.minPartDurability !== null
                  ? ` / ${stats.minPartDurability.toLocaleString("fr-FR")}`
                  : ""}
              </span>
            </div>

            {stats.optics.length > 0 && (
              <div className="wb-stat-row" style={{ alignItems: "flex-start" }}>
                <span>Optique(s)</span>
                <div style={{ textAlign: "right" }}>
                  {stats.optics.map((op, i) => (
                    <div key={i} className="wb-stat-val" style={{ fontSize: 11 }}>
                      {op.zoomLabel}
                      {op.lens ? ` • Ø${op.lens}mm` : ""}
                      {op.nvg ? " • NVG ✓" : ""}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Selected Ammo Ballistics */}
          {stats.ammo && (
            <div className="wb-stat-section">
              <div className="wb-stat-section-title" style={{ justifyContent: "space-between" }}>
                <span>Balistique — {stats.ammo.sn}</span>
                {buildWikiImageUrl(wikiPath, stats.ammo.img) && (
                  <img
                    src={buildWikiImageUrl(wikiPath, stats.ammo.img)!}
                    alt={stats.ammo.sn}
                    className="wb-ammo-thumb"
                    loading="lazy"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = "none";
                    }}
                  />
                )}
              </div>
              <div className="wb-stat-row">
                <span>Type / Pouvoir d'arrêt</span>
                <span className="wb-stat-val">
                  {stats.ammo.ptype} • {formatStoppingPower(stats.ammo.spow)}
                </span>
              </div>
              <div className="wb-stat-row">
                <span>Arrêté par blindage</span>
                <span className="wb-stat-val wb-text-amber">
                  {formatArmorClass(stats.ammo.armor)}
                </span>
              </div>
              <div className="wb-stat-row">
                <span>Énergie cinétique</span>
                <span className="wb-stat-val">
                  {Math.round(stats.ammo.ke).toLocaleString("fr-FR")} J
                </span>
              </div>
              {stats.ammoAccMod !== 0 && stats.effectiveMoaWithAmmo !== null && (
                <div className="wb-stat-row">
                  <span>MOA avec munition</span>
                  <span className="wb-stat-val wb-text-blue">
                    {stats.effectiveMoaWithAmmo.toFixed(2)} MOA (
                    {formatSignedPercent(stats.ammoAccMod)})
                  </span>
                </div>
              )}
              {stats.ammoMagCost > 0 && (
                <div className="wb-stat-row">
                  <span>Coût 1 chargeur plein</span>
                  <span className="wb-stat-val">
                    {formatUsdPrice(stats.ammoMagCost)}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Total Cost & Vendor Requirements */}
          <div className="wb-stat-section">
            <div className="wb-stat-section-title">
              <Package size={13} /> Coût total & Marchands
            </div>
            <div className="wb-cost-total-row">
              <div>
                <div className="wb-cost-big">
                  {formatUsdPrice(stats.totalPrice)}
                  {renderDelta(
                    stats.totalPrice,
                    previewStats?.totalPrice ?? null,
                    { decimals: 0, prefix: "$", lowerIsBetter: true },
                  )}
                </div>
                <div className="wb-kpi-sub">
                  Revente estimée : {formatUsdPrice(stats.totalSellValue)}
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div className="wb-stat-val wb-text-green">
                  {formatUsdPrice(stats.vendorBuyablePrice)}
                </div>
                <div className="wb-kpi-sub">chez les marchands</div>
              </div>
            </div>

            {stats.vendorRequirements.length > 0 && (
              <div className="wb-vendor-list">
                {stats.vendorRequirements.map((vr) => (
                  <div key={vr.vendor} className="wb-vendor-row">
                    <div>
                      <strong>{vr.vendor}</strong>{" "}
                      <span className="tag tag-blue">Rang {vr.maxRank}</span>
                      <span className="wb-vendor-count">
                        {" "}
                        ({vr.itemCount} pièce{vr.itemCount > 1 ? "s" : ""})
                      </span>
                    </div>
                    <span className="wb-stat-val">
                      {formatUsdPrice(vr.totalCost)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {stats.lootOnlyItems.length > 0 && (
              <div className="wb-loot-box">
                <div className="wb-loot-title">
                  Butin uniquement ({stats.lootOnlyItems.length}) :
                </div>
                <div className="wb-loot-items">
                  {stats.lootOnlyItems.map((it, idx) => (
                    <span key={idx} className="wb-mini-badge wb-badge-loot">
                      {it.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="wb-data-footnote">
            Base GZW v{WEAPON_DATASET.version} • {FIREARMS.length} armes •{" "}
            {WEAPON_DATASET.parts.length} accessoires • 100% hors-ligne
          </div>
        </div>
      </aside>

      {/* ==================== SHARE / IMPORT MODAL ==================== */}
      {shareModalOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setShareModalOpen(false)}
        >
          <div
            className="modal-card"
            style={{ maxWidth: 640 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Share2 size={18} color="#f59e0b" />
                <h2 style={{ margin: 0, fontSize: 16 }}>
                  Partager / Importer un build (sans serveur)
                </h2>
              </div>
              <button
                className="btn btn-sm"
                onClick={() => setShareModalOpen(false)}
              >
                <X size={14} /> Fermer
              </button>
            </div>

            <div className="modal-body">
              {/* Export Section */}
              <div className="card" style={{ marginBottom: 14 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 8,
                  }}
                >
                  <strong style={{ fontSize: 13 }}>
                    Exporter le build actuel : {buildName || getItemName(firearm)}
                  </strong>
                  <span className="tag tag-green">
                    {liveShareCode.length} car. • Hors-ligne
                  </span>
                </div>
                <div className="wb-code-box">{liveShareCode}</div>
                <div
                  style={{
                    display: "flex",
                    gap: 8,
                    marginTop: 10,
                    flexWrap: "wrap",
                  }}
                >
                  <button
                    className="btn btn-accent"
                    onClick={() =>
                      handleCopyShareCode(liveShareCode, "Code de partage")
                    }
                  >
                    <Copy size={14} /> Copier le code (LCW1-…)
                  </button>
                  <button
                    className="btn"
                    onClick={() =>
                      handleCopyShareCode(
                        formatBuildTextSummary(
                          buildName || getItemName(firearm),
                          stats,
                          liveShareCode,
                        ),
                        "Résumé Discord complet",
                      )
                    }
                  >
                    <FileText size={14} /> Copier résumé Discord (stats + pièces + code)
                  </button>
                </div>
                <div className="wb-kpi-sub" style={{ marginTop: 8 }}>
                  Le code contient l'arme, le nom du build, la munition et tout l'arbre
                  d'accessoires avec vérification d'intégrité — aucun serveur requis.
                </div>
              </div>

              {/* Import Section */}
              <div className="card" style={{ marginBottom: 0 }}>
                <strong style={{ fontSize: 13, display: "block", marginBottom: 8 }}>
                  Importer un code reçu d'un ami
                </strong>
                <textarea
                  className="input wb-import-textarea"
                  rows={3}
                  placeholder="Colle ici un code commençant par LCW1-…"
                  value={importInput}
                  onChange={(e) => setImportInput(e.target.value)}
                />

                {importPreview && !importPreview.ok && (
                  <div className="wb-import-error">
                    <AlertTriangle size={14} /> {importPreview.error}
                  </div>
                )}

                {importPreview && importPreview.ok && (
                  <div className="wb-import-preview">
                    <div className="wb-import-preview-title">
                      <CheckCircle2 size={15} color="#22c55e" />
                      <strong>{importPreview.decoded.name}</strong>
                      <span className="tag tag-amber">
                        {getItemName(importPreview.stats.firearm)}
                      </span>
                      <span className="tag tag-blue">
                        {importPreview.stats.mountedParts.length} accessoires
                      </span>
                    </div>
                    <div className="wb-chip-row" style={{ marginTop: 8 }}>
                      <span className="wb-stat-chip wb-chip-blue">
                        {importPreview.stats.effectiveMoa !== null
                          ? `${importPreview.stats.effectiveMoa.toFixed(2)} MOA`
                          : "MOA —"}
                      </span>
                      <span className="wb-stat-chip wb-chip-green">
                        Recul {formatSignedPercent(importPreview.stats.recoilControl)}
                      </span>
                      <span className="wb-stat-chip wb-chip-amber">
                        Ergo {formatSignedPercent(importPreview.stats.ergonomics)}
                      </span>
                      <span className="wb-stat-chip wb-chip-neutral">
                        {formatWeightKg(importPreview.stats.unloadedWeight)}
                      </span>
                      <span className="wb-stat-chip wb-chip-neutral">
                        {formatUsdPrice(importPreview.stats.totalPrice)}
                      </span>
                    </div>
                    <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                      <button
                        className="btn btn-accent"
                        onClick={() => handleImportCode(true)}
                      >
                        <Save size={14} /> Importer & Sauvegarder
                      </button>
                      <button
                        className="btn"
                        onClick={() => handleImportCode(false)}
                      >
                        <Download size={14} /> Charger sans sauvegarder
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
