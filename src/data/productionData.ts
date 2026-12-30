import type { HideoutCapabilityKey } from "./hideoutData";

export type ProductionCategory =
  | "lab_production"
  | "lab_stims"
  | "ws_crafting"
  | "ws_disassembly";

export const PRODUCTION_CATEGORY_LABELS: Record<ProductionCategory, string> = {
  lab_production: "Laboratoire — Production",
  lab_stims: "Laboratoire — Stims",
  ws_crafting: "Atelier — Fabrication",
  ws_disassembly: "Atelier — Démontage",
};

export interface ProductionItemRef {
  /** Nom anglais (correspond au Wiki / gzwitems) */
  enName: string;
  /** Nom français affiché */
  frName: string;
  qty: number;
  /** Prix unitaire de vente (USD), null si non vendable / inconnu */
  unitPrice: number | null;
}

export interface ProductionRecipe {
  id: string;
  category: ProductionCategory;
  room: "Laboratoire" | "Atelier électronique";
  nameFr: string;
  nameEn: string;
  /** Durée affichée (ex: "2h", "1h30", "1s", "6h") */
  durationLabel: string;
  /** Durée en minutes (pour le calcul du profit/heure) */
  durationMinutes: number;
  /** Quête qui débloque la recette (si applicable) */
  unlockTask?: string;
  /** Lieu où trouver l'objet source (pour le démontage) */
  sourceLocation?: string;
  /** Nom du fichier image dans wiki/images/ (ex. "IMSI Catcher inspect.png") */
  imageFile?: string;
  /** Capacités du Repère requises */
  requiresCapabilities?: Partial<Record<HideoutCapabilityKey, number>>;
  /** Matériaux requis (ou objet source pour le démontage) */
  materials: ProductionItemRef[];
  /** Objets produits (ou obtenus au démontage) */
  outputs: ProductionItemRef[];
  /** Indique si l'objet produit est un outil non vendable */
  notSellable?: boolean;
}

/** Prix unitaires (USD) issus de gzwitems.com (v0.5 Rogue Ops) */
const P = {
  // Matériaux de production (Labo)
  "Opium Gum": 150,
  "Garden Lime": 15,
  "Ammonium Chloride": 45,
  "Purified Water": 30,
  "Citric Acid": 15,
  "Sulfuric Acid": 39.6,
  "Methylparaben": 90,
  "Saline": 15,
  "Acetic Anhydride": 75,
  "Sodium Carbonate": 36,
  "Chloroform": 45,
  "Sodium Citrate": 45,
  "Edetate Disodium": 75,
  "Ether": 90,
  "Hydrochloric Acid": 150,
  "Ethyl Alcohol": 90,
  "Low-Quality Morphine Base": 2000,
  "Medium-Quality Morphine Base": 3200,
  "High-Quality Morphine Base": 4500,

  // Matériaux de fabrication (Stims Labo)
  "Empty Autoinjector": 15,
  "Methylene Blue": 30,
  "Vitamin B12": 30,
  "Iron Sucrose": 30,
  "Glucose": 15,
  "Theophylline": 30,
  "Human Growth Hormone": 30,
  "Bromopyridine": 30,
  "Aniline": 30,
  "Methanol": 30,
  "Bone Density Stimulant": 30,

  // Produits finis (Labo)
  "10% Morphine Solution": 8000,
  "Stabilized Morphine Sulfate Liquid": 12000,
  "Gray Heroin": 14000,
  "USP Morphine Sulfate": 17000,
  "Pure White Heroin": 19500,
  "DT-0X": 180,
  "EPO": 219,
  "Fenethylline": 29.1,
  "HpR 3-S": 285,
  "Methylphenidate": 63,
  "Morphine": 135,
  "ORI-12": 255,
  "Strychnine": 180,

  // Matériaux & produits (Atelier électronique)
  "Electrical Parts": 60,
  "Civilian Software": 75,
  "Military Software": 75,
  "Circuit Board": 45,
  "CPU": 90,
  "Multi-Bus Converter": 4000,
  "CPU Card": 4000,
  "Spoofing ASIC Module": 4000,
  "FPGA Module": 6000,
  "Avionics Processor Board": 6000,
  "Server RAM Module": 6000,
  "Oven-Controlled Crystal Oscillator": 9000,
  "High-Speed Digital Processor Board": 9000,
  "Digital Synthesis Engine": 9000,
  "Basic Tracking Tag": 104.7,
  "Tracking Tag": 194.7,
  "Advanced Tracking Tag": 269.7,

  // Sources de démontage
  "Artillery Ballistic Calculator": 8000,
  "IMSI Catcher": 8000,
  "UNLRA Field Terminal": 8000,
  "Baget-53-31 Onboard Computer": 12000,
  "Manpack Tactical Radio": 12000,
  "ST1122 Storage Computer": 12000,
  "Chemical Munitions Container": 12000,
  "Drone Interceptor": 12000,
  "Missile Seeker Head": 12000,
  "Counter IED/Jammer Unit": 18000,
  "Portable SATCOM Terminal": 18000,
  "Radar Signal Processor": 18000,
  "Chemical Containment Container": 18000,
  "Last Line Defense Container": 18000,
  "Radioisotope Fuel Cell": 18000,

  // Rendements de démontage
  "LAF Artillery Data Logs": 8000,
  "Incriminating Phone Logs": 8000,
  "UNLRA Relief Manifest": 8000,
  "Flight Data Drive": 12000,
  "Encryption Key Drive": 12000,
  "Incriminating Data Drive": 12000,
  "Sarin Canister": 22500,
  "AI Targeting Module": 22500,
  "Missile Guidance Circuit": 16875,
  "Electronic Warfare Configuration Drive": 18000,
  "Uplink Credentials Drive": 18000,
  "Deep-Space Observation Data Drive": 18000,
  "Biohazard Canister": 40000,
  "Nerve Gas Canister": 40000,
  "Plutonium Canister": 40000,
} as const;

type PricedKey = keyof typeof P;

function item(enName: PricedKey, frName: string, qty = 1): ProductionItemRef {
  return { enName, frName, qty, unitPrice: P[enName] };
}

function unpricedItem(enName: string, frName: string, qty = 1): ProductionItemRef {
  return { enName, frName, qty, unitPrice: null };
}

export const PRODUCTION_RECIPES: ProductionRecipe[] = [
  // =========================================================================
  // LABORATOIRE — PRODUCTION CHIMIQUE
  // =========================================================================
  {
    id: "prod_low_morphine_base",
    category: "lab_production",
    room: "Laboratoire",
    nameFr: "Base de morphine basse qualité",
    nameEn: "Low-Quality Morphine Base",
    durationLabel: "1h",
    durationMinutes: 60,
    unlockTask: "Validation du concept (Lab Rat)",
    requiresCapabilities: {
      heat_control: 1,
      extraction_reaction: 3,
      filtration_processing: 1,
      safety: 1,
    },
    materials: [
      item("Opium Gum", "Gomme d'opium"),
      item("Garden Lime", "Chaux agricole"),
      item("Ammonium Chloride", "Chlorure d'ammonium"),
      item("Purified Water", "Eau purifiée"),
    ],
    outputs: [item("Low-Quality Morphine Base", "Base de morphine basse qualité")],
  },
  {
    id: "prod_med_morphine_base",
    category: "lab_production",
    room: "Laboratoire",
    nameFr: "Base de morphine qualité moyenne",
    nameEn: "Medium-Quality Morphine Base",
    durationLabel: "1h30",
    durationMinutes: 90,
    unlockTask: "Perfectionner le processus (Lab Rat)",
    requiresCapabilities: {
      heat_control: 2,
      extraction_reaction: 7,
      filtration_processing: 1,
    },
    materials: [
      item("Opium Gum", "Gomme d'opium"),
      item("Garden Lime", "Chaux agricole"),
      item("Ammonium Chloride", "Chlorure d'ammonium"),
      item("Purified Water", "Eau purifiée"),
    ],
    outputs: [item("Medium-Quality Morphine Base", "Base de morphine qualité moyenne")],
  },
  {
    id: "prod_high_morphine_base",
    category: "lab_production",
    room: "Laboratoire",
    nameFr: "Base de morphine haute qualité",
    nameEn: "High-Quality Morphine Base",
    durationLabel: "2h",
    durationMinutes: 120,
    unlockTask: "Des standards plus élevés (Lab Rat)",
    requiresCapabilities: {
      heat_control: 4,
      extraction_reaction: 8,
    },
    materials: [
      item("Opium Gum", "Gomme d'opium"),
      item("Garden Lime", "Chaux agricole"),
      item("Ammonium Chloride", "Chlorure d'ammonium"),
      item("Purified Water", "Eau purifiée"),
    ],
    outputs: [item("High-Quality Morphine Base", "Base de morphine haute qualité")],
  },
  {
    id: "prod_10_morphine_solution",
    category: "lab_production",
    room: "Laboratoire",
    nameFr: "Solution de morphine 10 %",
    nameEn: "10% Morphine Solution",
    durationLabel: "1h30",
    durationMinutes: 90,
    unlockTask: "Moyens de production (Lab Rat)",
    requiresCapabilities: {
      analysis_precision: 1,
      lab_storage: 1,
    },
    materials: [
      item("Low-Quality Morphine Base", "Base de morphine basse qualité"),
      item("Citric Acid", "Acide citrique"),
      item("Purified Water", "Eau purifiée"),
    ],
    outputs: [item("10% Morphine Solution", "Solution de morphine 10 %")],
  },
  {
    id: "prod_stabilized_morphine",
    category: "lab_production",
    room: "Laboratoire",
    nameFr: "Sulfate de morphine liquide stabilisé",
    nameEn: "Stabilized Morphine Sulfate Liquid",
    durationLabel: "2h",
    durationMinutes: 120,
    unlockTask: "Développement des opérations (Lab Rat)",
    requiresCapabilities: {
      analysis_precision: 3,
      lab_storage: 4,
    },
    materials: [
      item("Medium-Quality Morphine Base", "Base de morphine qualité moyenne"),
      item("Sulfuric Acid", "Acide sulfurique"),
      item("Methylparaben", "Méthylparabène"),
      item("Saline", "Solution saline"),
    ],
    outputs: [item("Stabilized Morphine Sulfate Liquid", "Sulfate de morphine liquide stabilisé")],
  },
  {
    id: "prod_gray_heroin",
    category: "lab_production",
    room: "Laboratoire",
    nameFr: "Héroïne grise",
    nameEn: "Gray Heroin",
    durationLabel: "2h",
    durationMinutes: 120,
    unlockTask: "Diversification (Vulture)",
    requiresCapabilities: {
      filtration_processing: 2,
      analysis_precision: 4,
    },
    materials: [
      item("Medium-Quality Morphine Base", "Base de morphine qualité moyenne"),
      item("Acetic Anhydride", "Anhydride acétique"),
      item("Sodium Carbonate", "Carbonate de sodium"),
      item("Chloroform", "Chloroforme"),
    ],
    outputs: [item("Gray Heroin", "Héroïne grise")],
  },
  {
    id: "prod_usp_morphine_sulfate",
    category: "lab_production",
    room: "Laboratoire",
    nameFr: "Sulfate de morphine USP",
    nameEn: "USP Morphine Sulfate",
    durationLabel: "2h30",
    durationMinutes: 150,
    unlockTask: "Le prix du progrès (Lab Rat)",
    requiresCapabilities: {
      lab_storage: 6,
    },
    materials: [
      item("High-Quality Morphine Base", "Base de morphine haute qualité"),
      item("Sulfuric Acid", "Acide sulfurique"),
      item("Sodium Citrate", "Citrate de sodium"),
      item("Edetate Disodium", "Édétate disodique"),
    ],
    outputs: [item("USP Morphine Sulfate", "Sulfate de morphine USP")],
  },
  {
    id: "prod_pure_white_heroin",
    category: "lab_production",
    room: "Laboratoire",
    nameFr: "Héroïne blanche pure",
    nameEn: "Pure White Heroin",
    durationLabel: "2h30",
    durationMinutes: 150,
    unlockTask: "Produit premium (Vulture)",
    requiresCapabilities: {
      filtration_processing: 2,
      analysis_precision: 8,
      safety: 3,
    },
    materials: [
      item("High-Quality Morphine Base", "Base de morphine haute qualité"),
      item("Acetic Anhydride", "Anhydride acétique"),
      item("Ether", "Éther"),
      item("Hydrochloric Acid", "Acide chlorhydrique"),
      item("Ethyl Alcohol", "Alcool éthylique"),
    ],
    outputs: [item("Pure White Heroin", "Héroïne blanche pure")],
  },

  // =========================================================================
  // LABORATOIRE — STIMS / FABRICATION MÉDICALE
  // =========================================================================
  {
    id: "craft_dt0x",
    category: "lab_stims",
    room: "Laboratoire",
    nameFr: "DT-0X",
    nameEn: "DT-0X",
    durationLabel: "1s",
    durationMinutes: 1 / 60,
    unlockTask: "Nouvelle production : DT-0X (Lab Rat)",
    materials: [
      item("Empty Autoinjector", "Auto-injecteur vide"),
      item("Methylene Blue", "Bleu de méthylène"),
    ],
    outputs: [item("DT-0X", "DT-0X")],
  },
  {
    id: "craft_epo",
    category: "lab_stims",
    room: "Laboratoire",
    nameFr: "EPO",
    nameEn: "EPO",
    durationLabel: "1s",
    durationMinutes: 1 / 60,
    unlockTask: "Nouvelle production : EPO (Lab Rat)",
    materials: [
      item("Empty Autoinjector", "Auto-injecteur vide"),
      item("Vitamin B12", "Vitamine B12"),
      item("Iron Sucrose", "Saccharose de fer"),
    ],
    outputs: [item("EPO", "EPO")],
  },
  {
    id: "craft_fenethylline",
    category: "lab_stims",
    room: "Laboratoire",
    nameFr: "Fénéthylline",
    nameEn: "Fenethylline",
    durationLabel: "1s",
    durationMinutes: 1 / 60,
    unlockTask: "Nouvelle production : Fénéthylline (Lab Rat)",
    materials: [
      item("Glucose", "Glucose"),
      item("Theophylline", "Théophylline"),
    ],
    outputs: [item("Fenethylline", "Fénéthylline")],
  },
  {
    id: "craft_hpr3s",
    category: "lab_stims",
    room: "Laboratoire",
    nameFr: "HpR 3-S",
    nameEn: "HpR 3-S",
    durationLabel: "1s",
    durationMinutes: 1 / 60,
    unlockTask: "Nouvelle production : HpR 3-S (Lab Rat)",
    materials: [
      item("Empty Autoinjector", "Auto-injecteur vide"),
      item("Human Growth Hormone", "Hormone de croissance humaine"),
    ],
    outputs: [item("HpR 3-S", "HpR 3-S")],
  },
  {
    id: "craft_methylphenidate",
    category: "lab_stims",
    room: "Laboratoire",
    nameFr: "Méthylphénidate",
    nameEn: "Methylphenidate",
    durationLabel: "1s",
    durationMinutes: 1 / 60,
    unlockTask: "Nouvelle production : Méthylphénidate (Lab Rat)",
    materials: [
      item("Glucose", "Glucose"),
      item("Bromopyridine", "Bromopyridine"),
    ],
    outputs: [item("Methylphenidate", "Méthylphénidate")],
  },
  {
    id: "craft_morphine",
    category: "lab_stims",
    room: "Laboratoire",
    nameFr: "Morphine",
    nameEn: "Morphine",
    durationLabel: "1s",
    durationMinutes: 1 / 60,
    unlockTask: "Nouvelle production : Morphine (Lab Rat)",
    materials: [
      item("Empty Autoinjector", "Auto-injecteur vide"),
      item("High-Quality Morphine Base", "Base de morphine haute qualité"),
      item("Saline", "Solution saline"),
    ],
    outputs: [item("Morphine", "Morphine")],
  },
  {
    id: "craft_ori12",
    category: "lab_stims",
    room: "Laboratoire",
    nameFr: "ORI-12",
    nameEn: "ORI-12",
    durationLabel: "1s",
    durationMinutes: 1 / 60,
    unlockTask: "Nouvelle production : ORI-12 (Lab Rat)",
    materials: [
      item("Empty Autoinjector", "Auto-injecteur vide"),
      item("Bone Density Stimulant", "Stimulant de densité osseuse"),
    ],
    outputs: [item("ORI-12", "ORI-12")],
  },
  {
    id: "craft_strychnine",
    category: "lab_stims",
    room: "Laboratoire",
    nameFr: "Strychnine",
    nameEn: "Strychnine",
    durationLabel: "1s",
    durationMinutes: 1 / 60,
    unlockTask: "Nouvelle production : Strychnine (Lab Rat)",
    materials: [
      item("Empty Autoinjector", "Auto-injecteur vide"),
      item("Aniline", "Aniline"),
      item("Methanol", "Méthanol"),
    ],
    outputs: [item("Strychnine", "Strychnine")],
  },

  // =========================================================================
  // ATELIER ÉLECTRONIQUE — FABRICATION
  // =========================================================================
  {
    id: "craft_basic_tracking_tag",
    category: "ws_crafting",
    room: "Atelier électronique",
    nameFr: "Balise de suivi basique",
    nameEn: "Basic Tracking Tag",
    durationLabel: "1s",
    durationMinutes: 1 / 60,
    unlockTask: "Fondations techniques (Artisan)",
    materials: [
      item("Electrical Parts", "Composant électrique"),
      item("Civilian Software", "Logiciel civil"),
    ],
    outputs: [item("Basic Tracking Tag", "Balise de suivi basique")],
  },
  {
    id: "craft_tracking_tag",
    category: "ws_crafting",
    room: "Atelier électronique",
    nameFr: "Balise de suivi",
    nameEn: "Tracking Tag",
    durationLabel: "1s",
    durationMinutes: 1 / 60,
    unlockTask: "Ingénierie appliquée (Artisan)",
    materials: [
      item("Electrical Parts", "Composant électrique"),
      item("Civilian Software", "Logiciel civil"),
      item("Circuit Board", "Circuit imprimé"),
    ],
    outputs: [item("Tracking Tag", "Balise de suivi")],
  },
  {
    id: "craft_advanced_tracking_tag",
    category: "ws_crafting",
    room: "Atelier électronique",
    nameFr: "Balise de suivi avancée",
    nameEn: "Advanced Tracking Tag",
    durationLabel: "1s",
    durationMinutes: 1 / 60,
    unlockTask: "Travail de précision (Artisan)",
    materials: [
      item("Electrical Parts", "Composant électrique"),
      item("Military Software", "Logiciel militaire"),
      item("CPU", "Processeur (CPU)"),
    ],
    outputs: [item("Advanced Tracking Tag", "Balise de suivi avancée")],
  },
  {
    id: "craft_basic_hacking_tool",
    category: "ws_crafting",
    room: "Atelier électronique",
    nameFr: "Outil de piratage basique",
    nameEn: "Basic Hacking Tool",
    durationLabel: "1s",
    durationMinutes: 1 / 60,
    unlockTask: "Canaux ouverts (Artisan)",
    requiresCapabilities: {
      mechanical_engineering: 1,
      compute_capacity: 1,
    },
    notSellable: true,
    materials: [
      item("Multi-Bus Converter", "Convertisseur multi-bus"),
      item("CPU Card", "Carte CPU"),
      item("Spoofing ASIC Module", "Module ASIC d'usurpation"),
    ],
    outputs: [unpricedItem("Basic Hacking Tool", "Outil de piratage basique")],
  },
  {
    id: "craft_advanced_hacking_tool",
    category: "ws_crafting",
    room: "Atelier électronique",
    nameFr: "Outil de piratage avancé",
    nameEn: "Advanced Hacking Tool",
    durationLabel: "1s",
    durationMinutes: 1 / 60,
    unlockTask: "Une plus grande portée (Artisan)",
    requiresCapabilities: {
      compute_capacity: 5,
    },
    notSellable: true,
    materials: [
      item("FPGA Module", "Module FPGA"),
      item("Avionics Processor Board", "Carte processeur avionique"),
      item("Server RAM Module", "Module RAM serveur"),
    ],
    outputs: [unpricedItem("Advanced Hacking Tool", "Outil de piratage avancé")],
  },
  {
    id: "craft_superior_hacking_tool",
    category: "ws_crafting",
    room: "Atelier électronique",
    nameFr: "Outil de piratage supérieur",
    nameEn: "Superior Hacking Tool",
    durationLabel: "1s",
    durationMinutes: 1 / 60,
    unlockTask: "Libre accès (Artisan)",
    requiresCapabilities: {
      compute_capacity: 9,
    },
    notSellable: true,
    materials: [
      item("Oven-Controlled Crystal Oscillator", "Oscillateur à quartz thermostaté"),
      item("High-Speed Digital Processor Board", "Carte processeur numérique haute vitesse"),
      item("Digital Synthesis Engine", "Moteur de synthèse numérique"),
    ],
    outputs: [unpricedItem("Superior Hacking Tool", "Outil de piratage supérieur")],
  },

  // =========================================================================
  // ATELIER ÉLECTRONIQUE — DÉMONTAGE
  // =========================================================================
  {
    id: "dis_artillery_calc",
    category: "ws_disassembly",
    room: "Atelier électronique",
    nameFr: "Calculateur balistique d'artillerie",
    nameEn: "Artillery Ballistic Calculator",
    durationLabel: "4h",
    durationMinutes: 240,
    sourceLocation: "Scierie, YBL-1",
    imageFile: "Artillery Ballistic Calculator inspect.png",
    materials: [item("Artillery Ballistic Calculator", "Calculateur balistique d'artillerie")],
    outputs: [
      item("LAF Artillery Data Logs", "Journaux de données d'artillerie LAF"),
      item("CPU Card", "Carte CPU"),
    ],
  },
  {
    id: "dis_imsi_catcher",
    category: "ws_disassembly",
    room: "Atelier électronique",
    nameFr: "Intercepteur IMSI",
    nameEn: "IMSI Catcher",
    durationLabel: "4h",
    durationMinutes: 240,
    sourceLocation: "Aérodrome de Pha Lang, Hunter's Paradise",
    imageFile: "IMSI Catcher inspect.png",
    materials: [item("IMSI Catcher", "Intercepteur IMSI")],
    outputs: [
      item("Incriminating Phone Logs", "Journaux téléphoniques incriminants"),
      item("Spoofing ASIC Module", "Module ASIC d'usurpation"),
    ],
  },
  {
    id: "dis_unlra_terminal",
    category: "ws_disassembly",
    room: "Atelier électronique",
    nameFr: "Terminal de terrain UNLRA",
    nameEn: "UNLRA Field Terminal",
    durationLabel: "4h",
    durationMinutes: 240,
    sourceLocation: "Lagon bleu, Ban Pa",
    imageFile: "UNLRA Field Terminal inspect.png",
    materials: [item("UNLRA Field Terminal", "Terminal de terrain UNLRA")],
    outputs: [
      item("UNLRA Relief Manifest", "Manifeste humanitaire UNLRA"),
      item("Multi-Bus Converter", "Convertisseur multi-bus"),
    ],
  },
  {
    id: "dis_baget_computer",
    category: "ws_disassembly",
    room: "Atelier électronique",
    nameFr: "Ordinateur de bord Baget-53-31",
    nameEn: "Baget-53-31 Onboard Computer",
    durationLabel: "6h",
    durationMinutes: 360,
    sourceLocation: "Fort Narith",
    imageFile: "Baget-53-31 Onboard Computer inspect.png",
    materials: [item("Baget-53-31 Onboard Computer", "Ordinateur de bord Baget-53-31")],
    outputs: [
      item("Flight Data Drive", "Disque de données de vol"),
      item("Avionics Processor Board", "Carte processeur avionique"),
    ],
  },
  {
    id: "dis_manpack_radio",
    category: "ws_disassembly",
    room: "Atelier électronique",
    nameFr: "Radio tactique portable",
    nameEn: "Manpack Tactical Radio",
    durationLabel: "6h",
    durationMinutes: 360,
    sourceLocation: "Tiger Bay",
    imageFile: "Manpack Tactical Radio inspect.png",
    materials: [item("Manpack Tactical Radio", "Radio tactique portable")],
    outputs: [
      item("Encryption Key Drive", "Disque de clé de chiffrement"),
      item("FPGA Module", "Module FPGA"),
    ],
  },
  {
    id: "dis_st1122",
    category: "ws_disassembly",
    room: "Atelier électronique",
    nameFr: "Ordinateur de stockage ST1122",
    nameEn: "ST1122 Storage Computer",
    durationLabel: "6h",
    durationMinutes: 360,
    sourceLocation: "Midnight Sapphire",
    imageFile: "ST1122 Storage Computer inspect.png",
    materials: [item("ST1122 Storage Computer", "Ordinateur de stockage ST1122")],
    outputs: [
      item("Incriminating Data Drive", "Disque de données incriminantes"),
      item("Server RAM Module", "Module RAM serveur"),
    ],
  },
  {
    id: "dis_chem_munitions",
    category: "ws_disassembly",
    room: "Atelier électronique",
    nameFr: "Conteneur de munitions chimiques",
    nameEn: "Chemical Munitions Container",
    durationLabel: "6h",
    durationMinutes: 360,
    sourceLocation: "Tiger Bay",
    imageFile: "Chemical Munitions Container inspect.png",
    materials: [item("Chemical Munitions Container", "Conteneur de munitions chimiques")],
    outputs: [item("Sarin Canister", "Bidon de sarin")],
  },
  {
    id: "dis_drone_interceptor",
    category: "ws_disassembly",
    room: "Atelier électronique",
    nameFr: "Intercepteur de drone",
    nameEn: "Drone Interceptor",
    durationLabel: "6h",
    durationMinutes: 360,
    sourceLocation: "Midnight Sapphire",
    imageFile: "Drone Interceptor inspect.png",
    materials: [item("Drone Interceptor", "Intercepteur de drone")],
    outputs: [item("AI Targeting Module", "Module de ciblage IA")],
  },
  {
    id: "dis_missile_seeker",
    category: "ws_disassembly",
    room: "Atelier électronique",
    nameFr: "Tête chercheuse de missile",
    nameEn: "Missile Seeker Head",
    durationLabel: "6h",
    durationMinutes: 360,
    sourceLocation: "Fort Narith",
    imageFile: "Missile Seeker Head inspect.png",
    materials: [item("Missile Seeker Head", "Tête chercheuse de missile")],
    outputs: [item("Missile Guidance Circuit", "Circuit de guidage de missile")],
  },
  {
    id: "dis_counter_ied",
    category: "ws_disassembly",
    room: "Atelier électronique",
    nameFr: "Unité brouilleur / contre-IED",
    nameEn: "Counter IED/Jammer Unit",
    durationLabel: "8h",
    durationMinutes: 480,
    sourceLocation: "Northern Reach",
    imageFile: "Counter IED-Jammer Unit inspect.png",
    materials: [item("Counter IED/Jammer Unit", "Unité brouilleur / contre-IED")],
    outputs: [
      item("Electronic Warfare Configuration Drive", "Disque config. guerre électronique"),
      item("Digital Synthesis Engine", "Moteur de synthèse numérique"),
    ],
  },
  {
    id: "dis_satcom",
    category: "ws_disassembly",
    room: "Atelier électronique",
    nameFr: "Terminal SATCOM portable",
    nameEn: "Portable SATCOM Terminal",
    durationLabel: "8h",
    durationMinutes: 480,
    sourceLocation: "Sanctuaire de Lakevale",
    imageFile: "Portable SATCOM Terminal inspect.png",
    materials: [item("Portable SATCOM Terminal", "Terminal SATCOM portable")],
    outputs: [
      item("Uplink Credentials Drive", "Disque d'identifiants de liaison"),
      item("Oven-Controlled Crystal Oscillator", "Oscillateur à quartz thermostaté"),
    ],
  },
  {
    id: "dis_radar_processor",
    category: "ws_disassembly",
    room: "Atelier électronique",
    nameFr: "Processeur de signal radar",
    nameEn: "Radar Signal Processor",
    durationLabel: "8h",
    durationMinutes: 480,
    sourceLocation: "Radiotélescope RLSL-1",
    imageFile: "Radar Signal Processor inspect.png",
    materials: [item("Radar Signal Processor", "Processeur de signal radar")],
    outputs: [
      item("Deep-Space Observation Data Drive", "Disque de données d'observation spatiale"),
      item("High-Speed Digital Processor Board", "Carte processeur numérique haute vitesse"),
    ],
  },
  {
    id: "dis_chem_containment",
    category: "ws_disassembly",
    room: "Atelier électronique",
    nameFr: "Conteneur de confinement chimique",
    nameEn: "Chemical Containment Container",
    durationLabel: "8h",
    durationMinutes: 480,
    sourceLocation: "Sanctuaire de Lakevale",
    imageFile: "Chemical Containment Container inspect.png",
    materials: [item("Chemical Containment Container", "Conteneur de confinement chimique")],
    outputs: [item("Biohazard Canister", "Bidon biologique (Biohazard)")],
  },
  {
    id: "dis_last_line_defense",
    category: "ws_disassembly",
    room: "Atelier électronique",
    nameFr: "Conteneur de dernière ligne de défense",
    nameEn: "Last Line Defense Container",
    durationLabel: "8h",
    durationMinutes: 480,
    sourceLocation: "Radiotélescope RLSL-1",
    imageFile: "Last Line Defense Container inspect.png",
    materials: [item("Last Line Defense Container", "Conteneur de dernière ligne de défense")],
    outputs: [item("Nerve Gas Canister", "Bonbonne de gaz neurotoxique")],
  },
  {
    id: "dis_radioisotope",
    category: "ws_disassembly",
    room: "Atelier électronique",
    nameFr: "Pile à combustible radio-isotopique",
    nameEn: "Radioisotope Fuel Cell",
    durationLabel: "8h",
    durationMinutes: 480,
    sourceLocation: "Northern Reach",
    imageFile: "Radioisotope Fuel Cell inspect.png",
    materials: [item("Radioisotope Fuel Cell", "Pile à combustible radio-isotopique")],
    outputs: [item("Plutonium Canister", "Bidon de plutonium")],
  },
];

export function computeRecipeEconomics(recipe: ProductionRecipe): {
  outputValue: number | null;
  valuePerHour: number | null;
} {
  if (recipe.notSellable || recipe.outputs.every((o) => o.unitPrice === null)) {
    return {
      outputValue: null,
      valuePerHour: null,
    };
  }
  const outputValue = recipe.outputs.reduce(
    (sum, o) => sum + (o.unitPrice ?? 0) * o.qty,
    0,
  );
  const valuePerHour =
    recipe.durationMinutes >= 1
      ? Math.round((outputValue / recipe.durationMinutes) * 60)
      : null;
  return { outputValue, valuePerHour };
}

export function formatUsd(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  const hasDecimals = !Number.isInteger(rounded);
  return (
    rounded.toLocaleString("fr-FR", {
      minimumFractionDigits: hasDecimals ? 1 : 0,
      maximumFractionDigits: 2,
    }) + " $"
  );
}

export interface ProductionQuestNode {
  id: string;
  step: 1 | 2 | 3 | 4 | 5 | 6;
  trader: "Lab Rat" | "Vulture" | "Artisan" | "Turncoat";
  titleFr: string;
  titleEn: string;
  kind: "planque" | "export" | "contrebande";
  /** IDs des quêtes parentes (flèches entrantes) */
  parentIds: string[];
  /** Coût en dollars à fournir pour la quête (si applicable) */
  cashCost?: number;
  /** Récompense en dollars (pour tâches d'export / contrebande) */
  cashReward?: number;
  /** Texte de récompense spéciale (si pas de recette débloquée) */
  rewardNote?: string;
  /** Objectif texte court (si tâche de livraison/export) */
  objective?: string;
  /** Capacités du Repère requises pour valider la quête */
  requiresCapabilities?: Partial<Record<HideoutCapabilityKey, number>>;
  /** ID de la recette débloquée dans PRODUCTION_RECIPES */
  unlocksRecipeId?: string;
  /** Nom court de l'objet débloqué */
  unlocksLabel?: string;
}

export const PRODUCTION_QUEST_TREE: ProductionQuestNode[] = [
  // =========================================================================
  // ÉTAPE 1
  // =========================================================================
  {
    id: "q_proof_of_concept",
    step: 1,
    trader: "Lab Rat",
    titleFr: "Validation du concept",
    titleEn: "Proof of Concept",
    kind: "planque",
    parentIds: [],
    requiresCapabilities: {
      heat_control: 1,
      extraction_reaction: 3,
      filtration_processing: 1,
      safety: 1,
    },
    unlocksRecipeId: "prod_low_morphine_base",
    unlocksLabel: "Base de morphine basse qualité",
  },

  // =========================================================================
  // ÉTAPE 2
  // =========================================================================
  {
    id: "q_means_of_production",
    step: 2,
    trader: "Lab Rat",
    titleFr: "Moyens de production",
    titleEn: "Means of Production",
    kind: "planque",
    parentIds: ["q_proof_of_concept"],
    cashCost: 50000,
    requiresCapabilities: {
      analysis_precision: 1,
      lab_storage: 1,
    },
    unlocksRecipeId: "prod_10_morphine_solution",
    unlocksLabel: "Solution de morphine 10 %",
  },
  {
    id: "q_new_batch_epo",
    step: 2,
    trader: "Lab Rat",
    titleFr: "Nouvelle production : EPO",
    titleEn: "New Batch: EPO",
    kind: "planque",
    parentIds: ["q_proof_of_concept"],
    requiresCapabilities: {
      heat_control: 2,
    },
    unlocksRecipeId: "craft_epo",
    unlocksLabel: "EPO",
  },
  {
    id: "q_new_batch_ori12",
    step: 2,
    trader: "Lab Rat",
    titleFr: "Nouvelle production : ORI-12",
    titleEn: "New Batch: ORI-12",
    kind: "planque",
    parentIds: ["q_proof_of_concept"],
    requiresCapabilities: {
      extraction_reaction: 4,
    },
    unlocksRecipeId: "craft_ori12",
    unlocksLabel: "ORI-12",
  },
  {
    id: "q_new_batch_fenethylline",
    step: 2,
    trader: "Lab Rat",
    titleFr: "Nouvelle production : Fénéthylline",
    titleEn: "New Batch: Fenethylline",
    kind: "planque",
    parentIds: ["q_proof_of_concept"],
    requiresCapabilities: {
      analysis_precision: 1,
    },
    unlocksRecipeId: "craft_fenethylline",
    unlocksLabel: "Fénéthylline",
  },
  {
    id: "q_new_batch_methylphenidate",
    step: 2,
    trader: "Lab Rat",
    titleFr: "Nouvelle production : Méthylphénidate",
    titleEn: "New Batch: Methylphenidate",
    kind: "planque",
    parentIds: ["q_proof_of_concept"],
    requiresCapabilities: {
      lab_storage: 1,
    },
    unlocksRecipeId: "craft_methylphenidate",
    unlocksLabel: "Méthylphénidate",
  },

  // =========================================================================
  // ÉTAPE 3
  // =========================================================================
  {
    id: "q_supply_and_demand",
    step: 3,
    trader: "Lab Rat",
    titleFr: "L'offre et la demande",
    titleEn: "Supply and Demand",
    kind: "export",
    parentIds: ["q_means_of_production"],
    objective: "Fournir 5× Solution de morphine à 10 %",
    cashReward: 30000,
  },
  {
    id: "q_refining_process",
    step: 3,
    trader: "Lab Rat",
    titleFr: "Perfectionner le processus",
    titleEn: "Refining the Process",
    kind: "planque",
    parentIds: ["q_means_of_production"],
    requiresCapabilities: {
      extraction_reaction: 7,
      heat_control: 2,
    },
    unlocksRecipeId: "prod_med_morphine_base",
    unlocksLabel: "Base de morphine qualité moyenne",
  },

  // =========================================================================
  // ÉTAPE 4
  // =========================================================================
  {
    id: "q_expanding_operations",
    step: 4,
    trader: "Lab Rat",
    titleFr: "Développement des opérations",
    titleEn: "Expanding Operations",
    kind: "planque",
    parentIds: ["q_supply_and_demand"],
    cashCost: 150000,
    requiresCapabilities: {
      analysis_precision: 3,
      lab_storage: 4,
    },
    unlocksRecipeId: "prod_stabilized_morphine",
    unlocksLabel: "Sulfate de morphine liquide stabilisé",
  },
  {
    id: "q_diversification",
    step: 4,
    trader: "Vulture",
    titleFr: "Diversification",
    titleEn: "Diversification",
    kind: "planque",
    parentIds: ["q_supply_and_demand"],
    cashCost: 500000,
    requiresCapabilities: {
      filtration_processing: 2,
      analysis_precision: 3,
    },
    unlocksRecipeId: "prod_gray_heroin",
    unlocksLabel: "Héroïne grise",
  },
  {
    id: "q_new_batch_dt0x",
    step: 4,
    trader: "Lab Rat",
    titleFr: "Nouvelle production : DT-0X",
    titleEn: "New Batch: DT-0X",
    kind: "planque",
    parentIds: ["q_supply_and_demand"],
    requiresCapabilities: {
      extraction_reaction: 9,
    },
    unlocksRecipeId: "craft_dt0x",
    unlocksLabel: "DT-0X",
  },
  {
    id: "q_new_batch_hpr3s",
    step: 4,
    trader: "Lab Rat",
    titleFr: "Nouvelle production : HpR 3-S",
    titleEn: "New Batch: HpR 3-S",
    kind: "planque",
    parentIds: ["q_refining_process"],
    requiresCapabilities: {
      analysis_precision: 6,
    },
    unlocksRecipeId: "craft_hpr3s",
    unlocksLabel: "HpR 3-S",
  },
  {
    id: "q_higher_standards",
    step: 4,
    trader: "Lab Rat",
    titleFr: "Des standards plus élevés",
    titleEn: "Higher Standards",
    kind: "planque",
    parentIds: ["q_refining_process"],
    requiresCapabilities: {
      extraction_reaction: 9,
      heat_control: 4,
    },
    unlocksRecipeId: "prod_high_morphine_base",
    unlocksLabel: "Base de morphine haute qualité",
  },

  // =========================================================================
  // ÉTAPE 5
  // =========================================================================
  {
    id: "q_price_of_progress",
    step: 5,
    trader: "Lab Rat",
    titleFr: "Le prix du progrès",
    titleEn: "The Price of Progress",
    kind: "planque",
    parentIds: ["q_expanding_operations"],
    cashCost: 500000,
    requiresCapabilities: {
      lab_storage: 6,
    },
    unlocksRecipeId: "prod_usp_morphine_sulfate",
    unlocksLabel: "Sulfate de morphine USP",
  },
  {
    id: "q_new_batch_strychnine",
    step: 5,
    trader: "Lab Rat",
    titleFr: "Nouvelle production : Strychnine",
    titleEn: "New Batch: Strychnine",
    kind: "planque",
    parentIds: ["q_new_batch_hpr3s"],
    requiresCapabilities: {
      analysis_precision: 8,
    },
    unlocksRecipeId: "craft_strychnine",
    unlocksLabel: "Strychnine",
  },
  {
    id: "q_new_batch_morphine",
    step: 5,
    trader: "Lab Rat",
    titleFr: "Nouvelle production : Morphine",
    titleEn: "New Batch: Morphine",
    kind: "planque",
    parentIds: ["q_higher_standards"],
    requiresCapabilities: {
      lab_storage: 6,
    },
    unlocksRecipeId: "craft_morphine",
    unlocksLabel: "Morphine",
  },

  // =========================================================================
  // ÉTAPE 6 (Branche Vulture après Diversification)
  // =========================================================================
  {
    id: "q_premium_product",
    step: 6,
    trader: "Vulture",
    titleFr: "Produit premium",
    titleEn: "Premium Product",
    kind: "planque",
    parentIds: ["q_diversification"],
    cashCost: 1000000,
    requiresCapabilities: {
      analysis_precision: 8,
      safety: 3,
    },
    unlocksRecipeId: "prod_pure_white_heroin",
    unlocksLabel: "Héroïne blanche pure",
  },
  {
    id: "q_drug_delivery",
    step: 6,
    trader: "Vulture",
    titleFr: "Livraison de drogue",
    titleEn: "Drug Delivery",
    kind: "contrebande",
    parentIds: ["q_diversification"],
    objective: "Fournir 5× Héroïne grise et livrer (1h)",
    cashReward: 120000,
  },
];

export const WORKSHOP_QUEST_TREE: ProductionQuestNode[] = [
  // =========================================================================
  // ÉTAPE 1
  // =========================================================================
  {
    id: "wq_technical_foundation",
    step: 1,
    trader: "Artisan",
    titleFr: "Fondations techniques",
    titleEn: "Technical Foundation",
    kind: "planque",
    parentIds: [],
    requiresCapabilities: {
      sensor_rf: 1,
      electronics_capability: 1,
      workshop_storage: 1,
    },
    unlocksRecipeId: "craft_basic_tracking_tag",
    unlocksLabel: "Balise de suivi basique",
  },

  // =========================================================================
  // ÉTAPE 2
  // =========================================================================
  {
    id: "wq_open_channels",
    step: 2,
    trader: "Artisan",
    titleFr: "Canaux ouverts",
    titleEn: "Open Channels",
    kind: "planque",
    parentIds: ["wq_technical_foundation"],
    cashCost: 50000,
    requiresCapabilities: {
      mechanical_engineering: 1,
      compute_capacity: 1,
    },
    unlocksRecipeId: "craft_basic_hacking_tool",
    unlocksLabel: "Outil de piratage basique",
  },

  // =========================================================================
  // ÉTAPE 3
  // =========================================================================
  {
    id: "wq_info_exchange",
    step: 3,
    trader: "Artisan",
    titleFr: "Échange d'informations",
    titleEn: "Information Exchange",
    kind: "export",
    parentIds: ["wq_open_channels"],
    objective:
      "Fournir : Relevés téléphoniques compromettants, Journaux d'artillerie LAF, Manifeste de secours UNLRA",
    cashReward: 30000,
  },
  {
    id: "wq_applied_engineering",
    step: 3,
    trader: "Artisan",
    titleFr: "Ingénierie appliquée",
    titleEn: "Applied Engineering",
    kind: "planque",
    parentIds: ["wq_open_channels"],
    requiresCapabilities: {
      sensor_rf: 3,
      electronics_capability: 3,
    },
    unlocksRecipeId: "craft_tracking_tag",
    unlocksLabel: "Balise de suivi",
  },

  // =========================================================================
  // ÉTAPE 4
  // =========================================================================
  {
    id: "wq_wider_reach",
    step: 4,
    trader: "Artisan",
    titleFr: "Une plus grande portée",
    titleEn: "Wider Reach",
    kind: "planque",
    parentIds: ["wq_applied_engineering"],
    cashCost: 150000,
    requiresCapabilities: {
      compute_capacity: 3,
    },
    unlocksRecipeId: "craft_advanced_hacking_tool",
    unlocksLabel: "Outil de piratage avancé",
  },
  {
    id: "wq_entry_fee",
    step: 4,
    trader: "Turncoat",
    titleFr: "Droit d'entrée",
    titleEn: "Entry Fee",
    kind: "planque",
    parentIds: ["wq_applied_engineering"],
    cashCost: 500000,
    rewardNote: "Contacts marché noir (Turncoat) + 300 EXP",
  },

  // =========================================================================
  // ÉTAPE 5
  // =========================================================================
  {
    id: "wq_precision_work",
    step: 5,
    trader: "Artisan",
    titleFr: "Travail de précision",
    titleEn: "Precision Work",
    kind: "planque",
    parentIds: ["wq_wider_reach"],
    requiresCapabilities: {
      mechanical_engineering: 3,
      electronics_capability: 6,
    },
    unlocksRecipeId: "craft_advanced_tracking_tag",
    unlocksLabel: "Balise de suivi avancée",
  },

  // =========================================================================
  // ÉTAPE 6
  // =========================================================================
  {
    id: "wq_unrestricted_access",
    step: 6,
    trader: "Artisan",
    titleFr: "Libre accès",
    titleEn: "Unrestricted Access",
    kind: "planque",
    parentIds: ["wq_precision_work"],
    cashCost: 500000,
    requiresCapabilities: {
      compute_capacity: 9,
    },
    unlocksRecipeId: "craft_superior_hacking_tool",
    unlocksLabel: "Outil de piratage supérieur",
  },
];

// =============================================================================
// PRÉRÉGLAGES GZW TACMAP POUR LES OBJETS À DÉMONTER
// =============================================================================

export interface TacMapRegionPreset {
  /** Nom du lieu tel qu'affiché sur la fiche */
  label: string;
  /** Variantes / noms anglais pour la recherche */
  aliases?: string[];
  /** Coordonnée X sur gzwtacmap.com/maps/lamang */
  x: number;
  /** Coordonnée Y sur gzwtacmap.com/maps/lamang */
  y: number;
  /** Niveau de zoom par défaut */
  z: number;
  /** Coordonnées en jeu (ex. "139, 144") */
  grid: string;
}

export const TACMAP_REGION_PRESETS: Record<string, TacMapRegionPreset> = {
  Scierie: {
    label: "Scierie",
    aliases: ["Sawmill"],
    x: 3908,
    y: 4461,
    z: 18,
    grid: "139, 144",
  },
  "YBL-1": {
    label: "YBL-1",
    x: 4303,
    y: 2201,
    z: 19.1,
    grid: "143, 122",
  },
  "Aérodrome de Pha Lang": {
    label: "Aérodrome de Pha Lang",
    aliases: ["Pha Lang Airfield"],
    x: 8072,
    y: 5816,
    z: 17,
    grid: "181, 158",
  },
  "Hunter's Paradise": {
    label: "Hunter's Paradise",
    x: 6003,
    y: 6821,
    z: 18.2,
    grid: "160, 168",
  },
  "Lagon bleu": {
    label: "Lagon bleu",
    aliases: ["Blue Lagoon"],
    x: 10393,
    y: 1763,
    z: 18,
    grid: "204, 117",
  },
  "Ban Pa": {
    label: "Ban Pa",
    x: 10550,
    y: 3750,
    z: 18,
    grid: "205, 137",
  },
  "Fort Narith": {
    label: "Fort Narith",
    x: 4283,
    y: 2970,
    z: 17,
    grid: "143, 129",
  },
  "Tiger Bay": {
    label: "Tiger Bay",
    x: 9890,
    y: 3020,
    z: 17,
    grid: "198, 129",
  },
  "Midnight Sapphire": {
    label: "Midnight Sapphire",
    x: 7198,
    y: 6730,
    z: 17,
    grid: "170, 167",
  },
  "Northern Reach": {
    label: "Northern Reach",
    x: 7011,
    y: 5280,
    z: 18,
    grid: "171, 152",
  },
  "Sanctuaire de Lakevale": {
    label: "Sanctuaire de Lakevale",
    aliases: ["Lakevale Sanctuary"],
    x: 8356,
    y: 4250,
    z: 18,
    grid: "184, 140",
  },
  "Radiotélescope RLSL-1": {
    label: "Radiotélescope RLSL-1",
    aliases: ["RLSL-1 Radio Telescope", "RLSL-1"],
    x: 5063,
    y: 4119,
    z: 18,
    grid: "151, 142",
  },
};

export function getDisassemblyTacMapRegions(
  sourceLocation?: string,
): TacMapRegionPreset[] {
  if (!sourceLocation) return [];
  const parts = sourceLocation
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const presets: TacMapRegionPreset[] = [];
  for (const part of parts) {
    const preset = TACMAP_REGION_PRESETS[part];
    if (preset) {
      presets.push(preset);
    }
  }
  return presets;
}



