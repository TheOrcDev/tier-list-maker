export const STORAGE_KEY = "tier-list-maker:v1";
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
};

export function createId(): string {
  return crypto.randomUUID();
}

export function createDefaultState(): TierListState {
  const items: Record<string, TierItem> = {
    next: { id: "next", label: "Next.js" },
    typescript: { id: "typescript", label: "TypeScript" },
    tailwind: { id: "tailwind", label: "Tailwind CSS" },
    shadcn: { id: "shadcn", label: "shadcn/ui" },
    zod: { id: "zod", label: "Zod" },
    query: { id: "query", label: "TanStack Query" },
    redux: { id: "redux", label: "Redux" },
    jquery: { id: "jquery", label: "jQuery" },
  };

  return {
    title: "Frontend Stack",
    watermark: "@orcdev",
    items,
    tiers: [
      { id: "s", label: "S", color: "#ff7f7f", itemIds: ["next", "typescript"] },
      { id: "a", label: "A", color: "#ffbf7f", itemIds: ["tailwind", "shadcn"] },
      { id: "b", label: "B", color: "#ffdf7f", itemIds: ["zod", "query"] },
      { id: "c", label: "C", color: "#bfff7f", itemIds: ["redux"] },
      { id: "d", label: "D", color: "#7fbfff", itemIds: ["jquery"] },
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

  return true;
}

export function loadState(): TierListState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed: unknown = JSON.parse(raw);
    if (isTierListState(parsed)) return parsed;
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
