export const STORAGE_KEY = "tier-list-maker:v2";
export const CANVAS_WIDTH = 1600;
export const CANVAS_HEIGHT = 1000;

export const COLORS = {
  page: "#111114",
  rowBody: "#1c1c22",
  chip: "#2d2d38",
  chipBorder: "#4a4a5a",
  title: "#ffffff",
  labelText: "#1a1a1a",
  watermark: "#8a8a96",
} as const;

export const DEFAULT_TIER_COLORS = [
  "#ff7f7f",
  "#ffbf7f",
  "#ffdf7f",
  "#bfff7f",
  "#7fbfff",
  "#bf7fff",
  "#ff7fbf",
] as const;

export type TierItem = {
  id: string;
  label: string;
};

export type Tier = {
  id: string;
  label: string;
  color: string;
  itemIds: string[];
};

export type TierListState = {
  title: string;
  watermark: string;
  tiers: Tier[];
  items: Record<string, TierItem>;
  unrankedIds: string[];
};

export const UNRANKED_ID = "unranked";

export function rowSortableId(tierId: string): string {
  return `row:${tierId}`;
}

export function parseRowSortableId(id: string): string | null {
  return id.startsWith("row:") ? id.slice(4) : null;
}

export function createId(): string {
  return crypto.randomUUID();
}

export function createDefaultState(): TierListState {
  const items: Record<string, TierItem> = {
    opus: { id: "opus", label: "Opus 5.5" },
    neon: { id: "neon", label: "Gemini 4 Neon" },
    fable: { id: "fable", label: "Fable 5.2" },
    carbon: { id: "carbon", label: "Gemini 4 Carbon" },
    astra: { id: "astra", label: "Astra 6.2" },
    sol: { id: "sol", label: "Sol 6.2" },
    grok: { id: "grok", label: "Grok 4.7" },
  };

  return {
    title: "My AI Coding Model Tier List",
    watermark: "@orcdev",
    unrankedIds: [],
    items,
    tiers: [
      { id: "s", label: "S", color: "#ff7f7f", itemIds: ["opus"] },
      { id: "a", label: "A", color: "#ffbf7f", itemIds: ["neon", "fable"] },
      { id: "b", label: "B", color: "#ffdf7f", itemIds: ["carbon", "astra"] },
      { id: "c", label: "C", color: "#bfff7f", itemIds: ["sol"] },
      { id: "d", label: "D", color: "#7fbfff", itemIds: ["grok"] },
    ],
  };
}

export function isTierListState(value: unknown): value is TierListState {
  if (!value || typeof value !== "object") return false;
  const data = value as Partial<TierListState>;
  if (typeof data.title !== "string" || typeof data.watermark !== "string") {
    return false;
  }
  if (!data.items || typeof data.items !== "object") return false;
  if (!Array.isArray(data.tiers) || data.tiers.length === 0) return false;

  for (const item of Object.values(data.items)) {
    if (!item || typeof item.id !== "string" || typeof item.label !== "string") {
      return false;
    }
  }

  for (const tier of data.tiers) {
    if (
      !tier ||
      typeof tier.id !== "string" ||
      typeof tier.label !== "string" ||
      typeof tier.color !== "string" ||
      !Array.isArray(tier.itemIds) ||
      !tier.itemIds.every((id) => typeof id === "string")
    ) {
      return false;
    }
  }

  if (data.unrankedIds !== undefined) {
    if (
      !Array.isArray(data.unrankedIds) ||
      !data.unrankedIds.every((id) => typeof id === "string")
    ) {
      return false;
    }
  }

  return true;
}

export function normalizeState(state: TierListState): TierListState {
  return {
    ...state,
    unrankedIds: Array.isArray(state.unrankedIds) ? state.unrankedIds : [],
  };
}

export function loadState(): TierListState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed: unknown = JSON.parse(raw);
    if (isTierListState(parsed)) return normalizeState(parsed);
  } catch {
    // Ignore malformed storage and fall back to the seeded list.
  }
  return createDefaultState();
}

export function saveState(state: TierListState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function slugify(value: string): string {
  const slug = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "tier-list";
}

export function nextTierLabel(tiers: Tier[]): string {
  const used = new Set(tiers.map((tier) => tier.label.toUpperCase()));
  const alphabet = "SABCDEFGHIJKLMNOPQRTUVWXYZ";
  for (const letter of alphabet) {
    if (!used.has(letter)) return letter;
  }
  return `T${tiers.length + 1}`;
}

export function nextTierColor(index: number): string {
  return DEFAULT_TIER_COLORS[index % DEFAULT_TIER_COLORS.length];
}

export function containerId(tierId: string): string {
  return `container:${tierId}`;
}

export function parseContainerId(id: string): string | null {
  return id.startsWith("container:") ? id.slice("container:".length) : null;
}

export function getContainerItemIds(state: TierListState, id: string): string[] {
  if (id === UNRANKED_ID) return state.unrankedIds;
  return state.tiers.find((tier) => tier.id === id)?.itemIds ?? [];
}

export function findItemContainer(state: TierListState, itemId: string): string | null {
  if (state.unrankedIds.includes(itemId)) return UNRANKED_ID;
  return state.tiers.find((tier) => tier.itemIds.includes(itemId))?.id ?? null;
}

export function moveItemToContainer(
  state: TierListState,
  itemId: string,
  destContainer: string,
  destIndex: number,
): TierListState {
  const tiersWithout = state.tiers.map((tier) => ({
    ...tier,
    itemIds: tier.itemIds.filter((id) => id !== itemId),
  }));
  const unrankedWithout = state.unrankedIds.filter((id) => id !== itemId);

  if (destContainer === UNRANKED_ID) {
    const next = [...unrankedWithout];
    next.splice(Math.max(0, Math.min(destIndex, next.length)), 0, itemId);
    return { ...state, tiers: tiersWithout, unrankedIds: next };
  }

  return {
    ...state,
    unrankedIds: unrankedWithout,
    tiers: tiersWithout.map((tier) => {
      if (tier.id !== destContainer) return tier;
      const next = [...tier.itemIds];
      next.splice(Math.max(0, Math.min(destIndex, next.length)), 0, itemId);
      return { ...tier, itemIds: next };
    }),
  };
}

export function reorderTiers(
  state: TierListState,
  activeTierId: string,
  overTierId: string,
): TierListState {
  const oldIndex = state.tiers.findIndex((tier) => tier.id === activeTierId);
  const newIndex = state.tiers.findIndex((tier) => tier.id === overTierId);
  if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) return state;
  const tiers = [...state.tiers];
  const [removed] = tiers.splice(oldIndex, 1);
  tiers.splice(newIndex, 0, removed);
  return { ...state, tiers };
}

export const EDITOR_LABEL_WIDTH_PX = 92;
export const EXPORT_LABEL_WIDTH_PX = 120;

export function longestLabelToken(label: string): number {
  const tokens = label.trim().split(/\s+/).filter(Boolean);
  return Math.max(1, ...tokens.map((token) => token.length));
}

export function tierLabelFontSize(label: string, boxWidthPx: number): number {
  const text = label.trim();
  if (!text) return Math.round(boxWidthPx * 0.5);
  const longest = longestLabelToken(text);
  const inner = Math.max(24, boxWidthPx - 16);
  const fitted = inner / (longest * 0.7);
  const max = boxWidthPx * 0.52;
  const min = 11;
  return Math.round(Math.min(max, Math.max(min, fitted)));
}

export function tierLabelBoxStyle(
  label: string,
  color: string,
  boxWidthPx: number,
): Record<string, string | number> {
  return {
    width: boxWidthPx,
    minWidth: boxWidthPx,
    maxWidth: boxWidthPx,
    minHeight: boxWidthPx,
    flex: "0 0 auto",
    alignSelf: "stretch",
    background: color,
    color: COLORS.labelText,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    boxSizing: "border-box",
    padding: "8px 6px",
    overflow: "hidden",
    fontWeight: 800,
    fontSize: tierLabelFontSize(label, boxWidthPx),
    letterSpacing: "-0.03em",
    lineHeight: 1.15,
    textAlign: "center",
  };
}

type Listener = () => void;

const listeners = new Set<Listener>();
const serverSnapshot = createDefaultState();
let clientSnapshot =
  typeof window === "undefined" ? serverSnapshot : loadState();

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getSnapshot(): TierListState {
  return clientSnapshot;
}

export function getServerSnapshot(): TierListState {
  return serverSnapshot;
}

export function setStore(
  updater: TierListState | ((prev: TierListState) => TierListState),
): void {
  const previous = clientSnapshot;
  const next = typeof updater === "function" ? updater(previous) : updater;
  if (next === previous) return;
  clientSnapshot = next;
  saveState(next);
  for (const listener of listeners) listener();
}
