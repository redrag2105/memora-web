import { DashboardUser } from "@/components/dashboard/dashboard-topbar";

export const mockExpertUser: DashboardUser = {
  name: "Dr. Evelyn Vance",
  initials: "EV",
  role: "expert",
};

export type Season = "spring" | "summer" | "autumn" | "winter";
export type Region = "north-vietnam" | "central-vietnam" | "south-vietnam";
export type TimeOfDay = "dawn" | "peak-photosynthesis" | "night-rest";

export interface ConditionState {
  season: Season;
  region: Region;
  timeOfDay: TimeOfDay;
}

export interface GrowthStage {
  id: string;
  title: string;
  nutrientFocus: string;
  careWindow: string;
  diagnostics: string;
}

export interface DiseaseEntry {
  id: string;
  title: string;
  severity: "low" | "medium" | "high";
  indicator: string;
  visualCue: string;
  aiSignal: string;
}

export interface OrchidSpecies {
  id: string;
  name: string;
  type: string;
  origin: string;
  baseTemp: [number, number]; // [min, max]
  baseHumidity: [number, number]; // [min, max]
  baseLight: number; // klx
  waterReq: number; // ml per irrigation
  biologicalTraits: string[];
  stages: GrowthStage[];
  diseases: string[];
}

export interface RegionProfile {
  id: Region;
  label: string;
  climate: string;
  baselineTemp: [number, number];
  humidity: [number, number];
  lightBand: string;
  recommendation: string;
}

export interface RuleFlowNode {
  id: string;
  kind: "condition" | "decision" | "action";
  title: string;
  detail: string;
  x: number;
  y: number;
}

export interface SimulationScenario {
  id: string;
  title: string;
  summary: string;
  peakTemp: string;
  humiditySwing: string;
  expectedActions: string[];
}

export interface TimelineEvent {
  id: string;
  hour: string;
  label: string;
  detail: string;
  status: "scheduled" | "active" | "monitoring";
}

export const PLANT_PART_NOTES: Record<string, string> = {
  root: "Attach salinity readings, fungal markers, and irrigation notes to root tissue.",
  stem: "Track vascular stress, nutrient transport alerts, and growth-stage transitions.",
  leaf: "Annotate chlorosis, burn marks, light deficits, and micronutrient symptoms.",
  flower: "Capture bloom integrity, petal deformation, and fragrance-related stress signals.",
};

export const DISEASE_LIBRARY: DiseaseEntry[] = [
  {
    id: "nitrogen-excess",
    title: "Nitrogen Excess",
    severity: "medium",
    indicator: "Darkened leaves with soft tissue expansion",
    visualCue: "Leaf edge glow shifts to amber-red",
    aiSignal: "Lower EC threshold and shorten fertigation interval",
  },
  {
    id: "micronutrient-deficiency",
    title: "Micronutrient Deficiency",
    severity: "high",
    indicator: "Interveinal chlorosis on mature leaves",
    visualCue: "Leaf surface fades toward pale mint",
    aiSignal: "Inject Fe/Mg recommendation payload to expert review queue",
  },
  {
    id: "leaf-fungus",
    title: "Leaf Fungus",
    severity: "high",
    indicator: "Powder-like spreading patches near the leaf base",
    visualCue: "Animated marker expands around affected leaf zone",
    aiSignal: "Trigger dehumidification window and isolate irrigation cycle",
  },
];

export const ORCHID_SPECIES: OrchidSpecies[] = [
  {
    id: "phalaenopsis",
    name: "Phalaenopsis amabilis",
    type: "Epiphyte",
    origin: "Southern Vietnam",
    baseTemp: [20, 28],
    baseHumidity: [60, 80],
    baseLight: 15,
    waterReq: 120,
    biologicalTraits: ["Broad leaves", "Shade adapted", "Stable flowering cadence"],
    stages: [
      { id: "seedling", title: "Seedling", nutrientFocus: "Calcium + root tonic", careWindow: "Daily misting", diagnostics: "Root tip translucency" },
      { id: "leaf-development", title: "Leaf Development", nutrientFocus: "Balanced NPK 20-20-20", careWindow: "48h irrigation cadence", diagnostics: "Leaf turgor and gloss" },
      { id: "flowering", title: "Flowering", nutrientFocus: "Potassium lift", careWindow: "Cool-night offset", diagnostics: "Spike elongation" },
      { id: "dormancy", title: "Dormancy", nutrientFocus: "Low nitrogen reset", careWindow: "Reduced fertigation", diagnostics: "Metabolic slowdown" },
    ],
    diseases: ["nitrogen-excess", "leaf-fungus"],
  },
  {
    id: "dendrobium",
    name: "Dendrobium anosmum",
    type: "Epiphyte",
    origin: "Central Vietnam",
    baseTemp: [18, 31],
    baseHumidity: [55, 78],
    baseLight: 24,
    waterReq: 150,
    biologicalTraits: ["Cane-based growth", "Seasonal rest cycle", "Bright-light tolerance"],
    stages: [
      { id: "seedling", title: "Seedling", nutrientFocus: "Seaweed extract", careWindow: "Morning hydration", diagnostics: "Cane firmness" },
      { id: "leaf-development", title: "Leaf Development", nutrientFocus: "Nitrogen lift", careWindow: "Ventilated afternoons", diagnostics: "Internode spacing" },
      { id: "flowering", title: "Flowering", nutrientFocus: "Phosphorus push", careWindow: "Dry-night bias", diagnostics: "Bud swelling" },
      { id: "dormancy", title: "Dormancy", nutrientFocus: "Irrigation taper", careWindow: "Sparse feeding", diagnostics: "Leaf drop control" },
    ],
    diseases: ["micronutrient-deficiency", "leaf-fungus"],
  },
  {
    id: "cattleya",
    name: "Cattleya labiata",
    type: "Epiphyte",
    origin: "Highland greenhouse",
    baseTemp: [15, 30],
    baseHumidity: [50, 70],
    baseLight: 25,
    waterReq: 150,
    biologicalTraits: ["High light demand", "Pseudobulb storage", "Large-bloom cultivar"],
    stages: [
      { id: "seedling", title: "Seedling", nutrientFocus: "Gentle rooting mix", careWindow: "Filtered dawn light", diagnostics: "Pseudo-bulb swell" },
      { id: "leaf-development", title: "Leaf Development", nutrientFocus: "Silica support", careWindow: "Alternating drybacks", diagnostics: "Leaf thickness" },
      { id: "flowering", title: "Flowering", nutrientFocus: "Bloom booster", careWindow: "High lux target", diagnostics: "Sheath progression" },
      { id: "dormancy", title: "Dormancy", nutrientFocus: "Humidity stabilization", careWindow: "Minimal irrigation", diagnostics: "Root color" },
    ],
    diseases: ["nitrogen-excess", "micronutrient-deficiency"],
  },
];

export const REGIONAL_PROFILES: RegionProfile[] = [
  {
    id: "north-vietnam",
    label: "Northern Vietnam",
    climate: "Cool winter / humid spring",
    baselineTemp: [16, 28],
    humidity: [62, 88],
    lightBand: "11-18 klx",
    recommendation: "Bias dehumidification at night and protect against spring condensation.",
  },
  {
    id: "central-vietnam",
    label: "Central Vietnam",
    climate: "High solar load / transitional winds",
    baselineTemp: [20, 33],
    humidity: [56, 78],
    lightBand: "16-24 klx",
    recommendation: "Increase shading during late summer and shorten irrigation pulses.",
  },
  {
    id: "south-vietnam",
    label: "Southern Vietnam",
    climate: "Tropical wet-dry swing",
    baselineTemp: [24, 34],
    humidity: [65, 92],
    lightBand: "14-21 klx",
    recommendation: "Use dawn ventilation presets and keep VPD stable during storm fronts.",
  },
];

export const RULE_FLOW_NODES: RuleFlowNode[] = [
  { id: "n1", kind: "condition", title: "Temp > 32°C", detail: "Sensor cluster A-12", x: 36, y: 42 },
  { id: "n2", kind: "condition", title: "Air RH < 50%", detail: "Greenhouse sector humidity", x: 36, y: 160 },
  { id: "n3", kind: "decision", title: "Heat Stress", detail: "Confidence 0.92", x: 262, y: 102 },
  { id: "n4", kind: "action", title: "Mist Spray", detail: "5 min burst", x: 502, y: 44 },
  { id: "n5", kind: "action", title: "Shade Curtain", detail: "Deploy to 65%", x: 502, y: 166 },
];

export const EXPERT_SUGGESTION_TEMPLATE = {
  issue: "heat_stress_detected",
  priority: "high",
  actions: [
    { type: "mist_cycle", durationMinutes: 5 },
    { type: "shade_curtain", positionPercent: 65 },
  ],
  message: "Ambient temperature exceeds the tolerance window while humidity is falling. Cooling actions have been staged.",
};

export const SIMULATION_SCENARIOS: SimulationScenario[] = [
  {
    id: "extreme-summer",
    title: "Extreme Summer Heat Day",
    summary: "Tests evaporative cooling and shade response under peak solar load.",
    peakTemp: "36°C",
    humiditySwing: "46% → 74%",
    expectedActions: ["Mist spray at 09:30", "Shade curtain at 10:00", "Night ventilation at 21:00"],
  },
  {
    id: "monsoon-recovery",
    title: "Monsoon Recovery Window",
    summary: "Validates fungal prevention after prolonged overnight humidity spikes.",
    peakTemp: "29°C",
    humiditySwing: "71% → 93%",
    expectedActions: ["Dawn exhaust purge", "Irrigation delay by 90 minutes", "UV sterilization review"],
  },
];

export const SIMULATION_TIMELINE: Record<string, TimelineEvent[]> = {
  "extreme-summer": [
    { id: "t1", hour: "06:00", label: "Dawn Vent", detail: "Open intake dampers for fresh-air equalization", status: "scheduled" },
    { id: "t2", hour: "09:30", label: "Mist Spray", detail: "Cool canopy before peak photosynthesis", status: "active" },
    { id: "t3", hour: "12:00", label: "Shade Logic", detail: "Deploy curtain after lux crosses threshold", status: "monitoring" },
    { id: "t4", hour: "21:00", label: "Night Reset", detail: "Reduce irrigation and stabilize VPD", status: "scheduled" },
  ],
  "monsoon-recovery": [
    { id: "t5", hour: "05:30", label: "Humidity Purge", detail: "Run exhaust fans for dew removal", status: "active" },
    { id: "t6", hour: "08:00", label: "Irrigation Delay", detail: "Postpone morning watering due to saturation", status: "monitoring" },
    { id: "t7", hour: "14:00", label: "Leaf Scan", detail: "Review fungal hot zones for lesion spread", status: "scheduled" },
    { id: "t8", hour: "20:30", label: "Sterilization", detail: "Deploy UV sanitation in isolated corridor", status: "scheduled" },
  ],
};

export const TIME_OF_DAY_LABELS: Record<TimeOfDay, string> = {
  dawn: "Dawn",
  "peak-photosynthesis": "Peak Photosynthesis",
  "night-rest": "Night Rest",
};

export const SEASON_LABELS: Record<Season, string> = {
  spring: "Spring",
  summer: "Summer",
  autumn: "Autumn",
  winter: "Winter",
};

export const REGION_LABELS: Record<Region, string> = {
  "north-vietnam": "Northern Vietnam",
  "central-vietnam": "Central Vietnam",
  "south-vietnam": "Southern Vietnam",
};
