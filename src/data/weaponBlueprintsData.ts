export interface WeaponBlueprintDef {
  /** Identifiant unique stocké par personnage (préfixé bp_ pour cohabiter avec les quêtes) */
  id: string;
  /** CID de l'arme correspondante dans weaponBuilderData.json */
  firearmCid: number;
  /** Nom du livre orange en jeu */
  bookTitle: string;
  /** Nom de la quête Caméléon */
  questTitleFr: string;
  /** Marchand chez qui le plan débloque l'achat */
  vendor: "Gunny" | "Banshee" | "Artisan" | "Vulture";
  /** Rang requis chez le marchand */
  vendorRank: number;
  /** Chargeur / bonus également débloqué à l'achat */
  unlocksMag?: string;
  /** Zone principale */
  region: string;
  /** Coordonnées grille en jeu */
  grid?: string;
  /** Indication précise de l'emplacement du livre orange */
  locationDetails: string;
  /** Chemin relatif dans le Wiki local si la fiche existe */
  wikiQuestPath?: string;
  /** Lien direct vers GZW TacMap */
  tacMapUrl: string;
  /** Prix réel du plan complet chez le marchand (USD) */
  blueprintPrice?: number;
  /** Photos d'emplacement disponibles dans wiki/images/ */
  previewImages?: { file: string; label: string }[];
}

export const WEAPON_BLUEPRINTS: WeaponBlueprintDef[] = [
  {
    id: "bp_ak308_ht",
    firearmCid: 4,
    bookTitle: "Range & Rifle : AK-308",
    questTitleFr: "Caméléon - AK-308 (HT)",
    vendor: "Vulture",
    vendorRank: 1,
    blueprintPrice: 49824,
    unlocksMag: "Chargeur AK-308 7.62×51mm 20 coups (Hunter Team)",
    region: "Fort Narith",
    grid: "143, 129",
    locationDetails:
      "Bâtiment de la prison à Fort Narith : dans la zone des cellules, sur une étagère du bureau au bout du couloir à gauche.",
    wikiQuestPath: "Quêtes/Chameleon - AK-308 (HT).md",
    tacMapUrl: "https://gzwtacmap.com/maps/lamang/group/70",
    previewImages: [
      { file: "Chameleon - AK-308 (HT) Map.png", label: "Carte" },
      { file: "Chameleon - AK-308 (HT) Building.png", label: "Prison" },
      { file: "Chameleon - AK-308 (HT) Spawn.png", label: "Étagère" },
    ],
  },
  {
    id: "bp_akmn_jc",
    firearmCid: 12,
    bookTitle: "Range & Rifle : AKMN",
    questTitleFr: "Caméléon - AKMN (JC)",
    vendor: "Artisan",
    vendorRank: 1,
    unlocksMag: "Chargeur AK 7.62×39mm PMAG 30 coups (Jackal Company)",
    region: "Ban Pa",
    grid: "195, 153",
    locationDetails:
      "Au sol à l'intérieur d'une petite cabane à Occupied Cottage (195, 153), au nord de Ban Pa.",
    wikiQuestPath: "Quêtes/Chameleon - AKMN (JC).md",
    tacMapUrl: "https://gzwtacmap.com/maps/lamang/group/70",
    previewImages: [
      { file: "Chameleon - AKMN (JC) Map.png", label: "Carte" },
      { file: "Chameleon - AKMN (JC) Building.png", label: "Cabane" },
      { file: "Chameleon - AKMN (JC) Spawn.png", label: "Emplacement" },
    ],
  },
  {
    id: "bp_benelli_m4_re",
    firearmCid: 20,
    bookTitle: "Range & Rifle : Benelli M4",
    questTitleFr: "Caméléon - Benelli M4 (RE)",
    vendor: "Gunny",
    vendorRank: 1,
    region: "Sanctuaire de Lakevale",
    grid: "184, 140",
    locationDetails:
      "À l'intérieur de l'asile (Sanctuaire de Lakevale), posé sur une table de chevet dans une chambre.",
    tacMapUrl: "https://gzwtacmap.com/maps/lamang/place/6709",
  },
  {
    id: "bp_ddm4_pl",
    firearmCid: 33,
    bookTitle: "Range & Rifle : DDM4",
    questTitleFr: "Caméléon - DDM4 (PL)",
    vendor: "Gunny",
    vendorRank: 1,
    unlocksMag: "Chargeur ATI S60 5.56×45mm 60 coups (Phantom Lance)",
    region: "Fort Narith",
    grid: "143, 129",
    locationDetails:
      "À l'intérieur de la caserne « A » de Fort Narith, sur une table à côté de la chambre A206.",
    wikiQuestPath: "Quêtes/Chameleon - DDM4 (PL).md",
    tacMapUrl: "https://gzwtacmap.com/maps/lamang/group/70",
    previewImages: [
      { file: "Chameleon - DDM4 (PL) Map.png", label: "Carte" },
      { file: "Chameleon - DDM4 (PL) Spawn.png", label: "Table" },
    ],
  },
  {
    id: "bp_g3_zh",
    firearmCid: 38,
    bookTitle: "Range & Rifle : G3",
    questTitleFr: "Caméléon - G3 (ZH)",
    vendor: "Artisan",
    vendorRank: 1,
    unlocksMag: "Chargeur polymère G3 7.62×51mm 20 coups (Zero Hour)",
    region: "Northern Reach",
    grid: "170, 150",
    locationDetails:
      "À Northern Reach, dans la tente de décontamination (170, 150), sur une table au fond de la tente.",
    wikiQuestPath: "Quêtes/Chameleon - G3 (ZH).md",
    tacMapUrl: "https://gzwtacmap.com/maps/lamang/group/70",
    previewImages: [
      { file: "Chameleon - G3 (ZH) Map.png", label: "Carte" },
      { file: "Chameleon - G3 (ZH) Building.png", label: "Tente" },
      { file: "Chameleon - G3 (ZH) Spawn.png", label: "Table" },
    ],
  },
  {
    id: "bp_glock18c_wb",
    firearmCid: 43,
    bookTitle: "Range & Rifle : Glock 18C",
    questTitleFr: "Caméléon - Glock 18C (WB)",
    vendor: "Banshee",
    vendorRank: 1,
    unlocksMag: "Chargeur Glock 9×19mm (Wolf Brigade)",
    region: "Tiger Bay",
    grid: "198, 129",
    locationDetails:
      "Rez-de-chaussée du centre commercial de Tiger Bay Central : dans l'arrière-boutique du magasin photo, sur l'étagère à droite de l'évier.",
    tacMapUrl: "https://gzwtacmap.com/maps/lamang/place/6708",
  },
  {
    id: "bp_l403a1_sg",
    firearmCid: 45,
    bookTitle: "Range & Rifle : L403A1",
    questTitleFr: "Caméléon - L403A1 (SG)",
    vendor: "Gunny",
    vendorRank: 1,
    unlocksMag: "Chargeur ATI S60 5.56×45mm 60 coups (Serpent Guard)",
    region: "Scierie",
    grid: "130, 151",
    locationDetails:
      "À Camp Cellab (130, 151), derrière le bâtiment principal, posé sur les caisses d'armes grises à l'arrière.",
    tacMapUrl: "https://gzwtacmap.com/maps/lamang/group/70",
  },
  {
    id: "bp_m14_bh",
    firearmCid: 47,
    bookTitle: "Range & Rifle : M14",
    questTitleFr: "Caméléon - M14 (BH)",
    vendor: "Banshee",
    vendorRank: 1,
    unlocksMag: "Chargeur M1A Springfield 20 coups (Black Hawk)",
    region: "Hunter's Paradise",
    grid: "160, 168",
    locationDetails:
      "Sur un banc à côté de la porte du local de stockage d'armes (Weapon Storage) à Hunter's Paradise.",
    wikiQuestPath: "Quêtes/Chameleon - M14 (BH).md",
    tacMapUrl: "https://gzwtacmap.com/maps/lamang/group/70",
    previewImages: [
      { file: "Chameleon - M14 Map.png", label: "Carte" },
      { file: "Chameleon - M14 (BH) Magazine Spawn.png", label: "Banc" },
    ],
  },
  {
    id: "bp_m700_gc",
    firearmCid: 54,
    bookTitle: "Range & Rifle : M700",
    questTitleFr: "Caméléon - M700 (GC)",
    vendor: "Banshee",
    vendorRank: 1,
    unlocksMag: "Chargeur M700 7.62×51mm 10 coups (Gray Company)",
    region: "Midnight Sapphire",
    grid: "170, 167",
    locationDetails:
      "Sur une petite table de camping sur le toit de l'hôtel Midnight Sapphire (zone des snipers LAF).",
    wikiQuestPath: "Quêtes/Chameleon - M700 (GC).md",
    tacMapUrl: "https://gzwtacmap.com/maps/lamang/group/70",
    previewImages: [
      { file: "Paparazzi Building 1.png", label: "Hôtel" },
      { file: "Chameleon - M700 (GC) Spawn.png", label: "Toit" },
    ],
  },
  {
    id: "bp_mossberg590_rt",
    firearmCid: 59,
    bookTitle: "Range & Rifle : Mossberg 590",
    questTitleFr: "Caméléon - Mossberg 590 (RT)",
    vendor: "Gunny",
    vendorRank: 1,
    region: "YBL-1",
    grid: "148, 111",
    locationDetails:
      "Au sud de YBL-1 (148, 111), dans une petite maison près de la rivière, posé sur une table.",
    wikiQuestPath: "Quêtes/Chameleon - Mossberg 590 (RT).md",
    tacMapUrl: "https://gzwtacmap.com/maps/lamang/group/70",
    previewImages: [
      { file: "Chameleon - Mossberg 590 (RT) Map.png", label: "Carte" },
      { file: "Chameleon - Mossberg 590 (RT) Building.png", label: "Maison" },
      { file: "Chameleon - Mossberg 590 (RT) Spawn.png", label: "Table" },
    ],
  },
  {
    id: "bp_mp7a2_sc",
    firearmCid: 63,
    bookTitle: "Range & Rifle : MP7A2",
    questTitleFr: "Caméléon - MP7A2 (SC)",
    vendor: "Banshee",
    vendorRank: 1,
    unlocksMag: "Chargeur MP7 40 coups (Sentinel Company)",
    region: "Lagon bleu",
    grid: "189, 128",
    locationDetails:
      "Dans un petit chalet/restaurant à l'ouest de Tiger Bay (189, 128), posé sur le canapé.",
    wikiQuestPath: "Quêtes/Chameleon - MP7A2 (SC).md",
    tacMapUrl: "https://gzwtacmap.com/maps/lamang/group/70",
    previewImages: [
      { file: "Chameleon - MP7A2 (SC) Map.png", label: "Carte" },
      { file: "Chameleon - MP7A2 (SC) Building.png", label: "Chalet" },
      { file: "Chameleon - MP7A2 (SC) Spawn.png", label: "Canapé" },
    ],
  },
  {
    id: "bp_vz58_bd",
    firearmCid: 69,
    bookTitle: "Range & Rifle : Sa vz. 58",
    questTitleFr: "Caméléon - Sa vz. 58 (BD)",
    vendor: "Banshee",
    vendorRank: 1,
    unlocksMag: "Chargeur Sa vz. 58 (Blackwood Division)",
    region: "Midnight Sapphire",
    grid: "170, 167",
    locationDetails:
      "Dans l'entrepôt militaire à l'ouest de Chan Village (région Midnight Sapphire), sur une table à l'intérieur du bâtiment principal près de la caisse d'équipement.",
    tacMapUrl: "https://gzwtacmap.com/maps/lamang/group/70",
  },
  {
    id: "bp_mcx_gn",
    firearmCid: 73,
    bookTitle: "Range & Rifle : SIG MCX",
    questTitleFr: "Caméléon - SIG MCX (GN)",
    vendor: "Banshee",
    vendorRank: 1,
    unlocksMag: "Chargeur ATI S60 5.56×45mm 60 coups (Ghost Nomad)",
    region: "Midnight Sapphire",
    grid: "170, 167",
    locationDetails:
      "Hôtel Midnight Sapphire : entre par l'entrée principale, tourne à droite et continue dans le bar au nord de l'hôtel, posé sur une table.",
    wikiQuestPath: "Quêtes/Chameleon - SIG MCX (GN).md",
    tacMapUrl: "https://gzwtacmap.com/maps/lamang/group/70",
    previewImages: [
      { file: "Paparazzi Building 1.png", label: "Hôtel" },
      { file: "Chameleon - SIG MCX (GN) Way 1.png", label: "Accès" },
      { file: "Chameleon - SIG MCX (GN) - Magazine Location.jpg", label: "Table" },
    ],
  },
  {
    id: "bp_aug_a3_ds",
    firearmCid: 78,
    bookTitle: "Range & Rifle : Steyr AUG A3",
    questTitleFr: "Caméléon - AUG A3 (DS)",
    vendor: "Vulture",
    vendorRank: 1,
    unlocksMag: "Chargeur Steyr AUG 5.56×45mm 42 coups (Desert Storm)",
    region: "Radiotélescope RLSL-1",
    grid: "151, 142",
    locationDetails:
      "Quartiers d'habitation (Living Quarters / caserne) du radiotélescope RLSL-1, au 2e étage, chambre 2011, posé sur une table.",
    tacMapUrl: "https://gzwtacmap.com/maps/lamang/place/6707",
  },
  {
    id: "bp_svd_sw",
    firearmCid: 80,
    bookTitle: "Range & Rifle : SVD Dragunov",
    questTitleFr: "Caméléon - SVD Dragunov (SW)",
    vendor: "Artisan",
    vendorRank: 1,
    unlocksMag: "Chargeur SVD Dragunov 20 coups (Silent Watch)",
    region: "Tiger Bay",
    grid: "198, 129",
    locationDetails:
      "Centre commercial de Tiger Bay Central (198, 129), librairie « Pum Galaxy » : sur une étagère dans l'arrière-boutique derrière le comptoir.",
    wikiQuestPath: "Quêtes/Chameleon - SVD Dragunov (SW).md",
    tacMapUrl: "https://gzwtacmap.com/maps/lamang/group/70",
    previewImages: [
      { file: "Chameleon - SVD Dragunov (SW) Building.png", label: "Librairie" },
      { file: "Chameleon - SVD Dragunov (SW) Door.png", label: "Accès" },
      { file: "Chameleon - SVD Dragunov (SW) Spawn.png", label: "Étagère" },
    ],
  },
];

export const BLUEPRINT_BY_FIREARM_CID = new Map<number, WeaponBlueprintDef>(
  WEAPON_BLUEPRINTS.map((bp) => [bp.firearmCid, bp]),
);
