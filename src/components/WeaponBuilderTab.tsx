import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BookMarked,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Crosshair,
  Download,
  ExternalLink,
  Gauge,
  ListPlus,
  Lock,
  MapPin,
  Plus,
  RotateCcw,
  Save,
  Scale,
  Search,
  Share2,
  Sparkles,
  SquarePen,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import type { CharacterProfile } from "../types";
import type { LightboxImage, ToastNotice } from "../App";
import {
  AMMO_BY_CID,
  FIREARMS,
  FIREARM_BY_CID,
  PART_BY_CID,
  WEAPON_CATEGORY_LABELS,
  WEAPON_CATEGORY_ORDER,
  buildStarterConfiguration,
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
  type WeaponBuild,
  type WeaponCategory,
  type WeaponFirearm,
  type WeaponPart,
  type WeaponSlotDef,
} from "../data/weaponBuilderEngine";
import {
  BLUEPRINT_BY_FIREARM_CID,
  WEAPON_BLUEPRINTS,
  type WeaponBlueprintDef,
} from "../data/weaponBlueprintsData";
import { normalizeSearch } from "../utils/search";
import { getGzw, getItemImageUrl } from "../utils/gzwBridge";

interface WeaponBuilderTabProps {
  activeCharacter: CharacterProfile;
  builds: WeaponBuild[];
  onSaveBuilds: (builds: WeaponBuild[]) => void;
  unlockedBlueprintIds: Set<string>;
  onToggleBlueprint: (bpId: string) => void;
  onAddTodo: (
    entries: {
      title: string;
      qty: number;
      sourceLabel?: string;
      category?: string;
    }[],
  ) => void;
  onOpenWiki: (query: string) => void;
  onOpenLightbox: (img: LightboxImage) => void;
  focusFirearmCid: number | null;
  focusBuildId: string | null;
  onClearFocus: () => void;
  onToast: (msg: string, tone?: ToastNotice["tone"]) => void;
}

interface ActiveSlotPicker {
  path: string[];
  slot: WeaponSlotDef;
  parentName: string;
  currentPartCid: number | null;
}

type PickerSort = "price_asc" | "ergo_desc" | "recoil_desc" | "moa_asc" | "name_asc";

function renderPartStatTags(part: WeaponPart) {
  const s = part.s;
  const tags: { label: string; tone: "emerald" | "crimson" | "cyan" | "neutral" }[] = [];
  if (s.moa && s.moa > 0) tags.push({ label: `${s.moa} MOA`, tone: "cyan" });
  if (s.moaMod)
    tags.push({
      label: `${formatSignedPercent(s.moaMod)} MOA`,
      tone: s.moaMod < 0 ? "emerald" : "crimson",
    });
  if (s.recoil)
    tags.push({
      label: `${formatSignedPercent(s.recoil)} Recul`,
      tone: s.recoil > 0 ? "emerald" : "crimson",
    });
  if (s.ergo)
    tags.push({
      label: `${formatSignedPercent(s.ergo)} Ergo`,
      tone: s.ergo > 0 ? "emerald" : "crimson",
    });
  if (s.muzEff)
    tags.push({
      label: `${formatSignedPercent(s.muzEff)} Bouche`,
      tone: s.muzEff > 0 ? "emerald" : "neutral",
    });
  if (s.loud)
    tags.push({
      label: `${formatSignedPercent(s.loud)} Son`,
      tone: s.loud < 0 ? "emerald" : "crimson",
    });
  if (s.reload) {
    const reloadBonus = -s.reload;
    tags.push({
      label: `${formatSignedPercent(reloadBonus)} Rechargement`,
      tone: reloadBonus > 0 ? "emerald" : "crimson",
    });
  }
  if (s.cap) tags.push({ label: `${s.cap} coups`, tone: "cyan" });
  if (s.zMin || s.zMax || s.zLvl) {
    const zoom = s.zLvl
      ? `${s.zLvl}x`
      : s.zMin && s.zMax && s.zMin !== s.zMax
        ? `${s.zMin}–${s.zMax}x`
        : `${s.zMax || s.zMin}x`;
    tags.push({ label: zoom, tone: "cyan" });
  }
  return tags;
}

export function WeaponBuilderTab({
  activeCharacter,
  builds,
  onSaveBuilds,
  unlockedBlueprintIds,
  onToggleBlueprint,
  onAddTodo,
  onOpenWiki,
  onOpenLightbox,
  focusFirearmCid,
  focusBuildId,
  onClearFocus,
  onToast,
}: WeaponBuilderTabProps) {
  const gzw = useMemo(() => getGzw(), []);
  const defaultFirearm = useMemo(
    () =>
      FIREARMS.find((f) => f.name.toLowerCase() === "m4a1") || FIREARMS[0],
    [],
  );

  const [armoryView, setArmoryView] = useState<"builder" | "blueprints">("builder");
  const [bpVendor, setBpVendor] = useState<"ALL" | WeaponBlueprintDef["vendor"]>("ALL");
  const [bpStatus, setBpStatus] = useState<"ALL" | "locked" | "unlocked">("ALL");
  const [bpQuery, setBpQuery] = useState("");

  const [leftTab, setLeftTab] = useState<"firearms" | "builds">("firearms");
  const [catFilter, setCatFilter] = useState<"ALL" | WeaponCategory>("ALL");
  const [weaponQuery, setWeaponQuery] = useState("");

  // Active workbench build state
  const [activeBuildId, setActiveBuildId] = useState<string | null>(null);
  const [firearmCid, setFirearmCid] = useState<number>(defaultFirearm.cid);
  const [buildName, setBuildName] = useState<string>(getItemName(defaultFirearm));
  const buildNameInputRef = useRef<HTMLInputElement | null>(null);
  const [rootChildren, setRootChildren] = useState<Record<string, BuildNode>>(
    () => buildStarterConfiguration(defaultFirearm.cid).rootChildren,
  );
  const [ammoCid, setAmmoCid] = useState<number | null>(
    () => buildStarterConfiguration(defaultFirearm.cid).ammoCid,
  );

  // Modals & drawers
  const [picker, setPicker] = useState<ActiveSlotPicker | null>(null);
  const [pickerQuery, setPickerQuery] = useState("");
  const [pickerSort, setPickerSort] = useState<PickerSort>("price_asc");
  const [pickerVendorOnly, setPickerVendorOnly] = useState(false);

  const [shareOpen, setShareOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importCode, setImportCode] = useState("");
  const [importError, setImportError] = useState("");

  const unlockedBpCount = useMemo(
    () => WEAPON_BLUEPRINTS.filter((bp) => unlockedBlueprintIds.has(bp.id)).length,
    [unlockedBlueprintIds],
  );

  const filteredBlueprints = useMemo(() => {
    const q = normalizeSearch(bpQuery.trim());
    return WEAPON_BLUEPRINTS.filter((bp) => {
      const unlocked = unlockedBlueprintIds.has(bp.id);
      if (bpVendor !== "ALL" && bp.vendor !== bpVendor) return false;
      if (bpStatus === "unlocked" && !unlocked) return false;
      if (bpStatus === "locked" && unlocked) return false;
      if (!q) return true;
      const fw = FIREARM_BY_CID.get(bp.firearmCid);
      const hay = normalizeSearch(
        `${bp.bookTitle} ${bp.questTitleFr} ${bp.vendor} ${bp.region} ${bp.grid || ""} ${bp.locationDetails} ${fw?.name || ""} ${fw?.nameFr || ""}`,
      );
      return hay.includes(q);
    });
  }, [bpVendor, bpStatus, bpQuery, unlockedBlueprintIds]);

  const selectFirearm = (fw: WeaponFirearm) => {
    const starter = buildStarterConfiguration(fw.cid);
    setActiveBuildId(null);
    setFirearmCid(fw.cid);
    setBuildName(getItemName(fw));
    setRootChildren(starter.rootChildren);
    setAmmoCid(starter.ammoCid);
    setPicker(null);
    setArmoryView("builder");
  };

  const loadSavedBuild = (b: WeaponBuild) => {
    if (!FIREARM_BY_CID.has(b.firearmCid)) {
      onToast("Arme introuvable pour ce build", "error");
      return;
    }
    setActiveBuildId(b.id);
    setFirearmCid(b.firearmCid);
    setBuildName(b.name);
    setRootChildren(b.rootChildren || {});
    setAmmoCid(b.ammoCid ?? null);
    setPicker(null);
    onToast(`Build « ${b.name} » chargé`);
  };

  // Focus navigation from Spotlight
  useEffect(() => {
    if (focusBuildId) {
      const found = builds.find((b) => b.id === focusBuildId);
      if (found) loadSavedBuild(found);
      onClearFocus();
      return;
    }
    if (typeof focusFirearmCid === "number") {
      const fw = FIREARM_BY_CID.get(focusFirearmCid);
      if (fw) selectFirearm(fw);
      onClearFocus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusFirearmCid, focusBuildId]);

  const firearm = FIREARM_BY_CID.get(firearmCid) || defaultFirearm;
  const stats = useMemo(
    () => computeBuildStats(firearm.cid, rootChildren, ammoCid),
    [firearm.cid, rootChildren, ammoCid],
  );
  const compatAmmo = useMemo(
    () => getCompatibleAmmo(firearm.cal),
    [firearm.cal],
  );
  const selectedAmmo = ammoCid !== null ? AMMO_BY_CID.get(ammoCid) || null : null;

  const filteredFirearms = useMemo(() => {
    const q = normalizeSearch(weaponQuery.trim());
    return FIREARMS.filter((f) => {
      if (catFilter !== "ALL" && f.cat !== catFilter) return false;
      if (!q) return true;
      const hay = normalizeSearch(
        `${f.name} ${f.nameFr || ""} ${f.mfr} ${getCaliberLabel(f.cal)}`,
      );
      return hay.includes(q);
    });
  }, [catFilter, weaponQuery]);

  const handleEquipPart = (slotPath: string[], nextPartCid: number | null) => {
    const { nextChildren, removedNames } = setPartAtPath(
      firearm,
      rootChildren,
      slotPath,
      nextPartCid,
    );
    setRootChildren(nextChildren);
    setPicker(null);
    if (removedNames.length > 0) {
      onToast(
        `Conflit résolu — retiré : ${removedNames.slice(0, 2).join(", ")}${
          removedNames.length > 2 ? ` (+${removedNames.length - 2})` : ""
        }`,
      );
    }
  };

  const handleSaveBuild = () => {
    const now = Date.now();
    const cleanName = buildName.trim() || getItemName(firearm);
    if (activeBuildId) {
      const next = builds.map((b) =>
        b.id === activeBuildId
          ? {
              ...b,
              name: cleanName,
              firearmCid: firearm.cid,
              ammoCid,
              rootChildren,
              updatedAt: now,
            }
          : b,
      );
      onSaveBuilds(next);
      onToast(`Build « ${cleanName} » mis à jour`, "success");
    } else {
      const newBuild: WeaponBuild = {
        id: `wb-${now}-${Math.random().toString(36).slice(2, 7)}`,
        name: cleanName,
        firearmCid: firearm.cid,
        ammoCid,
        rootChildren,
        characterId: activeCharacter.id,
        createdAt: now,
        updatedAt: now,
      };
      onSaveBuilds([newBuild, ...builds]);
      setActiveBuildId(newBuild.id);
      onToast(`Build « ${cleanName} » sauvegardé`, "success");
    }
  };

  const handleDeleteBuild = (id: string) => {
    onSaveBuilds(builds.filter((b) => b.id !== id));
    if (activeBuildId === id) setActiveBuildId(null);
    onToast("Build supprimé");
  };

  const handleImportSubmit = () => {
    const res = decodeBuildCode(importCode);
    if (!res.ok) {
      setImportError(res.error);
      return;
    }
    setActiveBuildId(null);
    setFirearmCid(res.firearmCid);
    setBuildName(res.name);
    setRootChildren(res.rootChildren);
    setAmmoCid(res.ammoCid);
    setImportCode("");
    setImportError("");
    setImportOpen(false);
    onToast(`Build « ${res.name} » importé`, "success");
  };

  const shareCode = useMemo(() => {
    if (!shareOpen) return "";
    try {
      return encodeBuildCode({
        name: buildName,
        firearmCid: firearm.cid,
        ammoCid,
        rootChildren,
      });
    } catch {
      return "";
    }
  }, [shareOpen, buildName, firearm.cid, ammoCid, rootChildren]);

  const discordSummary = useMemo(() => {
    if (!shareOpen || !stats || !shareCode) return "";
    return formatBuildTextSummary(buildName, stats, shareCode);
  }, [shareOpen, stats, shareCode, buildName]);

  // Picker candidate list
  const pickerCandidates = useMemo(() => {
    if (!picker || !stats) return [];
    const q = normalizeSearch(pickerQuery.trim());
    const list = picker.slot.a
      .map((cid) => PART_BY_CID.get(cid))
      .filter((p): p is WeaponPart => {
        if (!p) return false;
        if (isPartDisabledBySockets(p, stats.disabledSockets)) return false;
        if (pickerVendorOnly && p.v.length === 0) return false;
        if (!q) return true;
        return normalizeSearch(`${p.name} ${p.nameFr || ""} ${p.mfr}`).includes(q);
      });

    list.sort((a, b) => {
      if (pickerSort === "price_asc") return a.p - b.p || a.name.localeCompare(b.name);
      if (pickerSort === "ergo_desc") return (b.s.ergo || 0) - (a.s.ergo || 0);
      if (pickerSort === "recoil_desc") return (b.s.recoil || 0) - (a.s.recoil || 0);
      if (pickerSort === "moa_asc")
        return (a.s.moaMod || 0) - (b.s.moaMod || 0);
      return getItemName(a).localeCompare(getItemName(b), "fr");
    });
    return list;
  }, [picker, stats, pickerQuery, pickerSort, pickerVendorOnly]);

  // Recursive slot tree renderer
  const renderSlotNodes = (
    parentName: string,
    slots: WeaponSlotDef[],
    children: Record<string, BuildNode>,
    parentPath: string[],
    depth: number,
  ): React.ReactNode => {
    if (!stats) return null;
    const sorted = [...slots].sort(
      (a, b) => getSlotSortOrder(a) - getSlotSortOrder(b),
    );

    return sorted.map((sl) => {
      if (isSlotDisabled(sl, stats.disabledSockets)) return null;
      const path = [...parentPath, sl.s];
      const pathKey = path.join(">");
      const node = children[sl.s];
      const part = node ? PART_BY_CID.get(node.partCid) : undefined;
      const isMissingCritical = Boolean(sl.c && !part);
      const isWelded = Boolean(sl.w);
      const bestVendor = part?.v?.length
        ? [...part.v].sort((a, b) => a.r - b.r || a.p - b.p)[0]
        : null;
      const imgUrl = part ? getItemImageUrl(part.img) : null;
      const partStatTags = part ? renderPartStatTags(part) : [];

      const openSlotPicker = () => {
        if (isWelded) return;
        setPickerQuery("");
        setPicker({
          path,
          slot: sl,
          parentName,
          currentPartCid: part ? part.cid : null,
        });
      };

      return (
        <React.Fragment key={pathKey}>
          <div
            className={`slot-row ${!isWelded ? "clickable" : ""} ${
              isMissingCritical ? "missing-critical" : ""
            }`}
            style={{ marginLeft: depth * 18 }}
            onClick={openSlotPicker}
            title={
              !isWelded
                ? part
                  ? "Cliquer pour changer cet accessoire"
                  : "Cliquer pour monter un accessoire"
                : undefined
            }
          >
            <div
              className="slot-thumb"
              onClick={(e) => {
                if (imgUrl && part) {
                  e.stopPropagation();
                  onOpenLightbox({ src: imgUrl, alt: getItemName(part) });
                }
              }}
              style={{ cursor: imgUrl ? "zoom-in" : !isWelded ? "pointer" : "default" }}
            >
              {imgUrl ? (
                <img
                  src={imgUrl}
                  alt={part ? getItemName(part) : ""}
                  loading="lazy"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = "none";
                  }}
                />
              ) : (
                <Crosshair size={16} style={{ color: "var(--text-muted)", opacity: 0.45 }} />
              )}
            </div>

            <div className="slot-info">
              <div className="slot-kicker">
                <span>{getSlotLabel(sl.s)}</span>
                {sl.c && (
                  <span className={`tag ${part ? "" : "tag-crimson"}`} style={{ fontSize: 9.5 }}>
                    Critique
                  </span>
                )}
                {isWelded && (
                  <span className="tag" style={{ fontSize: 9.5 }}>
                    <Lock size={9} /> Intégré
                  </span>
                )}
                {part && (
                  <span className="mono" style={{ fontSize: 10.5 }}>
                    {bestVendor
                      ? `${bestVendor.v} R.${bestVendor.r} • ${formatUsdPrice(bestVendor.p)}`
                      : "Butin"}
                  </span>
                )}
              </div>

              <div className="slot-part-name">
                {part ? (
                  getItemName(part)
                ) : (
                  <span style={{ color: "var(--text-muted)", fontWeight: 400 }}>
                    Emplacement vide ({sl.a.length} compatible{sl.a.length > 1 ? "s" : ""})
                  </span>
                )}
              </div>

              {partStatTags.length > 0 && (
                <div className="slot-stats-inline">
                  {partStatTags.map((t) => (
                    <span
                      key={t.label}
                      className={`tag ${
                        t.tone === "emerald"
                          ? "tag-emerald"
                          : t.tone === "crimson"
                            ? "tag-crimson"
                            : t.tone === "cyan"
                              ? "tag-cyan"
                              : ""
                      } mono`}
                      style={{ fontSize: 10 }}
                    >
                      {t.label}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 5, flexShrink: 0 }}>
              {part && (
                <button
                  className="btn btn-ghost btn-icon btn-xs"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenWiki(part.wiki || part.name);
                  }}
                  title="Ouvrir dans le Wiki"
                >
                  <BookOpen size={13} />
                </button>
              )}
              {!isWelded && (
                <>
                  <button
                    className={`btn btn-xs ${part ? "" : "btn-primary"}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      openSlotPicker();
                    }}
                  >
                    {part ? "Changer" : "Monter"}
                  </button>
                  {part && (
                    <button
                      className="btn btn-ghost btn-icon btn-xs"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleEquipPart(path, null);
                      }}
                      title="Retirer cette pièce"
                    >
                      <X size={13} />
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          {part &&
            node &&
            part.slots &&
            part.slots.length > 0 &&
            renderSlotNodes(
              getItemName(part),
              part.slots,
              node.children,
              path,
              depth + 1,
            )}
        </React.Fragment>
      );
    });
  };

  const heroImg = getItemImageUrl(firearm.img);
  const activeBlueprint = BLUEPRINT_BY_FIREARM_CID.get(firearm.cid) ?? null;

  return (
    <section className="workspace">
      <header className="workspace-header">
        <div className="workspace-title-group">
          <h1 className="workspace-title">Armurerie</h1>
          <span className="workspace-subtitle">
            {FIREARMS.length} armes • {unlockedBpCount}/{WEAPON_BLUEPRINTS.length} plans débloqués
          </span>
        </div>

        <div className="workspace-actions">
          <div className="segmented">
            <button
              className={`segmented-btn ${armoryView === "builder" ? "active" : ""}`}
              onClick={() => setArmoryView("builder")}
            >
              <Crosshair size={13} />
              Constructeur
            </button>
            <button
              className={`segmented-btn ${armoryView === "blueprints" ? "active" : ""}`}
              onClick={() => setArmoryView("blueprints")}
            >
              <BookMarked size={13} style={{ color: "#f4954c" }} />
              Livres orange ({unlockedBpCount}/{WEAPON_BLUEPRINTS.length})
            </button>
          </div>

          {armoryView === "builder" && (
            <>
              <button
                className="btn btn-sm"
                onClick={() => {
                  setImportError("");
                  setImportCode("");
                  setImportOpen(true);
                }}
              >
                <Download size={13} />
                Importer code
              </button>
              <button
                className="btn btn-sm"
                onClick={() => setShareOpen(true)}
                disabled={!stats}
              >
                <Share2 size={13} />
                Partager
              </button>
              <button className="btn btn-primary btn-sm" onClick={handleSaveBuild}>
                <Save size={13} />
                {activeBuildId ? "Mettre à jour" : "Sauvegarder"}
              </button>
            </>
          )}
        </div>
      </header>

      {armoryView === "blueprints" ? (
        <div className="scroll-body">
          <div className="detail-card" style={{ marginBottom: 16 }}>
            <div className="detail-card-head">
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div className="blueprint-book-icon">
                  <BookMarked size={16} />
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>
                    Livres orange — Plans d'armes Range &amp; Rifle ({activeCharacter.name})
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    Ramasse le magazine orange sur le terrain et livre-le au marchand pour débloquer définitivement l'achat du plan d'arme (et de son chargeur) dès le Rang 1.
                  </div>
                </div>
              </div>
              <span className="tag tag-orange mono">
                {unlockedBpCount} / {WEAPON_BLUEPRINTS.length} débloqués
              </span>
            </div>
            <div className="progress-track">
              <div
                className="progress-fill emerald"
                style={{
                  width: `${Math.round((unlockedBpCount / WEAPON_BLUEPRINTS.length) * 100)}%`,
                }}
              />
            </div>
          </div>

          <div className="filter-toolbar">
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <div className="segmented">
                {(["ALL", "Gunny", "Banshee", "Artisan", "Vulture"] as const).map((v) => (
                  <button
                    key={v}
                    className={`segmented-btn ${bpVendor === v ? "active" : ""}`}
                    onClick={() => setBpVendor(v)}
                  >
                    {v === "ALL" ? "Tous les marchands" : v}
                  </button>
                ))}
              </div>

              <div className="segmented">
                <button
                  className={`segmented-btn ${bpStatus === "ALL" ? "active" : ""}`}
                  onClick={() => setBpStatus("ALL")}
                >
                  Tous
                </button>
                <button
                  className={`segmented-btn ${bpStatus === "locked" ? "active" : ""}`}
                  onClick={() => setBpStatus("locked")}
                >
                  À trouver
                </button>
                <button
                  className={`segmented-btn ${bpStatus === "unlocked" ? "active" : ""}`}
                  onClick={() => setBpStatus("unlocked")}
                >
                  Débloqués
                </button>
              </div>
            </div>

            <div className="search-box" style={{ width: 250 }}>
              <Search size={14} className="search-box-icon" />
              <input
                type="text"
                className="field-input"
                placeholder="Arme, marchand, zone..."
                value={bpQuery}
                onChange={(e) => setBpQuery(e.target.value)}
              />
              {bpQuery && (
                <button className="search-box-clear" onClick={() => setBpQuery("")}>
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          {filteredBlueprints.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">
                <BookMarked size={22} />
              </div>
              <h3>Aucun plan trouvé</h3>
              <p>Essaie un autre marchand ou réinitialise ta recherche.</p>
            </div>
          ) : (
            <div className="blueprint-grid">
              {filteredBlueprints.map((bp) => {
                const fw = FIREARM_BY_CID.get(bp.firearmCid);
                const thumb = fw ? getItemImageUrl(fw.img) : null;
                const isUnlocked = unlockedBlueprintIds.has(bp.id);

                return (
                  <div
                    key={bp.id}
                    className={`blueprint-card ${isUnlocked ? "unlocked" : ""}`}
                  >
                    <div className="blueprint-card-top">
                      <div
                        className="blueprint-thumb"
                        onClick={() => {
                          if (thumb && fw) {
                            onOpenLightbox({ src: thumb, alt: getItemName(fw) });
                          }
                        }}
                        title="Cliquer pour agrandir"
                      >
                        {thumb ? (
                          <img src={thumb} alt={fw ? getItemName(fw) : bp.bookTitle} loading="lazy" />
                        ) : (
                          <Crosshair size={18} style={{ color: "var(--text-muted)" }} />
                        )}
                      </div>

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap", marginBottom: 4 }}>
                          <span className="tag tag-orange" style={{ fontSize: 10 }}>
                            <BookMarked size={10} />
                            {bp.bookTitle}
                          </span>
                          <span className="tag" style={{ fontSize: 10 }}>
                            {bp.vendor} R.{bp.vendorRank}
                          </span>
                          {fw && (
                            <span className="tag mono" style={{ fontSize: 10 }}>
                              {getCaliberLabel(fw.cal)}
                            </span>
                          )}
                        </div>
                        <div
                          style={{
                            fontFamily: "var(--font-display)",
                            fontWeight: 700,
                            fontSize: 14.5,
                            color: "var(--text-primary)",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {fw ? getItemName(fw) : bp.questTitleFr}
                        </div>
                        <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                          Quête : {bp.questTitleFr}
                        </div>
                      </div>

                      <button
                        type="button"
                        className={`check-box ${isUnlocked ? "checked" : ""}`}
                        onClick={() => onToggleBlueprint(bp.id)}
                        title={
                          isUnlocked
                            ? "Marquer comme non débloqué"
                            : "Marquer ce plan comme débloqué"
                        }
                        aria-label={`Basculer ${bp.bookTitle}`}
                      >
                        {isUnlocked && <Check size={12} strokeWidth={3} />}
                      </button>
                    </div>

                    <div className="blueprint-card-body">
                      <div className="blueprint-loc-box">
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontWeight: 600, color: "var(--text-primary)" }}>
                            <MapPin size={12} style={{ color: "#f4954c" }} />
                            {bp.region}
                          </span>
                          {bp.grid && (
                            <span className="tag mono" style={{ fontSize: 10 }}>
                              {bp.grid}
                            </span>
                          )}
                        </div>
                        <div style={{ lineHeight: 1.45 }}>{bp.locationDetails}</div>
                      </div>

                      {bp.unlocksMag && (
                        <div style={{ fontSize: 11.5, color: "var(--emerald)" }}>
                          + Débloque aussi : <strong>{bp.unlocksMag}</strong>
                        </div>
                      )}

                      {bp.previewImages && bp.previewImages.length > 0 && (
                        <div className="blueprint-photos">
                          {bp.previewImages.map((ph) => {
                            const url = getItemImageUrl(ph.file);
                            if (!url) return null;
                            return (
                              <button
                                key={ph.file}
                                type="button"
                                className="blueprint-photo-btn"
                                onClick={() =>
                                  onOpenLightbox({
                                    src: url,
                                    alt: `${bp.bookTitle} — ${ph.label}`,
                                  })
                                }
                              >
                                <img
                                  src={url}
                                  alt={ph.label}
                                  loading="lazy"
                                  onError={(e) => {
                                    (e.currentTarget.parentElement as HTMLElement).style.display = "none";
                                  }}
                                />
                                <span>{ph.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="blueprint-card-foot">
                      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                        {fw && (
                          <button
                            className="btn btn-primary btn-xs"
                            onClick={() => selectFirearm(fw)}
                          >
                            <Crosshair size={12} />
                            Configurer
                          </button>
                        )}
                        {bp.wikiQuestPath && (
                          <button
                            className="btn btn-xs"
                            onClick={() => onOpenWiki(bp.wikiQuestPath!)}
                          >
                            <BookOpen size={12} />
                            Guide Wiki
                          </button>
                        )}
                        <button
                          className="btn btn-xs"
                          onClick={() => gzw.openExternal(bp.tacMapUrl)}
                          title="Voir sur GZW TacMap"
                        >
                          <ExternalLink size={12} />
                          TacMap
                        </button>
                      </div>

                      <button
                        className="btn btn-ghost btn-xs"
                        onClick={() =>
                          onAddTodo([
                            {
                              title: `${bp.bookTitle} (${bp.region}${bp.grid ? ` ${bp.grid}` : ""})`,
                              qty: 1,
                              sourceLabel: `Plan ${bp.vendor} R.${bp.vendorRank}`,
                              category: "Armurerie",
                            },
                          ])
                        }
                      >
                        <ListPlus size={12} />
                        To-Do
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
      <div className="armory-layout">
        {/* LEFT: Arsenal & Saved Builds */}
        <aside className="armory-col-left">
          <div style={{ padding: 10, borderBottom: "1px solid var(--border-subtle)", display: "flex", flexDirection: "column", gap: 8 }}>
            <div className="segmented" style={{ width: "100%" }}>
              <button
                className={`segmented-btn ${leftTab === "firearms" ? "active" : ""}`}
                style={{ flex: 1, justifyContent: "center" }}
                onClick={() => setLeftTab("firearms")}
              >
                Armes ({FIREARMS.length})
              </button>
              <button
                className={`segmented-btn ${leftTab === "builds" ? "active" : ""}`}
                style={{ flex: 1, justifyContent: "center" }}
                onClick={() => setLeftTab("builds")}
              >
                Builds ({builds.length})
              </button>
            </div>

            {leftTab === "firearms" && (
              <>
                <div className="search-box">
                  <Search size={13} className="search-box-icon" />
                  <input
                    type="text"
                    className="field-input"
                    placeholder="M4A1, AK-12, DDM4..."
                    value={weaponQuery}
                    onChange={(e) => setWeaponQuery(e.target.value)}
                  />
                  {weaponQuery && (
                    <button
                      className="search-box-clear"
                      onClick={() => setWeaponQuery("")}
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
                <select
                  className="field-select"
                  style={{ width: "100%" }}
                  value={catFilter}
                  onChange={(e) =>
                    setCatFilter(e.target.value as "ALL" | WeaponCategory)
                  }
                  aria-label="Filtrer par catégorie d'arme"
                >
                  <option value="ALL">
                    Toutes les catégories ({FIREARMS.length})
                  </option>
                  {WEAPON_CATEGORY_ORDER.map((cat) => {
                    const count = FIREARMS.filter((f) => f.cat === cat).length;
                    return (
                      <option key={cat} value={cat}>
                        {WEAPON_CATEGORY_LABELS[cat]} ({count})
                      </option>
                    );
                  })}
                </select>
              </>
            )}
          </div>

          <div className="weapon-list-scroll">
            {leftTab === "firearms" ? (
              filteredFirearms.map((fw) => {
                const thumb = getItemImageUrl(fw.img);
                const isSelected = fw.cid === firearm.cid && !activeBuildId;
                return (
                  <button
                    key={fw.cid}
                    className={`weapon-row-btn ${isSelected ? "active" : ""}`}
                    onClick={() => selectFirearm(fw)}
                  >
                    <div className="weapon-row-thumb">
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={getItemName(fw)}
                          loading="lazy"
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).style.display = "none";
                          }}
                        />
                      ) : (
                        <Crosshair size={14} style={{ color: "var(--text-muted)" }} />
                      )}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 600,
                          fontSize: 12.5,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {getItemName(fw)}
                      </div>
                      <div
                        className="mono"
                        style={{ fontSize: 10.5, color: "var(--text-muted)" }}
                      >
                        {getCaliberLabel(fw.cal)}
                      </div>
                    </div>
                  </button>
                );
              })
            ) : builds.length === 0 ? (
              <div className="empty-state" style={{ padding: "32px 12px" }}>
                <p>Aucun build sauvegardé. Configure une arme et clique sur Sauvegarder.</p>
              </div>
            ) : (
              builds.map((b) => {
                const fw = FIREARM_BY_CID.get(b.firearmCid);
                const thumb = fw ? getItemImageUrl(fw.img) : null;
                const isSelected = activeBuildId === b.id;
                return (
                  <div
                    key={b.id}
                    className={`weapon-row-btn ${isSelected ? "active" : ""}`}
                    style={{ cursor: "pointer" }}
                    onClick={() => loadSavedBuild(b)}
                  >
                    <div className="weapon-row-thumb">
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={fw ? getItemName(fw) : b.name}
                          loading="lazy"
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).style.display = "none";
                          }}
                        />
                      ) : (
                        <Crosshair size={14} style={{ color: "var(--text-muted)" }} />
                      )}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 600,
                          fontSize: 12.5,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {b.name}
                      </div>
                      <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                        {fw ? getItemName(fw) : "Arme"}
                      </div>
                    </div>
                    <button
                      className="btn btn-ghost btn-icon btn-xs"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteBuild(b.id);
                      }}
                      title="Supprimer ce build"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* CENTER: Hero + Ammo + Modular Slot Tree */}
        <div className="armory-col-center">
          <div className="weapon-hero">
            <div className="weapon-hero-top">
              <div
                className="weapon-hero-visual"
                onClick={() => {
                  if (heroImg) {
                    onOpenLightbox({ src: heroImg, alt: getItemName(firearm) });
                  }
                }}
              >
                {heroImg ? (
                  <img src={heroImg} alt={getItemName(firearm)} />
                ) : (
                  <Crosshair size={32} style={{ color: "var(--text-muted)" }} />
                )}
              </div>

              <div className="weapon-hero-info">
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  <span className="tag tag-accent">{getCaliberLabel(firearm.cal)}</span>
                  <span className="tag">{getFireModeLabel(firearm)}</span>
                  <span className="tag">{firearm.mfr}</span>
                  {stats &&
                    (stats.isOperational ? (
                      <span className="tag tag-emerald">
                        <CheckCircle2 size={11} /> Opérationnelle
                      </span>
                    ) : (
                      <span className="tag tag-crimson">
                        <AlertTriangle size={11} />{" "}
                        {stats.missingCriticalSlots.length} pièce(s) critique(s)
                      </span>
                    ))}
                </div>

                <div className="weapon-name-field">
                  <input
                    ref={buildNameInputRef}
                    type="text"
                    className="weapon-name-input"
                    value={buildName}
                    onChange={(e) => setBuildName(e.target.value)}
                    aria-label="Nom du build"
                    placeholder="Nom de la configuration..."
                  />
                  <button
                    type="button"
                    className="weapon-name-edit-btn"
                    onClick={() => {
                      buildNameInputRef.current?.focus();
                      buildNameInputRef.current?.select();
                    }}
                    title="Renommer le build"
                    aria-label="Renommer le build"
                  >
                    <SquarePen size={15} />
                  </button>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  <button
                    className="btn btn-xs"
                    onClick={() => {
                      const starter = buildStarterConfiguration(firearm.cid);
                      setRootChildren(starter.rootChildren);
                      setAmmoCid(starter.ammoCid);
                      onToast("Configuration d'usine appliquée");
                    }}
                  >
                    <Sparkles size={12} />
                    Config. d'usine
                  </button>
                  <button
                    className="btn btn-xs"
                    onClick={() => {
                      setRootChildren({});
                      onToast("Accessoires retirés");
                    }}
                  >
                    <RotateCcw size={12} />
                    Vider
                  </button>
                  <button
                    className="btn btn-xs"
                    onClick={() => onOpenWiki(firearm.wiki || firearm.name)}
                  >
                    <BookOpen size={12} />
                    Fiche Wiki
                  </button>
                  {stats && (
                    <button
                      className="btn btn-xs"
                      onClick={() =>
                        onAddTodo([
                          {
                            title: getItemName(firearm),
                            qty: 1,
                            sourceLabel: buildName,
                            category: "Armurerie",
                          },
                          ...stats.mountedParts
                            .filter((mp) => !mp.welded)
                            .map((mp) => ({
                              title: getItemName(mp.part),
                              qty: 1,
                              sourceLabel: buildName,
                              category: "Armurerie",
                            })),
                        ])
                      }
                    >
                      <ListPlus size={12} />
                      Pièces → To-Do
                    </button>
                  )}
                </div>
              </div>
            </div>

            {activeBlueprint && (
              <div
                className={`blueprint-callout ${
                  unlockedBlueprintIds.has(activeBlueprint.id) ? "unlocked" : ""
                }`}
              >
                <div className="blueprint-callout-main">
                  <div className="blueprint-book-icon">
                    <BookMarked size={15} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                      <strong style={{ fontSize: 12.5 }}>
                        Livre orange : {activeBlueprint.bookTitle}
                      </strong>
                      <span className="tag tag-orange" style={{ fontSize: 10 }}>
                        {activeBlueprint.vendor} R.{activeBlueprint.vendorRank}
                      </span>
                      <span className="tag" style={{ fontSize: 10 }}>
                        <MapPin size={10} /> {activeBlueprint.region}
                        {activeBlueprint.grid ? ` (${activeBlueprint.grid})` : ""}
                      </span>
                    </div>
                    <div style={{ fontSize: 11.5, color: "var(--text-secondary)", marginTop: 2 }}>
                      {activeBlueprint.locationDetails}
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  <button
                    className={`btn btn-xs ${
                      unlockedBlueprintIds.has(activeBlueprint.id)
                        ? "btn-emerald"
                        : ""
                    }`}
                    onClick={() => onToggleBlueprint(activeBlueprint.id)}
                  >
                    <Check size={12} />
                    {unlockedBlueprintIds.has(activeBlueprint.id)
                      ? "Plan débloqué"
                      : "Marquer débloqué"}
                  </button>
                  {activeBlueprint.wikiQuestPath && (
                    <button
                      className="btn btn-xs"
                      onClick={() => onOpenWiki(activeBlueprint.wikiQuestPath!)}
                    >
                      <BookOpen size={12} />
                      Guide
                    </button>
                  )}
                  <button
                    className="btn btn-xs"
                    onClick={() => setArmoryView("blueprints")}
                  >
                    Tous les livres
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Ammo Selection Strip */}
          {compatAmmo.length > 0 && (
            <div className="ammo-strip">
              <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                {selectedAmmo?.img && (
                  <div
                    className="slot-thumb"
                    style={{ width: 42, height: 36 }}
                    onClick={() => {
                      const u = getItemImageUrl(selectedAmmo.img);
                      if (u) onOpenLightbox({ src: u, alt: getItemName(selectedAmmo) });
                    }}
                  >
                    <img
                      src={getItemImageUrl(selectedAmmo.img) || ""}
                      alt={getItemName(selectedAmmo)}
                    />
                  </div>
                )}
                <div>
                  <div style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 600 }}>
                    MUNITION ({getCaliberLabel(firearm.cal)})
                  </div>
                  <select
                    className="field-select"
                    style={{ marginTop: 3, height: 30, minWidth: 220 }}
                    value={ammoCid ?? ""}
                    onChange={(e) =>
                      setAmmoCid(e.target.value ? Number(e.target.value) : null)
                    }
                  >
                    <option value="">Aucune munition sélectionnée</option>
                    {compatAmmo.map((a) => (
                      <option key={a.cid} value={a.cid}>
                        {getItemName(a)} — {formatArmorClass(a.armor)} ({a.vel} m/s)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {selectedAmmo && (
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <span className="tag tag-cyan mono">
                    Arrêté : {formatArmorClass(selectedAmmo.armor)}
                  </span>
                  <span className="tag mono">{selectedAmmo.vel} m/s</span>
                  <span className="tag">
                    Pouvoir : {formatStoppingPower(selectedAmmo.spow)}
                  </span>
                  {stats && stats.ammoMagCost > 0 && (
                    <span className="tag tag-accent mono">
                      Chargeur : {formatUsdPrice(stats.ammoMagCost)}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Modular Attachment Slot Tree */}
          <div className="slot-tree">
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 4,
              }}
            >
              <span
                style={{
                  fontSize: 11.5,
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.08em",
                  color: "var(--text-muted)",
                }}
              >
                Arbre de montage ({stats?.mountedParts.length || 0} pièces montées)
              </span>
            </div>

            {renderSlotNodes(getItemName(firearm), firearm.slots, rootChildren, [], 0)}
          </div>
        </div>

        {/* RIGHT: Live Telemetry & Economics */}
        <aside className="armory-col-right">
          {stats && (
            <>
              <div className="telemetry-block">
                <h3 className="telemetry-block-title">
                  <span>Balistique & Contrôle</span>
                  <Gauge size={13} />
                </h3>

                <div className="stat-grid-2">
                  <div className="stat-tile">
                    <span className="stat-tile-label">Précision (MOA)</span>
                    <span className="stat-tile-val" style={{ color: "var(--accent)" }}>
                      {stats.effectiveMoaWithAmmo !== null
                        ? `${stats.effectiveMoaWithAmmo.toFixed(2)}`
                        : "—"}
                    </span>
                  </div>
                  <div className="stat-tile">
                    <span className="stat-tile-label">Contrôle recul</span>
                    <span className="stat-tile-val">
                      {formatSignedPercent(stats.recoilControl)}
                    </span>
                  </div>
                  <div className="stat-tile">
                    <span className="stat-tile-label">Ergonomie</span>
                    <span className="stat-tile-val">
                      {formatSignedPercent(stats.ergonomics)}
                    </span>
                  </div>
                  <div className="stat-tile">
                    <span className="stat-tile-label">Effic. bouche</span>
                    <span className="stat-tile-val">
                      {formatSignedPercent(stats.muzzleEfficiency)}
                    </span>
                  </div>
                </div>

                <div className="stat-bar-row">
                  <div className="stat-bar-head">
                    <span>Cadence / Vélocité</span>
                    <strong>
                      {stats.effectiveFireRate} RPM • {stats.effectiveMuzzleVelocity} m/s
                    </strong>
                  </div>
                </div>

                <div className="stat-bar-row">
                  <div className="stat-bar-head">
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                      <Volume2 size={12} /> Réduction sonore
                    </span>
                    <strong
                      style={
                        stats.loudnessReduction < 0
                          ? { color: "var(--emerald)" }
                          : undefined
                      }
                    >
                      {formatSignedPercent(stats.loudnessReduction)}
                    </strong>
                  </div>
                  <div className="progress-track">
                    <div
                      className={`progress-fill ${
                        stats.loudnessReduction < 0 ? "emerald" : "cyan"
                      }`}
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round((Math.max(0, -stats.loudnessReduction) / 60) * 100),
                        )}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="stat-bar-row">
                  <div className="stat-bar-head">
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                      <Scale size={12} /> Poids (vide / chargé)
                    </span>
                    <strong>
                      {formatWeightKg(stats.unloadedWeight)} /{" "}
                      {formatWeightKg(stats.loadedWeight)}
                    </strong>
                  </div>
                  <div className="stat-bar-head">
                    <span>Capacité chargeur</span>
                    <strong>{stats.capacity > 0 ? `${stats.capacity} coups` : "—"}</strong>
                  </div>
                  {stats.reloadSpeed !== 0 && (
                    <div className="stat-bar-head">
                      <span>Vitesse de rechargement</span>
                      <strong
                        style={{
                          color:
                            -stats.reloadSpeed > 0
                              ? "var(--emerald)"
                              : "var(--crimson)",
                        }}
                      >
                        {formatSignedPercent(-stats.reloadSpeed)}
                      </strong>
                    </div>
                  )}
                </div>
              </div>

              {stats.optics.length > 0 && (
                <div className="telemetry-block">
                  <h3 className="telemetry-block-title">Optiques montées</h3>
                  {stats.optics.map((o, idx) => (
                    <div
                      key={`${o.name}-${idx}`}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 8,
                        fontSize: 12,
                      }}
                    >
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {o.name}
                      </span>
                      <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                        <span className="tag tag-cyan mono">{o.zoomLabel}</span>
                        {o.nvg && <span className="tag tag-emerald">NVG</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="telemetry-block">
                <h3 className="telemetry-block-title">
                  <span>Coût & Marchands</span>
                  <span className="mono" style={{ color: "var(--emerald)", fontSize: 13 }}>
                    {formatUsdPrice(
                      activeBlueprint?.blueprintPrice ?? stats.totalPrice,
                    )}
                  </span>
                </h3>

                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--text-muted)" }}>
                  <span>Valeur de revente</span>
                  <span className="mono">{formatUsdPrice(stats.totalSellValue)}</span>
                </div>

                {stats.vendorRequirements.map((v) => {
                  const isBlueprintVendor =
                    Boolean(activeBlueprint?.blueprintPrice) &&
                    v.vendor === activeBlueprint?.vendor;
                  return (
                    <div
                      key={v.vendor}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "6px 8px",
                        borderRadius: "var(--radius-xs)",
                        background: "var(--bg-inset)",
                        fontSize: 12,
                      }}
                    >
                      <span>
                        <strong>{v.vendor}</strong>{" "}
                        <span className="tag" style={{ fontSize: 10 }}>
                          Rang {v.maxRank}
                        </span>
                      </span>
                      <span className="mono" style={{ color: "var(--text-secondary)" }}>
                        {isBlueprintVendor
                          ? `${formatUsdPrice(activeBlueprint!.blueprintPrice!)} (Plan)`
                          : `${formatUsdPrice(v.totalCost)} (${v.itemCount})`}
                      </span>
                    </div>
                  );
                })}

                {stats.lootOnlyItems.length > 0 && (
                  <div style={{ fontSize: 11.5, color: "var(--ochre)" }}>
                    {stats.lootOnlyItems.length} pièce(s) butin uniquement :{" "}
                    {stats.lootOnlyItems.map((i) => i.name).join(", ")}
                  </div>
                )}
              </div>
            </>
          )}
        </aside>
      </div>
      )}

      {/* Part Picker Modal */}
      {picker && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setPicker(null);
          }}
        >
          <div className="modal-dialog wide" role="dialog" aria-modal="true">
            <div className="modal-header">
              <div>
                <h2 className="modal-title">{getSlotLabel(picker.slot.s)}</h2>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  Sur {picker.parentName} • {pickerCandidates.length} accessoire(s) compatible(s)
                </div>
              </div>
              <button
                className="btn btn-ghost btn-icon btn-sm"
                onClick={() => setPicker(null)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="modal-body">
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <div className="search-box" style={{ flex: 1, minWidth: 200 }}>
                  <Search size={14} className="search-box-icon" />
                  <input
                    type="text"
                    className="field-input"
                    placeholder="Filtrer les accessoires..."
                    value={pickerQuery}
                    onChange={(e) => setPickerQuery(e.target.value)}
                    autoFocus
                  />
                </div>
                <select
                  className="field-select"
                  value={pickerSort}
                  onChange={(e) => setPickerSort(e.target.value as PickerSort)}
                >
                  <option value="price_asc">Prix ↑</option>
                  <option value="recoil_desc">Recul ↓</option>
                  <option value="ergo_desc">Ergonomie ↓</option>
                  <option value="moa_asc">Précision MOA ↑</option>
                  <option value="name_asc">Nom A–Z</option>
                </select>
                <button
                  className={`chip ${pickerVendorOnly ? "active" : ""}`}
                  onClick={() => setPickerVendorOnly((v) => !v)}
                >
                  Marchands uniquement
                </button>
              </div>

              <div className="picker-grid">
                {pickerCandidates.map((p) => {
                  const isEq = picker.currentPartCid === p.cid;
                  const imgUrl = getItemImageUrl(p.img);
                  const bestV = p.v.length
                    ? [...p.v].sort((a, b) => a.r - b.r || a.p - b.p)[0]
                    : null;
                  const sTags = renderPartStatTags(p);

                  return (
                    <button
                      key={p.cid}
                      className={`part-pick-card ${isEq ? "equipped" : ""}`}
                      onClick={() => handleEquipPart(picker.path, p.cid)}
                    >
                      <div className="part-pick-top">
                        <div className="part-pick-img">
                          {imgUrl ? (
                            <img
                              src={imgUrl}
                              alt={getItemName(p)}
                              loading="lazy"
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).style.display =
                                  "none";
                              }}
                            />
                          ) : (
                            <Plus size={16} style={{ color: "var(--text-muted)" }} />
                          )}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div
                            style={{
                              fontWeight: 600,
                              fontSize: 12.5,
                              color: "var(--text-primary)",
                              lineHeight: 1.25,
                            }}
                          >
                            {getItemName(p)}
                          </div>
                          <div
                            className="mono"
                            style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}
                          >
                            {bestV
                              ? `${bestV.v} R.${bestV.r} • ${formatUsdPrice(bestV.p)}`
                              : `Butin (~${formatUsdPrice(p.p)})`}
                          </div>
                        </div>
                        {isEq && <Check size={15} style={{ color: "var(--emerald)" }} />}
                      </div>

                      {sTags.length > 0 && (
                        <div className="slot-stats-inline">
                          {sTags.map((t) => (
                            <span
                              key={t.label}
                              className={`tag ${
                                t.tone === "emerald"
                                  ? "tag-emerald"
                                  : t.tone === "crimson"
                                    ? "tag-crimson"
                                    : t.tone === "cyan"
                                      ? "tag-cyan"
                                      : ""
                              } mono`}
                              style={{ fontSize: 10 }}
                            >
                              {t.label}
                            </span>
                          ))}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Share Build Modal */}
      {shareOpen && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShareOpen(false);
          }}
        >
          <div className="modal-dialog" role="dialog" aria-modal="true">
            <div className="modal-header">
              <h2 className="modal-title">Partager le build — {buildName}</h2>
              <button
                className="btn btn-ghost btn-icon btn-sm"
                onClick={() => setShareOpen(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="modal-body">
              <div className="settings-card">
                <div style={{ fontSize: 12, fontWeight: 600 }}>
                  Code hors-ligne Lamang Companion
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    type="text"
                    className="field-input mono"
                    style={{ flex: 1, fontSize: 12 }}
                    readOnly
                    value={shareCode}
                  />
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      gzw.copyText(shareCode);
                      onToast("Code LCW1 copié", "success");
                    }}
                  >
                    <Copy size={13} />
                    Copier
                  </button>
                </div>
              </div>

              <div className="settings-card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 12, fontWeight: 600 }}>
                    Résumé Markdown (Discord)
                  </span>
                  <button
                    className="btn btn-sm"
                    onClick={() => {
                      gzw.copyText(discordSummary);
                      onToast("Résumé Discord copié", "success");
                    }}
                  >
                    <Copy size={13} />
                    Copier le résumé
                  </button>
                </div>
                <textarea
                  readOnly
                  className="field-input mono"
                  style={{ height: 180, padding: 10, fontSize: 11.5, resize: "vertical" }}
                  value={discordSummary}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Import Build Modal */}
      {importOpen && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setImportOpen(false);
          }}
        >
          <div className="modal-dialog" role="dialog" aria-modal="true">
            <div className="modal-header">
              <h2 className="modal-title">Importer un code de build</h2>
              <button
                className="btn btn-ghost btn-icon btn-sm"
                onClick={() => setImportOpen(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="modal-body">
              <input
                type="text"
                className="field-input mono"
                placeholder="Colle un code commençant par LCW1-..."
                value={importCode}
                onChange={(e) => {
                  setImportCode(e.target.value);
                  setImportError("");
                }}
                autoFocus
              />
              {importError && (
                <div style={{ color: "var(--crimson)", fontSize: 12.5 }}>
                  {importError}
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button className="btn btn-sm" onClick={() => setImportOpen(false)}>
                Annuler
              </button>
              <button className="btn btn-primary btn-sm" onClick={handleImportSubmit}>
                Importer
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
