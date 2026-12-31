import rawDataset from "./weaponBuilderData.json";

export interface VendorOffer {
  /** Vendor name (Gunny, Turncoat, Artisan, Banshee, ...) */
  v: string;
  /** Required vendor rank (1-4) */
  r: number;
  /** Buy price in USD */
  p: number;
}

export interface WeaponSlotDef {
  /** Game socket key (e.g. Barrel_F, Muzzle_F) */
  s: string;
  /** Accepted part CIDs */
  a: number[];
  /** Critical for weapon operation (1 = true) */
  c?: 1;
  /** Welded / integral part (1 = true) */
  w?: 1;
  /** Socket compatibility type tags */
  t?: string[];
}

export interface WeaponPartStats {
  /** Base dispersion in MOA (barrels) */
  moa?: number;
  /** Accuracy / dispersion modifier % (negative = tighter MOA = better) */
  moaMod?: number;
  /** Ergonomics / manipulation modifier % (positive = better) */
  ergo?: number;
  /** Recoil control % (positive = better) */
  recoil?: number;
  /** Arm stamina drain modifier % */
  armStam?: number;
  /** Muzzle device efficiency % (positive = better) */
  muzEff?: number;
  /** Loudness reduction % (negative = quieter) */
  loud?: number;
  /** Reload time modifier % (negative = faster) */
  reload?: number;
  /** Muzzle velocity modifier % (positive = faster) */
  velMod?: number;
  /** Fire rate modifier % (positive = faster RPM) */
  rpmMod?: number;
  /** Magazine capacity in rounds */
  cap?: number;
  /** Default ammo ID */
  defAmmo?: string;
  /** Minimum optical zoom */
  zMin?: number;
  /** Maximum optical zoom */
  zMax?: number;
  /** Fixed magnification (magnifiers) */
  zLvl?: number;
  /** Objective lens diameter (mm) */
  lens?: number;
  /** Night vision compatible (1 = yes) */
  nvg?: 1;
  /** Number of selectable reticles */
  ret?: number;
  /** Max shots durability */
  dur?: number;
}

export type WeaponCategory =
  | "AssaultRifle"
  | "Rifle"
  | "SMG"
  | "Shotgun"
  | "Pistol"
  | "Other";

export type PartCategory =
  | "barrel"
  | "charging_handle"
  | "optic"
  | "foregrip"
  | "handguard"
  | "magazine"
  | "mount"
  | "muzzle"
  | "other"
  | "pistol_grip"
  | "receiver"
  | "sight"
  | "stock"
  | "suppressor"
  | "tactical";

export interface WeaponFirearm {
  cid: number;
  id: string;
  name: string;
  nameFr?: string;
  cat: WeaponCategory;
  mfr: string;
  cal: string;
  fm: number;
  mech: string;
  w: number;
  grid: string;
  p: number;
  sp: number;
  tier: number;
  v: VendorOffer[];
  moa: number;
  ergo: number;
  rpm: number;
  vel: number;
  db: number;
  dur: number;
  slots: WeaponSlotDef[];
  dis?: string[];
  img?: string;
  wiki?: string;
}

export interface WeaponPart {
  cid: number;
  id: string;
  name: string;
  nameFr?: string;
  sn?: string;
  cat: PartCategory;
  mfr: string;
  w: number;
  grid: string;
  p: number;
  sp: number;
  tier: number;
  v: VendorOffer[];
  s: WeaponPartStats;
  cal?: string[];
  slots?: WeaponSlotDef[];
  dis?: string[];
  own?: string[];
  img?: string;
  wiki?: string;
}

export interface WeaponAmmo {
  cid: number;
  id: string;
  name: string;
  nameFr?: string;
  sn: string;
  cal: string;
  w: number;
  p: number;
  tier: number;
  v: VendorOffer[];
  vel: number;
  ke: number;
  spow: string;
  ptype: string;
  armor: string;
  stack: number;
  accMod?: number;
  durMod?: number;
  img?: string;
}

export interface WeaponDataset {
  version: string;
  firearms: WeaponFirearm[];
  parts: WeaponPart[];
  ammo: WeaponAmmo[];
}

export interface BuildNode {
  partCid: number;
  children: Record<string, BuildNode>;
}

export interface WeaponBuild {
  id: string;
  name: string;
  firearmCid: number;
  ammoCid: number | null;
  rootChildren: Record<string, BuildNode>;
  notes?: string;
  characterId?: string;
  createdAt: number;
  updatedAt: number;
}

export const WEAPON_DATASET = rawDataset as unknown as WeaponDataset;
export const FIREARMS = WEAPON_DATASET.firearms;
export const PARTS = WEAPON_DATASET.parts;
export const AMMOS = WEAPON_DATASET.ammo;

export const FIREARM_BY_CID = new Map<number, WeaponFirearm>(
  FIREARMS.map((f) => [f.cid, f]),
);
export const FIREARM_BY_ID = new Map<string, WeaponFirearm>(
  FIREARMS.map((f) => [f.id, f]),
);
export const PART_BY_CID = new Map<number, WeaponPart>(
  PARTS.map((p) => [p.cid, p]),
);
export const PART_BY_ID = new Map<string, WeaponPart>(
  PARTS.map((p) => [p.id, p]),
);
export const AMMO_BY_CID = new Map<number, WeaponAmmo>(
  AMMOS.map((a) => [a.cid, a]),
);
export const AMMO_BY_ID = new Map<string, WeaponAmmo>(
  AMMOS.map((a) => [a.id, a]),
);

export const WEAPON_CATEGORY_LABELS: Record<WeaponCategory, string> = {
  AssaultRifle: "Fusils d'assaut",
  Rifle: "Fusils / DMR / Snipers",
  SMG: "Pistolets-mitrailleurs",
  Shotgun: "Fusils à pompe",
  Pistol: "Pistolets",
  Other: "Autres",
};

export const WEAPON_CATEGORY_ORDER: WeaponCategory[] = [
  "AssaultRifle",
  "Rifle",
  "SMG",
  "Shotgun",
  "Pistol",
];

export const PART_CATEGORY_LABELS: Record<PartCategory, string> = {
  receiver: "Boîtier / Culasse",
  barrel: "Canon",
  handguard: "Garde-main",
  stock: "Crosse / Tube tampon",
  pistol_grip: "Poignée pistolet",
  foregrip: "Poignée avant",
  charging_handle: "Levier d'armement",
  magazine: "Chargeur",
  muzzle: "Frein / Cache-flamme",
  suppressor: "Silencieux",
  sight: "Viseur / Optique",
  optic: "Optique",
  mount: "Montage / Rail",
  tactical: "Tactique (Laser / Lampe)",
  other: "Pièce interne / Gaz",
};

export const CALIBER_LABELS: Record<string, string> = {
  "556x45": "5.56×45mm NATO",
  "545x39": "5.45×39mm",
  "762x39": "7.62×39mm",
  "762x51": "7.62×51mm NATO",
  "762x54R": "7.62×54mm R",
  "300AAC": ".300 AAC Blackout",
  "12Gauge": "Calibre 12",
  "9x19": "9×19mm",
  "45ACP": ".45 ACP",
  "46x30": "4.6×30mm",
  "762x25": "7.62×25mm",
  "765Browning": "7.65mm Browning",
  "222Rem": ".222 Remington",
};

export const ARMOR_CLASS_LABELS: Record<string, string> = {
  None: "Aucun",
  Nij1: "NIJ I",
  Nij1p: "NIJ I+",
  Nij1pp: "NIJ I++",
  Nij2A: "NIJ IIA",
  Nij2: "NIJ II",
  Nij2p: "NIJ II+",
  Nij3A: "NIJ IIIA",
  Nij3Ap: "NIJ IIIA+",
  Nij3APlus: "NIJ IIIA+",
  Nij3: "NIJ III",
  Nij3p: "NIJ III+",
  Nij3Plus: "NIJ III+",
  Nij3pp: "NIJ III++",
  Nij3PlusPlus: "NIJ III++",
  Nij4: "NIJ IV",
  Nij4Ap: "NIJ IVA+",
  Nij4pp: "NIJ IV++",
};

const ARMOR_CLASS_ORDER: Record<string, number> = {
  None: 0,
  Nij1: 1,
  Nij1p: 2,
  Nij1pp: 3,
  Nij2A: 4,
  Nij2: 5,
  Nij2p: 6,
  Nij3A: 7,
  Nij3Ap: 8,
  Nij3APlus: 8,
  Nij3: 9,
  Nij3p: 10,
  Nij3Plus: 10,
  Nij3pp: 11,
  Nij3PlusPlus: 11,
  Nij4: 12,
  Nij4Ap: 13,
  Nij4pp: 14,
};

export const STOPPING_POWER_LABELS: Record<string, string> = {
  Low: "Faible",
  Moderate: "Modéré",
  Substantial: "Important",
  High: "Élevé",
  VeryHigh: "Très élevé",
  Extreme: "Extrême",
};

export const SLOT_LABELS: Record<string, string> = {
  Receiver_F: "Boîtier supérieur / Capot",
  Slide_F: "Culasse (Slide)",
  Barrel_F: "Canon",
  GasBlock_F: "Bloc d'emprunt de gaz",
  Gastube_F: "Tube de gaz",
  Handguard_F: "Garde-main",
  HandGuard_F: "Garde-main",
  Stock_F: "Crosse / Tube tampon",
  PistolGrip_F: "Poignée pistolet",
  Pistolgrip_F: "Poignée pistolet",
  Handle_F: "Levier d'armement",
  Magazine_F: "Chargeur",
  Muzzle_F: "Bouche / Silencieux",
  Foregrip_F: "Poignée avant",
  Sight_F: "Optique / Viseur",
  Colimator_F: "Point rouge",
  Magnifier_F: "Loupe (Magnifier)",
  RearSight_F: "Hausse (Mire arrière)",
  FrontSight_F: "Guidon (Mire avant)",
  Mount_F: "Montage / Adaptateur",
  BarrelMount_F: "Montage canon",
  Rail_F: "Rail accessoire",
  Rail_Collimator_F: "Rail supérieur (Optique)",
  Rail_Colimator_F: "Rail supérieur (Optique)",
  Rail_Sight_F: "Rail supérieur (Lunette)",
  Rail_Magnifier_F: "Rail loupe (Magnifier)",
  Rail_UpperFront_F: "Rail supérieur avant",
  Rail_UpperMid_F: "Rail supérieur central",
  Rail_UpperBack_F: "Rail supérieur arrière",
  Rail_UppeLeft_F: "Rail supérieur gauche",
  Rail_UppeRight_F: "Rail supérieur droit",
  Rail_Left_F: "Rail gauche",
  Rail_Right_F: "Rail droit",
  Rail_RightFront_F: "Rail droit avant",
  Rail_BottomMid_F: "Rail inférieur (Poignée)",
  Rail_BottomFront_F: "Rail inférieur avant",
  Rail_Bottomfront_F: "Rail inférieur avant",
  MLok_Left_F: "M-LOK gauche",
  MLok_Right_F: "M-LOK droit",
  MLok_UpperFront_F: "M-LOK supérieur avant",
  MLok_BottomMid_F: "M-LOK inférieur central",
  MLok_Bottommid_F: "M-LOK inférieur central",
  Mlok_BottomMid_F: "M-LOK inférieur central",
  MLok_BottomFront_F: "M-LOK inférieur avant",
  Mlok_BottomFront_F: "M-LOK inférieur avant",
  KeyMod_Left_F: "KeyMod gauche",
  KeyMod_Right_F: "KeyMod droit",
  KeyMod_BottomMid_F: "KeyMod inférieur central",
  KeyMod_BottomFront_F: "KeyMod inférieur avant",
  Auxiliary_F: "Accessoire auxiliaire",
  Auxilary_F: "Accessoire auxiliaire",
  Hammer_F: "Chien / Détente",
  Cap_F: "Bouchon / Embout",
};

const SLOT_PRIORITY: Record<string, number> = {
  Receiver_F: 10,
  Slide_F: 11,
  Barrel_F: 20,
  GasBlock_F: 25,
  Gastube_F: 26,
  Handguard_F: 30,
  HandGuard_F: 30,
  Muzzle_F: 35,
  Stock_F: 40,
  PistolGrip_F: 45,
  Pistolgrip_F: 45,
  Handle_F: 50,
  Magazine_F: 55,
  Foregrip_F: 60,
  Sight_F: 65,
  Colimator_F: 66,
  Rail_Sight_F: 67,
  Rail_Collimator_F: 68,
  Rail_Colimator_F: 68,
  Rail_Magnifier_F: 69,
  Magnifier_F: 70,
  Mount_F: 72,
  RearSight_F: 74,
  FrontSight_F: 75,
  BarrelMount_F: 76,
  Rail_BottomMid_F: 80,
  MLok_BottomMid_F: 81,
  MLok_Bottommid_F: 81,
  Mlok_BottomMid_F: 81,
  KeyMod_BottomMid_F: 82,
  Rail_BottomFront_F: 83,
  Rail_Bottomfront_F: 83,
  MLok_BottomFront_F: 84,
  Mlok_BottomFront_F: 84,
  KeyMod_BottomFront_F: 85,
  Rail_UpperFront_F: 86,
  Rail_UpperMid_F: 87,
  Rail_UpperBack_F: 88,
  MLok_UpperFront_F: 89,
  Rail_Left_F: 90,
  MLok_Left_F: 91,
  KeyMod_Left_F: 92,
  Rail_Right_F: 93,
  Rail_RightFront_F: 94,
  MLok_Right_F: 95,
  KeyMod_Right_F: 96,
  Rail_F: 97,
  Auxiliary_F: 98,
  Auxilary_F: 98,
  Hammer_F: 99,
  Cap_F: 100,
};

export function getItemName(item: { name: string; nameFr?: string }): string {
  return item.nameFr || item.name;
}

export function getSlotLabel(slotKey: string): string {
  return SLOT_LABELS[slotKey] || slotKey.replace(/_F$/, "").replace(/_/g, " ");
}

export function getSlotSortOrder(slot: WeaponSlotDef): number {
  const base = SLOT_PRIORITY[slot.s] ?? 120;
  return slot.c ? base - 200 : base;
}

export function getFireModeLabel(fw: WeaponFirearm): string {
  if (fw.mech === "BoltAction") return "Verrou";
  if (fw.mech === "PumpAction") return "Pompe";
  if (fw.fm === 5) return "Semi / Auto";
  return "Semi-auto";
}

export function getCaliberLabel(cal: string): string {
  return CALIBER_LABELS[cal] || cal;
}

export function formatArmorClass(cls: string): string {
  return ARMOR_CLASS_LABELS[cls] || cls || "—";
}

export function formatStoppingPower(sp: string): string {
  return STOPPING_POWER_LABELS[sp] || sp || "—";
}

export function formatUsdPrice(val: number): string {
  if (!Number.isFinite(val)) return "$0";
  return `$${Math.round(val).toLocaleString("fr-FR")}`;
}

export function formatWeightKg(kg: number): string {
  return `${kg.toFixed(2)} kg`;
}

export function formatSignedPercent(val: number): string {
  const rounded = Math.round(val * 10) / 10;
  if (rounded > 0) return `+${rounded}%`;
  if (rounded < 0) return `${rounded}%`;
  return "0%";
}

export function getCompatibleAmmo(caliber: string): WeaponAmmo[] {
  return AMMOS.filter(
    (a) => a.cal === caliber && !/shrapnel/i.test(a.name),
  ).sort(
    (a, b) =>
      (ARMOR_CLASS_ORDER[a.armor] ?? 99) - (ARMOR_CLASS_ORDER[b.armor] ?? 99) ||
      a.tier - b.tier ||
      a.p - b.p ||
      a.name.localeCompare(b.name),
  );
}

/** Collect all socket types disabled by the firearm and all currently mounted parts */
export function collectDisabledSockets(
  firearm: WeaponFirearm,
  rootChildren: Record<string, BuildNode>,
): Set<string> {
  const disabled = new Set<string>();
  for (const d of firearm.dis || []) disabled.add(d);

  const walk = (children: Record<string, BuildNode>) => {
    for (const node of Object.values(children)) {
      const part = PART_BY_CID.get(node.partCid);
      if (!part) continue;
      for (const d of part.dis || []) disabled.add(d);
      walk(node.children);
    }
  };
  walk(rootChildren);
  return disabled;
}

/** True when EVERY socket type of a slot is disabled */
export function isSlotDisabled(
  slot: WeaponSlotDef,
  disabledSockets: Set<string>,
): boolean {
  if (!slot.t || slot.t.length === 0) return false;
  return slot.t.every((st) => disabledSockets.has(st));
}

/** True when a candidate part's own socket types are all disabled by current build */
export function isPartDisabledBySockets(
  part: WeaponPart,
  disabledSockets: Set<string>,
): boolean {
  if (!part.own || part.own.length === 0) return false;
  return part.own.every((st) => disabledSockets.has(st));
}

/** Deep-clone a BuildNode map */
export function cloneChildren(
  children: Record<string, BuildNode>,
): Record<string, BuildNode> {
  const out: Record<string, BuildNode> = {};
  for (const [k, v] of Object.entries(children)) {
    out[k] = {
      partCid: v.partCid,
      children: cloneChildren(v.children),
    };
  }
  return out;
}

/** Auto-mount welded slots on a newly created BuildNode */
export function createBuildNodeWithWelded(partCid: number): BuildNode {
  const node: BuildNode = { partCid, children: {} };
  const part = PART_BY_CID.get(partCid);
  if (!part?.slots) return node;
  for (const sl of part.slots) {
    if (sl.w && sl.a.length > 0) {
      node.children[sl.s] = createBuildNodeWithWelded(sl.a[0]);
    }
  }
  return node;
}

/** Set or remove a part at a given slot path (e.g. ["Receiver_F", "Barrel_F", "Muzzle_F"]) */
export function setPartAtPath(
  firearm: WeaponFirearm,
  rootChildren: Record<string, BuildNode>,
  slotPath: string[],
  nextPartCid: number | null,
): { nextChildren: Record<string, BuildNode>; removedNames: string[] } {
  const next = cloneChildren(rootChildren);
  if (slotPath.length === 0) {
    return { nextChildren: next, removedNames: [] };
  }

  let cursor = next;
  for (let i = 0; i < slotPath.length - 1; i++) {
    const seg = slotPath[i];
    if (!cursor[seg]) {
      return { nextChildren: next, removedNames: [] };
    }
    cursor = cursor[seg].children;
  }

  const leafSlot = slotPath[slotPath.length - 1];
  if (nextPartCid === null) {
    delete cursor[leafSlot];
  } else {
    const prevNode = cursor[leafSlot];
    const nextNode = createBuildNodeWithWelded(nextPartCid);
    const nextPart = PART_BY_CID.get(nextPartCid);

    // Carry over compatible existing children when swapping a part (e.g. barrel -> keeps gas block & muzzle)
    if (prevNode && nextPart?.slots) {
      const nextSlotsByKey = new Map(nextPart.slots.map((s) => [s.s, s]));
      for (const [childSlotKey, childNode] of Object.entries(prevNode.children)) {
        const targetSlot = nextSlotsByKey.get(childSlotKey);
        if (
          targetSlot &&
          !targetSlot.w &&
          targetSlot.a.includes(childNode.partCid)
        ) {
          nextNode.children[childSlotKey] = cloneChildren({
            [childSlotKey]: childNode,
          })[childSlotKey];
        }
      }
    }

    cursor[leafSlot] = nextNode;
  }

  const removedNames: string[] = [];
  // Iteratively prune any nodes whose slot or own socket became disabled
  let changed = true;
  let guard = 0;
  while (changed && guard < 10) {
    changed = false;
    guard++;
    const disabled = collectDisabledSockets(firearm, next);

    const pruneLevel = (
      parentSlots: WeaponSlotDef[],
      children: Record<string, BuildNode>,
    ) => {
      const slotByKey = new Map(parentSlots.map((s) => [s.s, s]));
      for (const [slotKey, node] of Object.entries(children)) {
        const slotDef = slotByKey.get(slotKey);
        const part = PART_BY_CID.get(node.partCid);
        if (
          !slotDef ||
          !part ||
          isSlotDisabled(slotDef, disabled) ||
          isPartDisabledBySockets(part, disabled)
        ) {
          if (part) removedNames.push(part.name);
          delete children[slotKey];
          changed = true;
          continue;
        }
        if (part.slots) {
          pruneLevel(part.slots, node.children);
        }
      }
    };
    pruneLevel(firearm.slots, next);
  }

  return { nextChildren: next, removedNames };
}

const COLOR_VARIANT_TAGS = new Set(["fde", "black", "silver", "olive"]);

interface FirearmVariantInfo {
  kind: "base" | "color" | "faction" | "boss";
  tag: string | null;
}

function parseFirearmVariant(firearmName: string): FirearmVariantInfo {
  const bossMatch = firearmName.match(/^([A-Za-z0-9 ]+)'s\s+/i);
  if (bossMatch) {
    return { kind: "boss", tag: bossMatch[1].trim() };
  }
  const parenMatch = firearmName.match(/\(([^)]+)\)\s*$/);
  if (parenMatch) {
    const tag = parenMatch[1].trim();
    return {
      kind: COLOR_VARIANT_TAGS.has(tag.toLowerCase()) ? "color" : "faction",
      tag,
    };
  }
  return { kind: "base", tag: null };
}

function matchesFirearmVariant(
  partName: string,
  variant: FirearmVariantInfo,
): boolean {
  if (variant.kind === "base" || !variant.tag) return false;
  const lower = partName.toLowerCase();
  const tagLower = variant.tag.toLowerCase();
  if (variant.kind === "boss") {
    return lower.startsWith(`${tagLower}'s `);
  }
  if (lower.includes(`(${tagLower})`) || lower.includes(`(${tagLower},`)) {
    return true;
  }
  // Known typo in game data: "Serpent Guad" instead of "Serpent Guard"
  if (tagLower === "serpent guard" && lower.includes("(serpent guad)")) {
    return true;
  }
  // Some FDE stocks omit parentheses (e.g. "Benelli M4 Collapsible Stock FDE")
  if (tagLower === "fde" && /\bfde\b/i.test(partName)) {
    return true;
  }
  return false;
}

function isNeutralStandardPartName(partName: string): boolean {
  return !/\(/.test(partName) && !/'s\b/.test(partName);
}

/** Auto-assemble a functional starter configuration for a firearm (filling all critical slots + standard mag + matching variant parts) */
export function buildStarterConfiguration(firearmCid: number): {
  rootChildren: Record<string, BuildNode>;
  ammoCid: number | null;
} {
  const firearm = FIREARM_BY_CID.get(firearmCid);
  if (!firearm) return { rootChildren: {}, ammoCid: null };

  const rootChildren: Record<string, BuildNode> = {};
  const variant = parseFirearmVariant(firearm.name);
  const usedVariantPartCids = new Set<number>();

  const fwWords = firearm.name
    .toLowerCase()
    .replace(/^([a-z0-9 ]+)'s\s+/i, "")
    .replace(/\([^)]*\)/g, "")
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 2);

  const hasVariantDescendant = (
    part: WeaponPart,
    depthLeft: number,
    seen: Set<number>,
  ): boolean => {
    if (depthLeft <= 0 || !part.slots || part.slots.length === 0) return false;
    for (const sl of part.slots) {
      for (const cid of sl.a) {
        if (usedVariantPartCids.has(cid) || seen.has(cid)) continue;
        const child = PART_BY_CID.get(cid);
        if (!child) continue;
        if (matchesFirearmVariant(child.name, variant)) return true;
        if (depthLeft > 1 && child.slots && child.slots.length > 0) {
          seen.add(cid);
          if (hasVariantDescendant(child, depthLeft - 1, seen)) return true;
        }
      }
    }
    return false;
  };

  const scoreCandidate = (
    part: WeaponPart,
    preferVariantDescendants: boolean,
  ): number => {
    let score = 0;
    const lower = part.name.toLowerCase();
    const isVariantMatch = matchesFirearmVariant(part.name, variant);

    if (isVariantMatch) {
      // Strongly prefer parts matching this firearm's exact variant/boss/color
      score += 500;
    } else {
      if (
        preferVariantDescendants &&
        variant.kind !== "base" &&
        hasVariantDescendant(part, 2, new Set([part.cid]))
      ) {
        score += 180;
      }
      // Prefer non-camo / non-boss standard parts when falling back
      if (isNeutralStandardPartName(part.name)) {
        score += 30;
      } else {
        // Penalize parts belonging to a different variant/boss
        score -= 60;
      }
    }

    // Prefer vendor-buyable parts (less impact than variant match)
    if (part.v.length > 0) score += 25;
    // Prefer lower tier & lower price (factory stock)
    score -= part.tier * 4;
    score -= Math.min(20, part.p / 150);
    // Prefer parts matching firearm name keywords
    for (const w of fwWords) {
      if (lower.includes(w)) score += 18;
    }
    // Prefer standard/milspec names
    if (
      lower.includes("standard") ||
      lower.includes("m4 ") ||
      lower.includes("polymer")
    ) {
      score += 6;
    }
    // Avoid adapters if a direct stock exists (unless it matches the variant or leads to one)
    if (lower.includes("adapter") && !isVariantMatch) score -= 8;
    return score;
  };

  const fillCore = (
    slots: WeaponSlotDef[],
    targetMap: Record<string, BuildNode>,
    depth: number,
  ) => {
    if (depth > 6) return;
    const sorted = [...slots].sort(
      (a, b) => getSlotSortOrder(a) - getSlotSortOrder(b),
    );
    for (const sl of sorted) {
      const shouldFill =
        Boolean(sl.c) ||
        Boolean(sl.w) ||
        (depth === 0 && sl.s === "Magazine_F") ||
        (depth === 1 && (sl.s === "Handguard_F" || sl.s === "HandGuard_F")) ||
        (depth >= 1 && sl.s === "Stock_F");
      if (!shouldFill) continue;

      const disabled = collectDisabledSockets(firearm, rootChildren);
      if (isSlotDisabled(sl, disabled)) continue;

      const candidates = sl.a
        .map((cid) => PART_BY_CID.get(cid))
        .filter(
          (p): p is WeaponPart =>
            Boolean(p) && !isPartDisabledBySockets(p!, disabled),
        );
      if (candidates.length === 0) continue;

      const preferDescendants =
        variant.kind === "faction" || variant.kind === "boss";
      candidates.sort(
        (a, b) =>
          scoreCandidate(b, preferDescendants) -
          scoreCandidate(a, preferDescendants),
      );
      const chosen = candidates[0];
      if (matchesFirearmVariant(chosen.name, variant)) {
        usedVariantPartCids.add(chosen.cid);
      }
      const node = createBuildNodeWithWelded(chosen.cid);
      targetMap[sl.s] = node;
      if (chosen.slots && chosen.slots.length > 0) {
        fillCore(chosen.slots, node.children, depth + 1);
      }
    }
  };

  // Pass 1: assemble all critical, welded, magazine, handguard, and stock-chain parts
  fillCore(firearm.slots, rootChildren, 0);

  // Pass 2: for faction & boss variants, also mount matching optional signature accessories
  // (suppressors, muzzle devices, optics/mounts, foregrips, iron sights, lasers/lights, etc.)
  if (variant.kind === "faction" || variant.kind === "boss") {
    const OPTIONAL_SLOT_PRIORITY: Record<string, number> = {
      Muzzle_F: 10,
      GasBlock_F: 12,
      Gastube_F: 14,
      Stock_F: 16,
      PistolGrip_F: 18,
      Pistolgrip_F: 18,
      Foregrip_F: 20,
      Sight_F: 22,
      Rail_Collimator_F: 24,
      Rail_Colimator_F: 24,
      Rail_Sight_F: 26,
      Rail_Magnifier_F: 28,
      Magnifier_F: 29,
      Mount_F: 30,
      Rail_UpperBack_F: 32,
      RearSight_F: 34,
      FrontSight_F: 36,
      Rail_UpperFront_F: 38,
      Rail_BottomMid_F: 40,
      MLok_BottomMid_F: 41,
      MLok_Bottommid_F: 41,
      Rail_BottomFront_F: 42,
      Rail_Right_F: 44,
      Rail_Left_F: 46,
    };

    const getOptionalOrder = (sl: WeaponSlotDef): number =>
      OPTIONAL_SLOT_PRIORITY[sl.s] ?? 60 + getSlotSortOrder(sl);

    const fillVariantOptionals = (
      slots: WeaponSlotDef[],
      targetMap: Record<string, BuildNode>,
      depth: number,
    ): boolean => {
      if (depth > 6) return false;
      let mountedAnyVariant = false;
      const sorted = [...slots].sort(
        (a, b) => getOptionalOrder(a) - getOptionalOrder(b),
      );

      // First recurse into already-mounted nodes so direct rails (e.g. picatinny dust cover, handguard)
      // claim matching variant optics/grips before empty side-mount slots are considered
      for (const sl of sorted) {
        const existing = targetMap[sl.s];
        if (!existing) continue;
        const existingPart = PART_BY_CID.get(existing.partCid);
        if (existingPart?.slots && existingPart.slots.length > 0) {
          if (
            fillVariantOptionals(
              existingPart.slots,
              existing.children,
              depth + 1,
            )
          ) {
            mountedAnyVariant = true;
          }
        }
      }

      for (const sl of sorted) {
        if (targetMap[sl.s]) continue;

        const disabled = collectDisabledSockets(firearm, rootChildren);
        if (isSlotDisabled(sl, disabled)) continue;

        const available = sl.a
          .map((cid) => PART_BY_CID.get(cid))
          .filter(
            (p): p is WeaponPart =>
              Boolean(p) &&
              !usedVariantPartCids.has(p!.cid) &&
              !isPartDisabledBySockets(p!, disabled),
          );
        if (available.length === 0) continue;

        // First look for direct variant matches in this slot
        const directMatches = available.filter((p) =>
          matchesFirearmVariant(p.name, variant),
        );
        if (directMatches.length > 0) {
          directMatches.sort(
            (a, b) => scoreCandidate(b, true) - scoreCandidate(a, true),
          );
          const chosen = directMatches[0];
          usedVariantPartCids.add(chosen.cid);
          const node = createBuildNodeWithWelded(chosen.cid);
          targetMap[sl.s] = node;
          mountedAnyVariant = true;
          if (chosen.slots && chosen.slots.length > 0) {
            fillCore(chosen.slots, node.children, depth + 1);
            fillVariantOptionals(chosen.slots, node.children, depth + 1);
          }
          continue;
        }

        // Otherwise, check if a neutral adapter/mount/muzzle unlocks a direct variant descendant
        const indirectMatches = available.filter((p) =>
          hasVariantDescendant(p, 2, new Set([p.cid])),
        );
        if (indirectMatches.length > 0) {
          indirectMatches.sort(
            (a, b) => scoreCandidate(b, true) - scoreCandidate(a, true),
          );
          const chosen = indirectMatches[0];
          const node = createBuildNodeWithWelded(chosen.cid);
          targetMap[sl.s] = node;
          const childMounted =
            chosen.slots && chosen.slots.length > 0
              ? fillVariantOptionals(chosen.slots, node.children, depth + 1)
              : false;
          if (childMounted) {
            mountedAnyVariant = true;
          } else {
            // Roll back adapter if no variant descendant could actually be mounted
            delete targetMap[sl.s];
          }
        }
      }

      return mountedAnyVariant;
    };

    fillVariantOptionals(firearm.slots, rootChildren, 0);
  }

  const compatAmmo = getCompatibleAmmo(firearm.cal);
  const defaultAmmo =
    compatAmmo.find((a) => /fmj|m855|ps\b|buckshot/i.test(a.name)) ??
    compatAmmo[0] ??
    null;

  return {
    rootChildren,
    ammoCid: defaultAmmo ? defaultAmmo.cid : null,
  };
}

export interface MountedPartInfo {
  path: string[];
  slotKey: string;
  slotLabel: string;
  part: WeaponPart;
  parentName: string;
  depth: number;
  critical: boolean;
  welded: boolean;
}

export interface MissingCriticalSlot {
  path: string[];
  parentName: string;
  slotKey: string;
  slotLabel: string;
}

export interface VendorRequirementSummary {
  vendor: string;
  maxRank: number;
  totalCost: number;
  itemCount: number;
  items: { name: string; rank: number; price: number }[];
}

export interface ComputedBuildStats {
  firearm: WeaponFirearm;
  ammo: WeaponAmmo | null;
  isOperational: boolean;
  missingCriticalSlots: MissingCriticalSlot[];
  mountedParts: MountedPartInfo[];
  disabledSockets: Set<string>;
  // Ballistics & accuracy
  baseMoa: number | null;
  totalMoaMod: number;
  ammoAccMod: number;
  effectiveMoa: number | null;
  effectiveMoaWithAmmo: number | null;
  // Handling & control
  ergonomics: number;
  recoilControl: number;
  armStamina: number;
  muzzleEfficiency: number;
  reloadSpeed: number;
  // Sound, RPM & velocity
  loudnessReduction: number;
  baseNoiseDb: number;
  effectiveNoiseDb: number;
  fireRateMod: number;
  effectiveFireRate: number;
  speedMod: number;
  effectiveMuzzleVelocity: number;
  // Physical & capacity
  baseWeight: number;
  partsWeight: number;
  ammoWeight: number;
  unloadedWeight: number;
  loadedWeight: number;
  capacity: number;
  // Optics & durability
  optics: {
    name: string;
    zoomLabel: string;
    lens?: number;
    nvg: boolean;
    reticles?: number;
  }[];
  weaponDurability: number;
  minPartDurability: number | null;
  // Economics & vendors
  totalPrice: number;
  totalSellValue: number;
  vendorBuyablePrice: number;
  lootOnlyItems: { name: string; estPrice: number; isFirearm?: boolean }[];
  vendorRequirements: VendorRequirementSummary[];
  ammoMagCost: number;
}

function getBestVendorOffer(offers: VendorOffer[]): VendorOffer | null {
  if (!offers || offers.length === 0) return null;
  return [...offers].sort((a, b) => a.r - b.r || a.p - b.p)[0];
}

export function computeBuildStats(
  firearmCid: number,
  rootChildren: Record<string, BuildNode>,
  ammoCid: number | null,
): ComputedBuildStats | null {
  const firearm = FIREARM_BY_CID.get(firearmCid);
  if (!firearm) return null;

  const ammo = ammoCid !== null ? AMMO_BY_CID.get(ammoCid) ?? null : null;
  const disabledSockets = collectDisabledSockets(firearm, rootChildren);

  const mountedParts: MountedPartInfo[] = [];
  const missingCriticalSlots: MissingCriticalSlot[] = [];

  const walk = (
    parentName: string,
    slots: WeaponSlotDef[],
    children: Record<string, BuildNode>,
    parentPath: string[],
    depth: number,
  ) => {
    const sortedSlots = [...slots].sort(
      (a, b) => getSlotSortOrder(a) - getSlotSortOrder(b),
    );
    for (const sl of sortedSlots) {
      const disabled = isSlotDisabled(sl, disabledSockets);
      const node = children[sl.s];
      const path = [...parentPath, sl.s];

      if (!node) {
        if (sl.c && !disabled) {
          missingCriticalSlots.push({
            path,
            parentName,
            slotKey: sl.s,
            slotLabel: getSlotLabel(sl.s),
          });
        }
        continue;
      }

      const part = PART_BY_CID.get(node.partCid);
      if (!part) continue;

      mountedParts.push({
        path,
        slotKey: sl.s,
        slotLabel: getSlotLabel(sl.s),
        part,
        parentName,
        depth,
        critical: Boolean(sl.c),
        welded: Boolean(sl.w),
      });

      if (part.slots && part.slots.length > 0) {
        walk(getItemName(part), part.slots, node.children, path, depth + 1);
      }
    }
  };

  walk(getItemName(firearm), firearm.slots, rootChildren, [], 0);

  let barrelMoa: number | null = null;
  let totalMoaMod = 0;
  let ergonomics = firearm.ergo;
  let recoilControl = 0;
  let armStamina = 0;
  let muzzleEfficiency = 0;
  let reloadSpeed = 0;
  let loudnessReduction = 0;
  let fireRateMod = 0;
  let speedMod = 0;
  let partsWeight = 0;
  let capacity = 0;
  let totalPrice = firearm.p;
  let totalSellValue = firearm.sp;
  let vendorBuyablePrice = 0;
  let minPartDurability: number | null = null;

  const optics: ComputedBuildStats["optics"] = [];
  const lootOnlyItems: ComputedBuildStats["lootOnlyItems"] = [];
  const vendorMap = new Map<string, VendorRequirementSummary>();

  const registerSource = (
    name: string,
    offers: VendorOffer[],
    estPrice: number,
    isFirearm = false,
  ) => {
    const best = getBestVendorOffer(offers);
    if (!best) {
      lootOnlyItems.push({ name, estPrice, isFirearm });
      return;
    }
    vendorBuyablePrice += best.p;
    const existing = vendorMap.get(best.v);
    if (existing) {
      existing.maxRank = Math.max(existing.maxRank, best.r);
      existing.totalCost += best.p;
      existing.itemCount += 1;
      existing.items.push({ name, rank: best.r, price: best.p });
    } else {
      vendorMap.set(best.v, {
        vendor: best.v,
        maxRank: best.r,
        totalCost: best.p,
        itemCount: 1,
        items: [{ name, rank: best.r, price: best.p }],
      });
    }
  };

  registerSource(getItemName(firearm), firearm.v, firearm.p, true);

  for (const mp of mountedParts) {
    const p = mp.part;
    const s = p.s;
    partsWeight += p.w;
    totalPrice += p.p;
    totalSellValue += p.sp;

    if (s.moa && s.moa > 0) barrelMoa = s.moa;
    if (s.moaMod) totalMoaMod += s.moaMod;
    if (s.ergo) ergonomics += s.ergo;
    if (s.recoil) recoilControl += s.recoil;
    if (s.armStam) armStamina += s.armStam;
    if (s.muzEff) muzzleEfficiency += s.muzEff;
    if (s.reload) reloadSpeed += s.reload;
    if (s.loud) loudnessReduction += s.loud;
    if (s.rpmMod) fireRateMod += s.rpmMod;
    if (s.velMod) speedMod += s.velMod;
    if (s.cap && s.cap > capacity) capacity = s.cap;
    if (s.dur && s.dur > 0) {
      minPartDurability =
        minPartDurability === null ? s.dur : Math.min(minPartDurability, s.dur);
    }

    if (s.zMin || s.zMax || s.zLvl || s.nvg || s.lens) {
      let zoomLabel = "1x";
      if (s.zLvl) {
        zoomLabel = `${s.zLvl}x (Loupe)`;
      } else if (s.zMin && s.zMax) {
        zoomLabel = s.zMin === s.zMax ? `${s.zMin}x` : `${s.zMin}–${s.zMax}x`;
      } else if (s.zMax) {
        zoomLabel = `${s.zMax}x`;
      }
      optics.push({
        name: getItemName(p),
        zoomLabel,
        lens: s.lens,
        nvg: Boolean(s.nvg),
        reticles: s.ret,
      });
    }

    if (!mp.welded) {
      registerSource(getItemName(p), p.v, p.p, false);
    }
  }

  const baseMoa = firearm.moa > 0 ? firearm.moa : barrelMoa;
  const effectiveMoa =
    baseMoa !== null
      ? Math.max(0.1, Math.round(baseMoa * (1 + totalMoaMod / 100) * 100) / 100)
      : null;

  const ammoAccMod = ammo?.accMod ?? 0;
  const effectiveMoaWithAmmo =
    effectiveMoa !== null && ammoAccMod !== 0
      ? Math.max(
          0.1,
          Math.round(effectiveMoa * (1 + ammoAccMod / 100) * 100) / 100,
        )
      : effectiveMoa;

  const baseSpeed = ammo?.vel && ammo.vel > 0 ? ammo.vel : firearm.vel;
  const effectiveMuzzleVelocity = Math.round(baseSpeed * (1 + speedMod / 100));
  const effectiveFireRate = Math.round(firearm.rpm * (1 + fireRateMod / 100));

  const baseNoiseDb = firearm.db;
  const effectiveNoiseDb =
    baseNoiseDb > 0
      ? Math.max(
          40,
          Math.round(baseNoiseDb * (1 + Math.max(-0.85, loudnessReduction / 100))),
        )
      : 0;

  const unloadedWeight = Math.round((firearm.w + partsWeight) * 1000) / 1000;
  const ammoWeight =
    ammo && capacity > 0 ? Math.round(ammo.w * capacity * 1000) / 1000 : 0;
  const loadedWeight = Math.round((unloadedWeight + ammoWeight) * 1000) / 1000;
  const ammoMagCost = ammo && capacity > 0 ? Math.round(ammo.p * capacity * 100) / 100 : 0;

  const vendorRequirements = Array.from(vendorMap.values()).sort(
    (a, b) => b.totalCost - a.totalCost || a.vendor.localeCompare(b.vendor),
  );

  return {
    firearm,
    ammo,
    isOperational: missingCriticalSlots.length === 0,
    missingCriticalSlots,
    mountedParts,
    disabledSockets,
    baseMoa,
    totalMoaMod: Math.round(totalMoaMod * 10) / 10,
    ammoAccMod,
    effectiveMoa,
    effectiveMoaWithAmmo,
    ergonomics: Math.round(ergonomics * 10) / 10,
    recoilControl: Math.round(recoilControl * 10) / 10,
    armStamina: Math.round(armStamina * 10) / 10,
    muzzleEfficiency: Math.round(muzzleEfficiency * 10) / 10,
    reloadSpeed: Math.round(reloadSpeed * 10) / 10,
    loudnessReduction: Math.round(loudnessReduction * 10) / 10,
    baseNoiseDb,
    effectiveNoiseDb,
    fireRateMod: Math.round(fireRateMod * 10) / 10,
    effectiveFireRate,
    speedMod: Math.round(speedMod * 10) / 10,
    effectiveMuzzleVelocity,
    baseWeight: firearm.w,
    partsWeight: Math.round(partsWeight * 1000) / 1000,
    ammoWeight,
    unloadedWeight,
    loadedWeight,
    capacity,
    optics,
    weaponDurability: firearm.dur,
    minPartDurability,
    totalPrice: Math.round(totalPrice * 100) / 100,
    totalSellValue: Math.round(totalSellValue * 100) / 100,
    vendorBuyablePrice: Math.round(vendorBuyablePrice * 100) / 100,
    lootOnlyItems,
    vendorRequirements,
    ammoMagCost,
  };
}

/* ============================================================================
 * Serverless Build Share Code (LCW1-...)
 * Deterministic, compact, binary-packed Base64URL with 16-bit FNV-1a checksum.
 * Works 100% offline with zero server required.
 * ============================================================================ */

const SHARE_PREFIX = "LCW1-";
const SHARE_VERSION = 1;

function writeVarint(buf: number[], value: number) {
  let v = Math.max(0, Math.floor(value));
  while (v >= 0x80) {
    buf.push((v & 0x7f) | 0x80);
    v >>>= 7;
  }
  buf.push(v & 0x7f);
}

function readVarint(bytes: Uint8Array, state: { pos: number }): number {
  let result = 0;
  let shift = 0;
  while (state.pos < bytes.length) {
    const b = bytes[state.pos++];
    result |= (b & 0x7f) << shift;
    if ((b & 0x80) === 0) return result >>> 0;
    shift += 7;
    if (shift > 35) throw new Error("Varint invalide");
  }
  throw new Error("Code tronqué");
}

function fnv1a16(bytes: Uint8Array, length: number): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < length; i++) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return ((hash >>> 16) ^ (hash & 0xffff)) & 0xffff;
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(b64: string): Uint8Array {
  const padded = b64
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(Math.ceil(b64.length / 4) * 4, "=");
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export function encodeBuildCode(build: {
  name: string;
  firearmCid: number;
  ammoCid: number | null;
  rootChildren: Record<string, BuildNode>;
}): string {
  const firearm = FIREARM_BY_CID.get(build.firearmCid);
  if (!firearm) throw new Error("Arme introuvable");

  const buf: number[] = [];
  buf.push(SHARE_VERSION);
  writeVarint(buf, firearm.cid);
  writeVarint(buf, build.ammoCid !== null ? build.ammoCid + 1 : 0);

  const encoder = new TextEncoder();
  const rawNameBytes = encoder.encode((build.name || "").trim().slice(0, 48));
  writeVarint(buf, rawNameBytes.length);
  for (let i = 0; i < rawNameBytes.length; i++) {
    buf.push(rawNameBytes[i]);
  }

  const encodeChildren = (
    parentSlots: WeaponSlotDef[],
    children: Record<string, BuildNode>,
  ) => {
    const entries: { slotIdx: number; node: BuildNode }[] = [];
    for (let idx = 0; idx < parentSlots.length; idx++) {
      const sl = parentSlots[idx];
      const node = children[sl.s];
      if (node && PART_BY_CID.has(node.partCid)) {
        entries.push({ slotIdx: idx, node });
      }
    }
    writeVarint(buf, entries.length);
    for (const { slotIdx, node } of entries) {
      writeVarint(buf, slotIdx);
      writeVarint(buf, node.partCid);
      const part = PART_BY_CID.get(node.partCid);
      encodeChildren(part?.slots || [], node.children);
    }
  };

  encodeChildren(firearm.slots, build.rootChildren);

  const payload = new Uint8Array(buf.length + 2);
  payload.set(buf, 0);
  const cs = fnv1a16(payload, buf.length);
  payload[buf.length] = (cs >>> 8) & 0xff;
  payload[buf.length + 1] = cs & 0xff;

  return `${SHARE_PREFIX}${toBase64Url(payload)}`;
}

export type DecodeBuildResult =
  | {
      ok: true;
      name: string;
      firearmCid: number;
      ammoCid: number | null;
      rootChildren: Record<string, BuildNode>;
    }
  | { ok: false; error: string };

export function decodeBuildCode(rawInput: string): DecodeBuildResult {
  const cleaned = rawInput.trim().replace(/\s+/g, "");
  if (!cleaned) {
    return { ok: false, error: "Colle un code de build commençant par LCW1-." };
  }
  if (!cleaned.startsWith(SHARE_PREFIX)) {
    return {
      ok: false,
      error: `Format non reconnu (le code doit commencer par « ${SHARE_PREFIX} »).`,
    };
  }

  let bytes: Uint8Array;
  try {
    bytes = fromBase64Url(cleaned.slice(SHARE_PREFIX.length));
  } catch {
    return { ok: false, error: "Code corrompu (encodage Base64 invalide)." };
  }

  if (bytes.length < 6) {
    return { ok: false, error: "Code trop court ou incomplet." };
  }

  const expectedCs = (bytes[bytes.length - 2] << 8) | bytes[bytes.length - 1];
  const actualCs = fnv1a16(bytes, bytes.length - 2);
  if (expectedCs !== actualCs) {
    return {
      ok: false,
      error: "Somme de contrôle invalide — vérifie que le code n'est pas tronqué.",
    };
  }

  const dataBytes = bytes.subarray(0, bytes.length - 2);
  const state = { pos: 0 };

  try {
    const version = dataBytes[state.pos++];
    if (version !== SHARE_VERSION) {
      return {
        ok: false,
        error: `Version de code non supportée (v${version}). Mets à jour Lamang Companion.`,
      };
    }

    const firearmCid = readVarint(dataBytes, state);
    const firearm = FIREARM_BY_CID.get(firearmCid);
    if (!firearm) {
      return { ok: false, error: "Arme inconnue dans cette version de la base." };
    }

    const ammoRaw = readVarint(dataBytes, state);
    const ammoCid =
      ammoRaw > 0 && AMMO_BY_CID.has(ammoRaw - 1) ? ammoRaw - 1 : null;

    const nameLen = readVarint(dataBytes, state);
    if (nameLen > 128 || state.pos + nameLen > dataBytes.length) {
      return { ok: false, error: "Nom de build invalide dans le code." };
    }
    const name = new TextDecoder().decode(
      dataBytes.subarray(state.pos, state.pos + nameLen),
    );
    state.pos += nameLen;

    const decodeChildren = (
      parentSlots: WeaponSlotDef[],
      depth: number,
    ): Record<string, BuildNode> => {
      if (depth > 10) throw new Error("Profondeur d'arbre dépassée");
      const count = readVarint(dataBytes, state);
      if (count > 64) throw new Error("Nombre d'accessoires invalide");
      const out: Record<string, BuildNode> = {};
      for (let i = 0; i < count; i++) {
        const slotIdx = readVarint(dataBytes, state);
        const partCid = readVarint(dataBytes, state);
        const part = PART_BY_CID.get(partCid);
        const slotDef = parentSlots[slotIdx];
        const sub = decodeChildren(part?.slots || [], depth + 1);
        if (slotDef && part && slotDef.a.includes(partCid)) {
          out[slotDef.s] = { partCid, children: sub };
        }
      }
      return out;
    };

    const rootChildren = decodeChildren(firearm.slots, 0);

    return {
      ok: true,
      name: name || `${firearm.name} importé`,
      firearmCid,
      ammoCid,
      rootChildren,
    };
  } catch (err) {
    return {
      ok: false,
      error: `Impossible de lire le code : ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

/** Generate a Discord-friendly markdown text summary of the weapon build */
export function formatBuildTextSummary(
  buildName: string,
  stats: ComputedBuildStats,
  shareCode: string,
): string {
  const lines: string[] = [];
  const fwName = getItemName(stats.firearm);
  lines.push(`**${buildName || fwName}** — *${fwName}* (${getCaliberLabel(stats.firearm.cal)})`);
  lines.push(
    `• Précision : ${stats.effectiveMoa !== null ? `${stats.effectiveMoa.toFixed(2)} MOA` : "—"} | Recul : ${formatSignedPercent(stats.recoilControl)} | Ergo : ${formatSignedPercent(stats.ergonomics)} | Bouche : ${formatSignedPercent(stats.muzzleEfficiency)}`,
  );
  lines.push(
    `• Poids : ${formatWeightKg(stats.unloadedWeight)}${stats.ammoWeight > 0 ? ` (${formatWeightKg(stats.loadedWeight)} chargé)` : ""} | Coût : ${formatUsdPrice(stats.totalPrice)} | Cadence : ${stats.effectiveFireRate} RPM | Vélocité : ${stats.effectiveMuzzleVelocity} m/s`,
  );
  if (stats.loudnessReduction !== 0) {
    lines.push(
      `• Son : ${formatSignedPercent(stats.loudnessReduction)} (~${stats.effectiveNoiseDb} dB)`,
    );
  }
  if (stats.ammo) {
    lines.push(
      `• Munition : ${getItemName(stats.ammo)} (${stats.ammo.vel} m/s, arrêté par ${formatArmorClass(stats.ammo.armor)})`,
    );
  }
  lines.push("");
  lines.push("**Pièces montées :**");
  for (const mp of stats.mountedParts) {
    if (mp.welded) continue;
    const bestV = getBestVendorOffer(mp.part.v);
    const src = bestV ? `${bestV.v} R.${bestV.r} (${formatUsdPrice(bestV.p)})` : "Butin uniquement";
    lines.push(`${"  ".repeat(mp.depth)}- [${mp.slotLabel}] ${getItemName(mp.part)} — ${src}`);
  }
  if (stats.vendorRequirements.length > 0) {
    lines.push("");
    lines.push(
      `**Marchands requis :** ${stats.vendorRequirements.map((v) => `${v.vendor} R.${v.maxRank} (${formatUsdPrice(v.totalCost)})`).join(" • ")}${stats.lootOnlyItems.length > 0 ? ` • ${stats.lootOnlyItems.length} pièce(s) butin` : ""}`,
    );
  }
  lines.push("");
  lines.push(`**Code Lamang Companion :** \`${shareCode}\``);
  return lines.join("\n");
}
