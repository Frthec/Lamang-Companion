import type { CharacterProfile, TodoItem, TodoMode, WikiEntryMeta } from "../types";

export type HideoutCapabilityKey =
  | "heat_control"
  | "extraction_reaction"
  | "filtration_processing"
  | "analysis_precision"
  | "lab_storage"
  | "safety"
  | "compute_capacity"
  | "electronics_capability"
  | "mechanical_engineering"
  | "sensor_rf"
  | "workshop_storage"
  | "available_power";

export interface CapabilityMeta {
  label: string;
  shortLabel: string;
  unit?: string;
  room: string;
  providerStationIds: string[];
}

export const CAPABILITY_META: Record<HideoutCapabilityKey, CapabilityMeta> = {
  heat_control: {
    label: "Contrôle de la chaleur (Heat Control)",
    shortLabel: "Chaleur",
    room: "Laboratoire (Laboratory)",
    providerStationIds: ["lab_heat_source"],
  },
  extraction_reaction: {
    label: "Extraction et réaction (Extraction & Reaction)",
    shortLabel: "Extr./Réac.",
    room: "Laboratoire (Laboratory)",
    providerStationIds: ["lab_extraction", "lab_reaction"],
  },
  filtration_processing: {
    label: "Filtration et traitement (Filtration & Processing)",
    shortLabel: "Filtration",
    room: "Laboratoire (Laboratory)",
    providerStationIds: ["lab_filtration"],
  },
  analysis_precision: {
    label: "Analyse et précision (Analysis & Precision)",
    shortLabel: "Analyse",
    room: "Laboratoire (Laboratory)",
    providerStationIds: ["lab_glassware", "lab_analysis"],
  },
  lab_storage: {
    label: "Capacité de stockage — Labo (Storage Capacity)",
    shortLabel: "Stockage Labo",
    room: "Laboratoire (Laboratory)",
    providerStationIds: ["lab_storage"],
  },
  safety: {
    label: "Sécurité (Safety)",
    shortLabel: "Sécurité",
    room: "Laboratoire (Laboratory)",
    providerStationIds: ["lab_safety"],
  },
  compute_capacity: {
    label: "Capacité de calcul (Compute Capacity)",
    shortLabel: "Calcul",
    room: "Atelier électronique (Electronics Workshop)",
    providerStationIds: ["ws_hardware", "ws_software"],
  },
  electronics_capability: {
    label: "Capacité électronique (Electronics Capability)",
    shortLabel: "Électronique",
    room: "Atelier électronique (Electronics Workshop)",
    providerStationIds: ["ws_micro"],
  },
  mechanical_engineering: {
    label: "Ingénierie mécanique (Mechanical Engineering)",
    shortLabel: "Mécanique",
    room: "Atelier électronique (Electronics Workshop)",
    providerStationIds: ["ws_tools"],
  },
  sensor_rf: {
    label: "Capteurs et traitement RF (Sensor & RF Processing)",
    shortLabel: "RF",
    room: "Atelier électronique (Electronics Workshop)",
    providerStationIds: ["ws_rf"],
  },
  workshop_storage: {
    label: "Capacité de stockage — Atelier (Storage Capacity)",
    shortLabel: "Stockage Atelier",
    room: "Atelier électronique (Electronics Workshop)",
    providerStationIds: ["ws_storage"],
  },
  available_power: {
    label: "Énergie disponible (Available Power)",
    shortLabel: "Énergie",
    unit: "kW",
    room: "Local technique (Utility Room)",
    providerStationIds: ["util_generator"],
  },
};

export const HIDEOUT_ITEM_EN_TO_FR: Record<string, string> = {
  "$30,000 dollars": "30 000 $ (Dollars)",
  "$35,000 dollars": "35 000 $ (Dollars)",
  "$40,000 dollars": "40 000 $ (Dollars)",
  "$45,000 dollars": "45 000 $ (Dollars)",
  "analog indicator": "Indicateur analogique",
  "burner head": "Tête de brûleur",
  "cnc drill bits": "Forets CNC",
  "cpu": "Processeur (CPU)",
  "chemicals": "Produits chimiques",
  "circuit board": "Circuit imprimé",
  "civilian software": "Logiciel civil",
  "complex glass electrode": "Électrode en verre complexe",
  "construction material": "Matériaux de construction",
  "copper": "Cuivre",
  "crystal prism": "Prisme en cristal",
  "dynamo": "Dynamo",
  "electrical parts": "Composant électrique",
  "pièces électriques": "Composant électrique",
  "pieces electriques": "Composant électrique",
  "fabrics": "Tissus",
  "fine metal mesh": "Treillis métallique fin",
  "glass": "Verre",
  "graphics card": "Carte graphique",
  "hepa filter": "Filtre HEPA",
  "laboratory flask": "Flacon de laboratoire",
  "laser tube": "Tube laser",
  "mechanical parts": "Pièces mécaniques",
  "mechanical pipette": "Pipette mécanique",
  "microscope": "Microscope",
  "military software": "Logiciel militaire",
  "motherboard": "Carte mère",
  "motor oil": "Huile moteur",
  "multimeter": "Multimètre",
  "oscilloscope": "Oscilloscope",
  "pc fan": "Ventilateur PC",
  "plastics": "Plastique",
  "plumbing parts": "Pièces de plomberie",
  "power supply": "Bloc d'alimentation",
  "alimentation électrique": "Bloc d'alimentation",
  "alimentation electrique": "Bloc d'alimentation",
  "alimentation": "Bloc d'alimentation",
  "ram": "Mémoire vive (RAM)",
  "refrigerant": "Réfrigérant",
  "server cpu": "Processeur serveur",
  "signal generator": "Générateur de signal",
  "silicone sealant": "Mastic silicone",
  "soldering iron": "Fer à souder",
  "stainless steel sheet": "Tôle en acier inoxydable",
  "steel": "Acier",
  "tooling coolant": "Liquide de refroidissement d'usinage",
  "toolset": "Sacoche à outils",
  "boîte à outils": "Sacoche à outils",
  "boite a outils": "Sacoche à outils",
  "set d'outils": "Sacoche à outils",
  "vapor lamp": "Lampe à vapeur",
  "water pump": "Pompe à eau",
  "wood": "Bois",
  "zinc electrode": "Électrode en zinc",
};

export function normalizeHideoutItemName(name: string): string {
  const trimmed = name.trim();
  const mapped = HIDEOUT_ITEM_EN_TO_FR[trimmed.toLowerCase()];
  return mapped ?? trimmed;
}

export function formatSourcesNote(sources: Record<string, number>): string {
  return Object.entries(sources)
    .filter(([, qty]) => qty > 0)
    .map(([label, qty]) => `${label} (×${qty})`)
    .join(" • ");
}

export interface HideoutRequirement {
  item: string;
  enName?: string;
  qty: number;
  isDollars?: boolean;
}

export interface HideoutLevelDef {
  level: number;
  requirements: HideoutRequirement[];
  provides?: Partial<Record<HideoutCapabilityKey, number>>;
  requiredCapabilities?: Partial<Record<HideoutCapabilityKey, number>>;
}

export interface HideoutStationDef {
  id: string;
  room: string;
  name: string;
  levels: HideoutLevelDef[];
}

export interface HideoutStationProgress {
  level: number;
  /** Progression pour le niveau suivant : { [itemName]: quantité obtenue (ou 1 pour Dollars) } */
  collected: Record<string, number>;
}

export type HideoutModeMap = Record<string, HideoutStationProgress>;
export type HideoutState = Record<string, HideoutModeMap>;

export const HIDEOUT_STATIONS: HideoutStationDef[] = [
  // Laboratoire (Laboratory)
  {
    id: "lab_heat_source",
    room: "Laboratoire (Laboratory)",
    name: "Source de chaleur (Heat Source)",
    levels: [
      {
        level: 1,
        provides: { heat_control: 1 },
        requirements: [
          { item: "Acier", enName: "Steel", qty: 3 },
          { item: "Matériaux de construction", enName: "Construction Material", qty: 2 },
          { item: "Bois", enName: "Wood", qty: 1 },
        ],
      },
      {
        level: 2,
        provides: { heat_control: 1 },
        requiredCapabilities: { safety: 1 },
        requirements: [
          { item: "Acier", enName: "Steel", qty: 4 },
          { item: "Pièces de plomberie", enName: "Plumbing Parts", qty: 2 },
          { item: "Matériaux de construction", enName: "Construction Material", qty: 3 },
          { item: "Tête de brûleur", enName: "Burner Head", qty: 1 },
        ],
      },
      {
        level: 3,
        provides: { heat_control: 2 },
        requirements: [
          { item: "Acier", enName: "Steel", qty: 10 },
          { item: "Pièces de plomberie", enName: "Plumbing Parts", qty: 5 },
          { item: "Matériaux de construction", enName: "Construction Material", qty: 5 },
          { item: "Tête de brûleur", enName: "Burner Head", qty: 2 },
          { item: "Pièces mécaniques", enName: "Mechanical Parts", qty: 2 },
          { item: "40 000 $ (Dollars)", enName: "$40,000 Dollars", qty: 1, isDollars: true },
        ],
      },
    ],
  },
  {
    id: "lab_extraction",
    room: "Laboratoire (Laboratory)",
    name: "Cuve d'extraction (Extraction Vessel)",
    levels: [
      {
        level: 1,
        provides: { extraction_reaction: 2 },
        requiredCapabilities: { heat_control: 1 },
        requirements: [
          { item: "Acier", enName: "Steel", qty: 1 },
          { item: "Cuivre", enName: "Copper", qty: 1 },
          { item: "Pièces de plomberie", enName: "Plumbing Parts", qty: 1 },
          { item: "Indicateur analogique", enName: "Analog Indicator", qty: 1 },
        ],
      },
      {
        level: 2,
        provides: { extraction_reaction: 3 },
        requiredCapabilities: { heat_control: 2 },
        requirements: [
          { item: "Cuivre", enName: "Copper", qty: 5 },
          { item: "Pièces de plomberie", enName: "Plumbing Parts", qty: 1 },
          { item: "Indicateur analogique", enName: "Analog Indicator", qty: 1 },
          { item: "Pompe à eau", enName: "Water Pump", qty: 1 },
        ],
      },
    ],
  },
  {
    id: "lab_reaction",
    room: "Laboratoire (Laboratory)",
    name: "Récipient de réaction (Reaction Vessel)",
    levels: [
      {
        level: 1,
        provides: { extraction_reaction: 1 },
        requirements: [
          { item: "Plastique", enName: "Plastics", qty: 2 },
          { item: "Matériaux de construction", enName: "Construction Material", qty: 1 },
          { item: "Mastic silicone", enName: "Silicone Sealant", qty: 1 },
        ],
      },
      {
        level: 2,
        provides: { extraction_reaction: 1 },
        requirements: [
          { item: "Acier", enName: "Steel", qty: 4 },
          { item: "Produits chimiques", enName: "Chemicals", qty: 2 },
          { item: "Électrode en zinc", enName: "Zinc Electrode", qty: 1 },
        ],
      },
      {
        level: 3,
        provides: { extraction_reaction: 2 },
        requirements: [
          { item: "Acier", enName: "Steel", qty: 12 },
          { item: "Tôle en acier inoxydable", enName: "Stainless Steel Sheet", qty: 3 },
          { item: "Pièces mécaniques", enName: "Mechanical Parts", qty: 6 },
          { item: "45 000 $ (Dollars)", enName: "$45,000 Dollars", qty: 1, isDollars: true },
        ],
      },
    ],
  },
  {
    id: "lab_filtration",
    room: "Laboratoire (Laboratory)",
    name: "Filtration (Filtration)",
    levels: [
      {
        level: 1,
        provides: { filtration_processing: 1 },
        requiredCapabilities: { extraction_reaction: 1 },
        requirements: [
          { item: "Bois", enName: "Wood", qty: 2 },
          { item: "Tissus", enName: "Fabrics", qty: 4 },
        ],
      },
      {
        level: 2,
        provides: { filtration_processing: 1 },
        requirements: [
          { item: "Acier", enName: "Steel", qty: 3 },
          { item: "Treillis métallique fin", enName: "Fine Metal Mesh", qty: 3 },
        ],
      },
    ],
  },
  {
    id: "lab_analysis",
    room: "Laboratoire (Laboratory)",
    name: "Analyse (Analysis)",
    levels: [
      {
        level: 1,
        provides: { analysis_precision: 3 },
        requiredCapabilities: { analysis_precision: 1, available_power: 1 },
        requirements: [
          { item: "Plastique", enName: "Plastics", qty: 2 },
          { item: "Composant électrique", enName: "Electrical Parts", qty: 1 },
          { item: "Circuit imprimé", enName: "Circuit Board", qty: 1 },
          { item: "Électrode en verre complexe", enName: "Complex Glass Electrode", qty: 1 },
        ],
      },
      {
        level: 2,
        provides: { analysis_precision: 2 },
        requiredCapabilities: { analysis_precision: 5, available_power: 1 },
        requirements: [
          { item: "Plastique", enName: "Plastics", qty: 2 },
          { item: "Composant électrique", enName: "Electrical Parts", qty: 4 },
          { item: "Circuit imprimé", enName: "Circuit Board", qty: 3 },
          { item: "Pièces mécaniques", enName: "Mechanical Parts", qty: 2 },
          { item: "Lampe à vapeur", enName: "Vapor Lamp", qty: 1 },
          { item: "Prisme en cristal", enName: "Crystal Prism", qty: 1 },
          { item: "35 000 $ (Dollars)", enName: "$35,000 Dollars", qty: 1, isDollars: true },
        ],
      },
    ],
  },
  {
    id: "lab_glassware",
    room: "Laboratoire (Laboratory)",
    name: "Verrerie (Glassware)",
    levels: [
      {
        level: 1,
        provides: { analysis_precision: 1 },
        requirements: [
          { item: "Verre", enName: "Glass", qty: 1 },
          { item: "Plastique", enName: "Plastics", qty: 1 },
          { item: "Flacon de laboratoire", enName: "Laboratory Flask", qty: 1 },
        ],
      },
      {
        level: 2,
        provides: { analysis_precision: 2 },
        requirements: [
          { item: "Verre", enName: "Glass", qty: 2 },
          { item: "Plastique", enName: "Plastics", qty: 1 },
          { item: "Flacon de laboratoire", enName: "Laboratory Flask", qty: 1 },
          { item: "Pipette mécanique", enName: "Mechanical Pipette", qty: 1 },
        ],
      },
    ],
  },
  {
    id: "lab_storage",
    room: "Laboratoire (Laboratory)",
    name: "Équipement de stockage — Labo (Storage Equipment)",
    levels: [
      {
        level: 1,
        provides: { lab_storage: 1 },
        requiredCapabilities: { available_power: 1 },
        requirements: [
          { item: "Acier", enName: "Steel", qty: 1 },
          { item: "Composant électrique", enName: "Electrical Parts", qty: 1 },
          { item: "Réfrigérant", enName: "Refrigerant", qty: 1 },
          { item: "Pièces de plomberie", enName: "Plumbing Parts", qty: 1 },
        ],
      },
      {
        level: 2,
        provides: { lab_storage: 3 },
        requiredCapabilities: { available_power: 1 },
        requirements: [
          { item: "Acier", enName: "Steel", qty: 3 },
          { item: "Verre", enName: "Glass", qty: 3 },
          { item: "Pièces de plomberie", enName: "Plumbing Parts", qty: 2 },
          { item: "Composant électrique", enName: "Electrical Parts", qty: 1 },
          { item: "Réfrigérant", enName: "Refrigerant", qty: 1 },
        ],
      },
      {
        level: 3,
        provides: { lab_storage: 2 },
        requiredCapabilities: { available_power: 1 },
        requirements: [
          { item: "Acier", enName: "Steel", qty: 6 },
          { item: "Verre", enName: "Glass", qty: 5 },
          { item: "Pièces de plomberie", enName: "Plumbing Parts", qty: 2 },
          { item: "Réfrigérant", enName: "Refrigerant", qty: 2 },
          { item: "Composant électrique", enName: "Electrical Parts", qty: 2 },
          { item: "Circuit imprimé", enName: "Circuit Board", qty: 2 },
          { item: "45 000 $ (Dollars)", enName: "$45,000 Dollars", qty: 1, isDollars: true },
        ],
      },
    ],
  },
  {
    id: "lab_safety",
    room: "Laboratoire (Laboratory)",
    name: "Système de ventilation (Ventilation System)",
    levels: [
      {
        level: 1,
        provides: { safety: 1 },
        requiredCapabilities: { available_power: 1 },
        requirements: [
          { item: "Composant électrique", enName: "Electrical Parts", qty: 2 },
          { item: "Plastique", enName: "Plastics", qty: 2 },
          { item: "Ventilateur PC", enName: "PC Fan", qty: 2 },
        ],
      },
      {
        level: 2,
        provides: { safety: 2 },
        requiredCapabilities: { available_power: 2 },
        requirements: [
          { item: "Acier", enName: "Steel", qty: 10 },
          { item: "Composant électrique", enName: "Electrical Parts", qty: 5 },
          { item: "Pièces de plomberie", enName: "Plumbing Parts", qty: 5 },
          { item: "Ventilateur PC", enName: "PC Fan", qty: 3 },
          { item: "Filtre HEPA", enName: "HEPA Filter", qty: 1 },
          { item: "35 000 $ (Dollars)", enName: "$35,000 Dollars", qty: 1, isDollars: true },
        ],
      },
    ],
  },
  // Atelier électronique (Electronics Workshop)
  {
    id: "ws_hardware",
    room: "Atelier électronique (Electronics Workshop)",
    name: "Matériel informatique (Hardware)",
    levels: [
      {
        level: 1,
        provides: { compute_capacity: 1 },
        requiredCapabilities: { available_power: 1 },
        requirements: [
          { item: "Carte mère", enName: "Motherboard", qty: 1 },
          { item: "Carte graphique", enName: "Graphics Card", qty: 1 },
          { item: "Processeur (CPU)", enName: "CPU", qty: 1 },
          { item: "Ventilateur PC", enName: "PC Fan", qty: 1 },
          { item: "Mémoire vive (RAM)", enName: "RAM", qty: 1 },
          { item: "Bloc d'alimentation", enName: "Power Supply", qty: 1 },
        ],
      },
      {
        level: 2,
        provides: { compute_capacity: 2 },
        requiredCapabilities: { available_power: 1 },
        requirements: [
          { item: "Carte mère", enName: "Motherboard", qty: 1 },
          { item: "Carte graphique", enName: "Graphics Card", qty: 1 },
          { item: "Processeur (CPU)", enName: "CPU", qty: 1 },
          { item: "Pièces de plomberie", enName: "Plumbing Parts", qty: 2 },
          { item: "Mémoire vive (RAM)", enName: "RAM", qty: 3 },
          { item: "Bloc d'alimentation", enName: "Power Supply", qty: 1 },
        ],
      },
      {
        level: 3,
        provides: { compute_capacity: 2 },
        requiredCapabilities: { available_power: 1 },
        requirements: [
          { item: "Carte mère", enName: "Motherboard", qty: 1 },
          { item: "Processeur serveur", enName: "Server CPU", qty: 1 },
          { item: "Composant électrique", enName: "Electrical Parts", qty: 5 },
          { item: "Mémoire vive (RAM)", enName: "RAM", qty: 4 },
          { item: "Bloc d'alimentation", enName: "Power Supply", qty: 1 },
          { item: "45 000 $ (Dollars)", enName: "$45,000 Dollars", qty: 1, isDollars: true },
        ],
      },
    ],
  },
  {
    id: "ws_software",
    room: "Atelier électronique (Electronics Workshop)",
    name: "Logiciels (Software)",
    levels: [
      {
        level: 1,
        provides: { compute_capacity: 2 },
        requiredCapabilities: { compute_capacity: 1 },
        requirements: [
          { item: "Logiciel civil", enName: "Civilian Software", qty: 3 },
          { item: "Logiciel militaire", enName: "Military Software", qty: 1 },
        ],
      },
      {
        level: 2,
        provides: { compute_capacity: 2 },
        requiredCapabilities: { compute_capacity: 5 },
        requirements: [
          { item: "Logiciel civil", enName: "Civilian Software", qty: 6 },
          { item: "Logiciel militaire", enName: "Military Software", qty: 2 },
          { item: "Carte graphique", enName: "Graphics Card", qty: 1 },
        ],
      },
    ],
  },
  {
    id: "ws_micro",
    room: "Atelier électronique (Electronics Workshop)",
    name: "Micro-électronique (Micro Electronics)",
    levels: [
      {
        level: 1,
        provides: { electronics_capability: 1 },
        requirements: [
          { item: "Fer à souder", enName: "Soldering Iron", qty: 1 },
          { item: "Multimètre", enName: "Multimeter", qty: 1 },
          { item: "Sacoche à outils", enName: "Toolset", qty: 1 },
          { item: "Bloc d'alimentation", enName: "Power Supply", qty: 1 },
          { item: "Bois", enName: "Wood", qty: 1 },
        ],
      },
      {
        level: 2,
        provides: { electronics_capability: 2 },
        requiredCapabilities: { available_power: 2 },
        requirements: [
          { item: "Fer à souder", enName: "Soldering Iron", qty: 2 },
          { item: "Multimètre", enName: "Multimeter", qty: 1 },
          { item: "Bloc d'alimentation", enName: "Power Supply", qty: 1 },
          { item: "Oscilloscope", qty: 1 },
          { item: "Composant électrique", enName: "Electrical Parts", qty: 4 },
        ],
      },
      {
        level: 3,
        provides: { electronics_capability: 3 },
        requiredCapabilities: { available_power: 1 },
        requirements: [
          { item: "Microscope", qty: 1 },
          { item: "Multimètre", enName: "Multimeter", qty: 1 },
          { item: "Circuit imprimé", enName: "Circuit Board", qty: 2 },
          { item: "Bloc d'alimentation", enName: "Power Supply", qty: 1 },
          { item: "Oscilloscope", qty: 1 },
          { item: "Composant électrique", enName: "Electrical Parts", qty: 5 },
          { item: "35 000 $ (Dollars)", enName: "$35,000 Dollars", qty: 1, isDollars: true },
        ],
      },
    ],
  },
  {
    id: "ws_tools",
    room: "Atelier électronique (Electronics Workshop)",
    name: "Machines-outils (Machine Tools)",
    levels: [
      {
        level: 1,
        provides: { mechanical_engineering: 1 },
        requirements: [
          { item: "Bois", enName: "Wood", qty: 1 },
          { item: "Acier", enName: "Steel", qty: 1 },
          { item: "Sacoche à outils", enName: "Toolset", qty: 1 },
        ],
      },
      {
        level: 2,
        provides: { mechanical_engineering: 2 },
        requiredCapabilities: { available_power: 2 },
        requirements: [
          { item: "Acier", enName: "Steel", qty: 3 },
          { item: "Pièces mécaniques", enName: "Mechanical Parts", qty: 2 },
          { item: "Composant électrique", enName: "Electrical Parts", qty: 1 },
          { item: "Liquide de refroidissement d'usinage", enName: "Tooling Coolant", qty: 1 },
          { item: "Forets CNC", enName: "CNC Drill Bits", qty: 1 },
        ],
      },
    ],
  },
  {
    id: "ws_rf",
    room: "Atelier électronique (Electronics Workshop)",
    name: "Capteurs RF (RF Sensors)",
    levels: [
      {
        level: 1,
        provides: { sensor_rf: 1 },
        requiredCapabilities: { available_power: 1 },
        requirements: [
          { item: "Bois", enName: "Wood", qty: 1 },
          { item: "Acier", enName: "Steel", qty: 1 },
          { item: "Composant électrique", enName: "Electrical Parts", qty: 1 },
          { item: "Générateur de signal", enName: "Signal Generator", qty: 1 },
          { item: "Fer à souder", enName: "Soldering Iron", qty: 1 },
        ],
      },
      {
        level: 2,
        provides: { sensor_rf: 2 },
        requiredCapabilities: { available_power: 1 },
        requirements: [
          { item: "Acier", enName: "Steel", qty: 6 },
          { item: "Pièces mécaniques", enName: "Mechanical Parts", qty: 2 },
          { item: "Composant électrique", enName: "Electrical Parts", qty: 4 },
          { item: "Générateur de signal", enName: "Signal Generator", qty: 1 },
          { item: "Oscilloscope", qty: 1 },
          { item: "Tube laser", enName: "Laser Tube", qty: 1 },
          { item: "30 000 $ (Dollars)", enName: "$30,000 Dollars", qty: 1, isDollars: true },
        ],
      },
    ],
  },
  {
    id: "ws_storage",
    room: "Atelier électronique (Electronics Workshop)",
    name: "Équipement de stockage — Atelier (Storage Equipment)",
    levels: [
      {
        level: 1,
        provides: { workshop_storage: 1 },
        requirements: [
          { item: "Bois", enName: "Wood", qty: 1 },
          { item: "Pièces mécaniques", enName: "Mechanical Parts", qty: 1 },
        ],
      },
      {
        level: 2,
        provides: { workshop_storage: 3 },
        requirements: [
          { item: "Acier", enName: "Steel", qty: 9 },
          { item: "Pièces mécaniques", enName: "Mechanical Parts", qty: 3 },
        ],
      },
      {
        level: 3,
        provides: { workshop_storage: 2 },
        requirements: [
          { item: "Acier", enName: "Steel", qty: 12 },
          { item: "Pièces mécaniques", enName: "Mechanical Parts", qty: 6 },
          { item: "Tôle en acier inoxydable", enName: "Stainless Steel Sheet", qty: 4 },
          { item: "30 000 $ (Dollars)", enName: "$30,000 Dollars", qty: 1, isDollars: true },
        ],
      },
    ],
  },
  // Local technique (Utility Room)
  {
    id: "util_generator",
    room: "Local technique (Utility Room)",
    name: "Générateur (Generator)",
    levels: [
      {
        level: 1,
        provides: { available_power: 9 },
        requirements: [
          { item: "Acier", enName: "Steel", qty: 1 },
          { item: "Pièces mécaniques", enName: "Mechanical Parts", qty: 1 },
          { item: "Huile moteur", enName: "Motor Oil", qty: 1 },
          { item: "Dynamo", qty: 1 },
        ],
      },
      {
        level: 2,
        provides: { available_power: 9 },
        requirements: [
          { item: "Acier", enName: "Steel", qty: 2 },
          { item: "Pièces mécaniques", enName: "Mechanical Parts", qty: 2 },
          { item: "Huile moteur", enName: "Motor Oil", qty: 1 },
          { item: "Dynamo", qty: 1 },
          { item: "Pièces de plomberie", enName: "Plumbing Parts", qty: 1 },
          { item: "Composant électrique", enName: "Electrical Parts", qty: 1 },
        ],
      },
    ],
  },
];

export interface CapabilityCheck {
  key: HideoutCapabilityKey;
  label: string;
  shortLabel: string;
  unit?: string;
  current: number;
  required: number;
  met: boolean;
  providerStationIds: string[];
}

export function computeHideoutCapabilities(
  modeState: Record<string, HideoutStationProgress>,
): {
  caps: Record<HideoutCapabilityKey, number>;
  powerProduced: number;
  powerUsed: number;
} {
  const caps: Record<HideoutCapabilityKey, number> = {
    heat_control: 0,
    extraction_reaction: 0,
    filtration_processing: 0,
    analysis_precision: 0,
    lab_storage: 0,
    safety: 0,
    compute_capacity: 0,
    electronics_capability: 0,
    mechanical_engineering: 0,
    sensor_rf: 0,
    workshop_storage: 0,
    available_power: 0,
  };
  let powerProduced = 0;
  let powerUsed = 0;

  for (const st of HIDEOUT_STATIONS) {
    const builtLevel = modeState[st.id]?.level || 0;
    for (const lvlDef of st.levels) {
      if (lvlDef.level <= builtLevel) {
        if (lvlDef.provides) {
          for (const [k, val] of Object.entries(lvlDef.provides)) {
            const key = k as HideoutCapabilityKey;
            const amount = val || 0;
            if (key === "available_power") {
              powerProduced += amount;
            } else {
              caps[key] += amount;
            }
          }
        }
        if (lvlDef.requiredCapabilities?.available_power) {
          powerUsed += lvlDef.requiredCapabilities.available_power;
        }
      }
    }
  }

  caps.available_power = powerProduced - powerUsed;
  return { caps, powerProduced, powerUsed };
}

export function checkLevelCapabilities(
  nextLevelDef: HideoutLevelDef | undefined,
  caps: Record<HideoutCapabilityKey, number>,
): CapabilityCheck[] {
  if (!nextLevelDef?.requiredCapabilities) return [];
  const checks: CapabilityCheck[] = [];
  for (const [k, reqVal] of Object.entries(nextLevelDef.requiredCapabilities)) {
    if (!reqVal) continue;
    const key = k as HideoutCapabilityKey;
    const meta = CAPABILITY_META[key];
    const current = caps[key] || 0;
    checks.push({
      key,
      label: meta.label,
      shortLabel: meta.shortLabel,
      unit: meta.unit,
      current,
      required: reqVal,
      met: current >= reqVal,
      providerStationIds: meta.providerStationIds,
    });
  }
  return checks;
}

export function formatProvidesSummary(
  provides?: Partial<Record<HideoutCapabilityKey, number>>,
): string {
  if (!provides) return "";
  const parts: string[] = [];
  for (const [k, val] of Object.entries(provides)) {
    if (!val) continue;
    const meta = CAPABILITY_META[k as HideoutCapabilityKey];
    const unit = meta.unit ? ` ${meta.unit}` : "";
    parts.push(`+${val}${unit} ${meta.shortLabel}`);
  }
  return parts.join(", ");
}

export function createEmptyCharacterHideout(): HideoutModeMap {
  const emptyMode: HideoutModeMap = {};
  for (const st of HIDEOUT_STATIONS) {
    emptyMode[st.id] = { level: 0, collected: {} };
  }
  return emptyMode;
}

export function createEmptyHideoutState(characterIds: string[] = ["PVE", "PVP"]): HideoutState {
  const state: HideoutState = {};
  for (const id of characterIds) {
    state[id] = createEmptyCharacterHideout();
  }
  return state;
}

export function normalizeLoadedHideoutState(
  raw: unknown,
  characterIds: string[] = ["PVE", "PVP"],
): HideoutState {
  const state: HideoutState = createEmptyHideoutState(characterIds);
  if (!raw || typeof raw !== "object") return state;
  const obj = raw as Record<string, unknown>;
  const allKeys = Array.from(new Set([...characterIds, ...Object.keys(obj)]));

  for (const charId of allKeys) {
    const modeObj = obj[charId];
    if (!state[charId]) state[charId] = createEmptyCharacterHideout();
    if (modeObj && typeof modeObj === "object") {
      for (const st of HIDEOUT_STATIONS) {
        const entry = (modeObj as Record<string, unknown>)[st.id] as
          | { level?: number; collected?: Record<string, number> }
          | undefined;
        if (entry && typeof entry === "object") {
          const maxLvl = st.levels.length;
          const rawLvl = Number(entry.level);
          const lvl = Math.max(
            0,
            Math.min(maxLvl, Number.isFinite(rawLvl) ? Math.floor(rawLvl) : 0),
          );
          const collected: Record<string, number> = {};
          if (entry.collected && typeof entry.collected === "object") {
            for (const [k, v] of Object.entries(entry.collected)) {
              const frKey = normalizeHideoutItemName(k);
              const rawQty = Number(v);
              const safeQty = Number.isFinite(rawQty) ? Math.floor(rawQty) : 0;
              collected[frKey] = Math.max(
                collected[frKey] || 0,
                Math.max(0, safeQty),
              );
            }
          }
          state[charId][st.id] = { level: lvl, collected };
        }
      }
    }
  }
  return state;
}

export function getTodoCharacterId(item: TodoItem): string {
  return item.characterId || item.mode;
}

export function getStationProgressPercent(
  station: HideoutStationDef,
  prog: HideoutStationProgress,
): { percent: number; nextLevelDef?: HideoutLevelDef; missingList: string[] } {
  const nextLevelDef = station.levels.find((l) => l.level === prog.level + 1);
  if (!nextLevelDef) {
    return { percent: 100, nextLevelDef: undefined, missingList: [] };
  }
  let totalWeight = 0;
  let doneWeight = 0;
  const missingList: string[] = [];
  for (const req of nextLevelDef.requirements) {
    const have = Math.min(req.qty, Math.max(0, prog.collected[req.item] || 0));
    totalWeight += req.qty;
    doneWeight += have;
    if (have < req.qty) {
      missingList.push(
        req.isDollars ? req.item : `${req.qty - have}× ${req.item}`,
      );
    }
  }
  const percent =
    totalWeight > 0 ? Math.round((doneWeight / totalWeight) * 100) : 100;
  return { percent, nextLevelDef, missingList };
}

export function mergeDuplicateTodos(items: TodoItem[]): {
  merged: TodoItem[];
  mergedCount: number;
} {
  const result: TodoItem[] = [];
  const openMap = new Map<string, number>();
  let mergedCount = 0;

  for (const rawItem of items) {
    const normTitle = normalizeHideoutItemName(rawItem.title);
    const item: TodoItem = { ...rawItem, title: normTitle };
    if (item.done) {
      result.push(item);
      continue;
    }
    const charKey = getTodoCharacterId(item);
    const key = `${charKey}::${normTitle.toLowerCase()}`;
    const existingIdx = openMap.get(key);
    if (existingIdx === undefined) {
      openMap.set(key, result.length);
      result.push(item);
    } else {
      const prev = result[existingIdx];
      const mergedSources: Record<string, number> = {
        ...(prev.sources ??
          (prev.note
            ? { [prev.note]: prev.target }
            : { Manuel: prev.target })),
      };
      if (item.sources && Object.keys(item.sources).length > 0) {
        for (const [srcKey, qty] of Object.entries(item.sources)) {
          mergedSources[srcKey] = (mergedSources[srcKey] || 0) + qty;
        }
      } else {
        const srcKey = item.note?.trim() || "Manuel";
        mergedSources[srcKey] = (mergedSources[srcKey] || 0) + item.target;
      }
      const nextTarget = prev.target + item.target;
      const nextCurrent = prev.current + item.current;
      result[existingIdx] = {
        ...prev,
        current: nextCurrent,
        target: nextTarget,
        done: nextCurrent >= nextTarget,
        sources: mergedSources,
        note: formatSourcesNote(mergedSources),
        relativeEntryPath: prev.relativeEntryPath ?? item.relativeEntryPath,
        category: prev.category ?? item.category,
      };
      mergedCount++;
    }
  }

  return { merged: result, mergedCount };
}

export function buildMergedTodosFromStations(
  currentTodos: TodoItem[],
  stationsToAdd: { station: HideoutStationDef; prog: HideoutStationProgress }[],
  activeChar: CharacterProfile,
  wikiByName: Map<string, WikiEntryMeta>,
): { updated: TodoItem[]; touchedCount: number } {
  const mode = activeChar.mode;
  const characterId = activeChar.id;
  const updated = [...currentTodos];
  let touchedCount = 0;

  for (const { station, prog } of stationsToAdd) {
    const { nextLevelDef } = getStationProgressPercent(station, prog);
    if (!nextLevelDef) continue;
    const shortStationName = station.name.split(" (")[0];
    const sourceKey = `${shortStationName} Niv. ${nextLevelDef.level}`;

    for (const req of nextLevelDef.requirements) {
      const have = Math.min(req.qty, Math.max(0, prog.collected[req.item] || 0));
      const missing = Math.max(0, req.qty - have);
      if (missing <= 0) continue;

      const normTitle = req.item;
      const wikiMatch = !req.isDollars
        ? (wikiByName.get(req.item.toLowerCase()) ??
          (req.enName ? wikiByName.get(req.enName.toLowerCase()) : undefined))
        : undefined;

      const existingIdx = updated.findIndex((t) => {
        if (t.done || getTodoCharacterId(t) !== characterId) return false;
        const tNorm = normalizeHideoutItemName(t.title).toLowerCase();
        if (req.isDollars) {
          return tNorm === normTitle.toLowerCase() && t.note === sourceKey;
        }
        return (
          tNorm === normTitle.toLowerCase() ||
          (req.enName ? tNorm === req.enName.toLowerCase() : false)
        );
      });

      if (existingIdx >= 0) {
        const prev = updated[existingIdx];
        if (req.isDollars) {
          updated[existingIdx] = {
            ...prev,
            title: normTitle,
            current: 0,
            target: 1,
            done: false,
            note: sourceKey,
          };
        } else {
          const nextSources: Record<string, number> = {
            ...(prev.sources ??
              (prev.note && prev.note !== sourceKey
                ? { [prev.note]: prev.target }
                : !prev.note
                  ? { Manuel: prev.target }
                  : {})),
            [sourceKey]: missing,
          };
          const nextTarget = Object.values(nextSources).reduce(
            (sum, v) => sum + v,
            0,
          );
          const nextCurrent = Math.min(prev.current, nextTarget);
          updated[existingIdx] = {
            ...prev,
            title: normTitle,
            current: nextCurrent,
            target: nextTarget,
            done: nextCurrent >= nextTarget,
            sources: nextSources,
            note: formatSourcesNote(nextSources),
            relativeEntryPath: prev.relativeEntryPath ?? wikiMatch?.relativePath,
            category: prev.category ?? wikiMatch?.category ?? "Repère",
          };
        }
      } else {
        const initialSources = req.isDollars
          ? undefined
          : { [sourceKey]: missing };
        updated.unshift({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          title: normTitle,
          mode,
          characterId,
          current: 0,
          target: req.isDollars ? 1 : missing,
          done: false,
          sources: initialSources,
          note: req.isDollars ? sourceKey : formatSourcesNote(initialSources!),
          relativeEntryPath: wikiMatch?.relativePath,
          category: wikiMatch?.category ?? "Repère",
          createdAt: Date.now(),
        });
      }
      touchedCount++;
    }
  }

  return { updated, touchedCount };
}
