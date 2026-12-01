"use client";

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MeasuringStrategy,
  MouseSensor,
  TouchSensor,
  closestCenter,
  closestCorners,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { toPng } from "html-to-image";
import {
  Download,
  Ellipsis,
  GripVertical,
  Pencil,
  Plus,
  RotateCcw,
  Trash,
} from "lucide-react";
import {
  useCallback,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { ExportCanvas } from "@/components/export-canvas";
import { SiteFooter } from "@/components/site-footer";
import { TierLabelText, tierLabelTriggerStyle } from "@/components/tier-label";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  COLORS,
  UNRANKED_ID,
  containerId,
  createDefaultState,
  createId,
  findItemContainer,
  getContainerItemIds,
  getServerSnapshot,
  getSnapshot,
  itemSortableId,
  moveItemToContainer,
  nextTierColor,
  nextTierLabel,
  parseContainerId,
  parseItemSortableId,
  parseRowSortableId,
  reorderTiers,
  rowSortableId,
  setStore,
  slugify,
  subscribe,
  type DragType,
  type Tier,
  type TierItem,
} from "@/lib/tier-list";
import { cn } from "@/lib/utils";

function readDragType(data: { type?: unknown; kind?: unknown } | undefined): DragType | null {
  const value = data?.type ?? data?.kind;
  if (value === "item" || value === "row" || value === "container") return value;
  return null;
}

const collisionDetection: CollisionDetection = (args) => {
  const type = readDragType(args.active.data.current);
  if (type === "row") {
    const rows = args.droppableContainers.filter(
      (container) => readDragType(container.data.current) === "row",
    );
    if (rows.length === 0) return [];
    return closestCenter({ ...args, droppableContainers: rows });
  }
  const targets = args.droppableContainers.filter((container) => {
    const dropType = readDragType(container.data.current);
    return dropType === "item" || dropType === "container";
  });
  if (targets.length === 0) return [];
  const itemArgs = { ...args, droppableContainers: targets };
  const intersections = pointerWithin(itemArgs);
  if (intersections.length > 0) return intersections;
  return closestCorners(itemArgs);
};

function resolveItemDropContainer(
  over: { id: string | number; data: { current?: { type?: unknown; kind?: unknown; containerId?: unknown; tierId?: unknown } } },
  state: ReturnType<typeof getSnapshot>,
): string | null {
  const type = readDragType(over.data.current);
  const overId = String(over.id);
  if (type === "container") {
    const fromData = over.data.current?.containerId;
    if (typeof fromData === "string") return fromData;
    return parseContainerId(overId);
  }
  if (type === "item") {
    const fromData = over.data.current?.containerId;
    if (typeof fromData === "string") return fromData;
    const itemId = parseItemSortableId(overId);
    return itemId ? findItemContainer(state, itemId) : null;
  }
  if (type === "row") {
    const fromData = over.data.current?.tierId;
    if (typeof fromData === "string") return fromData;
    return parseRowSortableId(overId);
  }
  return parseContainerId(overId);
}

export function TierListApp() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [active, setActive] = useState<{ type: DragType; id: string } | null>(null);
  const [overContainerId, setOverContainerId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragStart = useCallback((event: DragStartEvent) => {
    try {
      const type = readDragType(event.active.data.current);
      if (type === "row" || type === "item") {
        setActive({ type, id: String(event.active.id) });
      }
    } catch (error) {
      console.error(error);
    }
  }, []);

  const handleDragOver = useCallback((event: DragOverEvent) => {
    try {
      const { active: dragged, over } = event;
      const type = readDragType(dragged.data.current);
      if (!over || !type) {
        setOverContainerId(null);
        return;
      }
      if (type === "item") {
        setOverContainerId(resolveItemDropContainer(over, getSnapshot()));
        return;
      }
      if (type === "row") {
        const overType = readDragType(over.data.current);
        setOverContainerId(
          overType === "row" ? parseRowSortableId(String(over.id)) : null,
        );
      }
    } catch (error) {
      console.error(error);
      setOverContainerId(null);
    }
  }, []);

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active: dragged, over } = event;
    const type = readDragType(dragged.data.current);
    setActive(null);
    setOverContainerId(null);
    if (!over || !type) return;

    try {
      if (type === "row") {
        if (readDragType(over.data.current) !== "row") return;
        const activeTierId = parseRowSortableId(String(dragged.id));
        const overTierId = parseRowSortableId(String(over.id));
        if (!activeTierId || !overTierId || overTierId === UNRANKED_ID) return;
        setStore((prev) => reorderTiers(prev, activeTierId, overTierId));
        return;
      }

      if (type !== "item") return;
      const itemId = parseItemSortableId(String(dragged.id));
      const dest = resolveItemDropContainer(over, getSnapshot());
      if (!itemId || !dest) return;

      const destIds = getContainerItemIds(getSnapshot(), dest);
      const overType = readDragType(over.data.current);
      let destIndex = destIds.length;
      if (overType === "item") {
        const overItemId = parseItemSortableId(String(over.id));
        const index = overItemId ? destIds.indexOf(overItemId) : -1;
        if (index >= 0) destIndex = index;
      }
      setStore((prev) => moveItemToContainer(prev, itemId, dest, destIndex));
    } catch (error) {
      console.error(error);
    }
  }, []);

  const handleDragCancel = useCallback(() => {
    setActive(null);
    setOverContainerId(null);
  }, []);

  const updateTitle = (title: string) => {
    setStore((prev) => ({ ...prev, title }));
  };

  const updateWatermark = (watermark: string) => {
    setStore((prev) => ({ ...prev, watermark }));
  };

  const addItem = (container: string, label: string) => {
    const trimmed = label.trim();
    if (!trimmed) return;
    const id = createId();
    setStore((prev) => {
      const withItem = {
        ...prev,
        items: { ...prev.items, [id]: { id, label: trimmed } },
      };
      return moveItemToContainer(
        withItem,
        id,
        container,
        getContainerItemIds(withItem, container).length,
      );
    });
  };

  const renameItem = (itemId: string, label: string) => {
    const trimmed = label.trim();
    if (!trimmed) return;
    setStore((prev) => {
      const current = prev.items[itemId];
      if (!current) return prev;
      return {
        ...prev,
        items: {
          ...prev.items,
          [itemId]: { ...current, label: trimmed },
        },
      };
    });
  };

  const deleteItem = (itemId: string) => {
    setStore((prev) => {
      const items = { ...prev.items };
      delete items[itemId];
      return {
        ...prev,
        items,
        unrankedIds: (prev.unrankedIds ?? []).filter((id) => id !== itemId),
        tiers: prev.tiers.map((tier) => ({
          ...tier,
          itemIds: tier.itemIds.filter((id) => id !== itemId),
        })),
      };
    });
  };

  const moveItemToTier = (itemId: string, container: string) => {
    setStore((prev) =>
      moveItemToContainer(
        prev,
        itemId,
        container,
        getContainerItemIds(prev, container).length,
      ),
    );
  };

  const updateTier = (tierId: string, patch: Partial<Pick<Tier, "label" | "color">>) => {
    setStore((prev) => ({
      ...prev,
      tiers: prev.tiers.map((tier) =>
        tier.id === tierId ? { ...tier, ...patch } : tier,
      ),
    }));
  };

  const addTier = () => {
    setStore((prev) => ({
      ...prev,
      tiers: [
        ...prev.tiers,
        {
          id: createId(),
          label: nextTierLabel(prev.tiers),
          color: nextTierColor(prev.tiers.length),
          itemIds: [],
        },
      ],
    }));
  };

  const deleteTier = (tierId: string) => {
    setStore((prev) => {
      if (prev.tiers.length <= 1) return prev;
      const tier = prev.tiers.find((entry) => entry.id === tierId);
      if (!tier) return prev;
      return {
        ...prev,
        unrankedIds: [...(prev.unrankedIds ?? []), ...(tier.itemIds ?? [])],
        tiers: prev.tiers.filter((entry) => entry.id !== tierId),
      };
    });
  };

  const reset = () => {
    setStore(createDefaultState());
  };

  const downloadPng = async () => {
    const node = exportRef.current;
    if (!node) return;
    setExporting(true);
    const previousLeft = node.style.left;
    // html-to-image skips off-screen nodes; park the 1600x1000 canvas
    // in-viewport (behind the UI) for the capture, then restore.
    node.style.left = "0px";
    node.style.top = "0px";
    try {
      await document.fonts.ready;
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      });
      const dataUrl = await toPng(node, {
        width: CANVAS_WIDTH,
        height: CANVAS_HEIGHT,
        canvasWidth: CANVAS_WIDTH,
        canvasHeight: CANVAS_HEIGHT,
        pixelRatio: 1,
        cacheBust: true,
        backgroundColor: COLORS.page,
      });
      const link = document.createElement("a");
      link.download = `${slugify(state.title)}.png`;
      link.href = dataUrl;
      link.click();
    } finally {
      node.style.left = previousLeft;
      setExporting(false);
    }
  };

  const activeItemId = active?.type === "item" ? parseItemSortableId(active.id) : null;
  const activeItem = activeItemId ? state.items[activeItemId] : undefined;
  const activeTier =
    active?.type === "row"
      ? state.tiers.find((tier) => rowSortableId(tier.id) === active.id)
      : undefined;

  return (
    <div
      className="flex min-h-screen flex-col text-white"
      style={{ background: COLORS.page, fontFamily: "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif" }}
    >
      <header className="mx-auto flex w-full max-w-[1100px] flex-wrap items-center justify-between gap-3 px-4 pt-6 pb-2">
        <div className="flex items-center gap-2">
          <Button onClick={downloadPng} disabled={exporting}>
            <Download data-icon="inline-start" />
            {exporting ? "Exporting…" : "Download PNG"}
          </Button>
          <Button variant="outline" onClick={reset}>
            <RotateCcw data-icon="inline-start" />
            Reset
          </Button>
          <Button variant="secondary" onClick={addTier}>
            <Plus data-icon="inline-start" />
            Add tier
          </Button>
        </div>
        <label className="flex items-center gap-2 text-sm text-[#8a8a96]">
          Watermark
          <Input
            value={state.watermark}
            onChange={(event) => updateWatermark(event.target.value)}
            className="h-8 w-36 border-[#4a4a5a] bg-[#2d2d38] text-white md:text-sm"
            aria-label="Watermark handle"
          />
        </label>
      </header>

      <main className="mx-auto w-full max-w-[1100px] flex-1 px-4 pt-4 pb-12">
        <EditableTitle value={state.title} onChange={updateTitle} />

        <DndContext
          id="tier-list"
          sensors={sensors}
          collisionDetection={collisionDetection}
          measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
          onDragCancel={handleDragCancel}
        >
          <SortableContext
            items={state.tiers.map((tier) => rowSortableId(tier.id))}
            strategy={verticalListSortingStrategy}
          >
            <div className="relative flex flex-col gap-2">
              {state.tiers.map((tier) => (
                <TierRow
                  key={tier.id}
                  tier={tier}
                  items={state.items}
                  tiers={state.tiers}
                  canDelete={state.tiers.length > 1}
                  dragType={active?.type ?? null}
                  isDropTarget={overContainerId === tier.id}
                  onAddItem={addItem}
                  onRenameItem={renameItem}
                  onDeleteItem={deleteItem}
                  onMoveItem={moveItemToTier}
                  onUpdateTier={updateTier}
                  onDeleteTier={deleteTier}
                />
              ))}
              {state.watermark.trim() ? (
                <p className="pointer-events-none absolute right-1 -bottom-8 text-sm font-medium text-[#8a8a96]">
                  {state.watermark.trim()}
                </p>
              ) : null}
            </div>
          </SortableContext>
          <UnrankedPool
            itemIds={state.unrankedIds ?? []}
            items={state.items}
            tiers={state.tiers}
            dragType={active?.type ?? null}
            isDropTarget={overContainerId === UNRANKED_ID}
            onAddItem={addItem}
            onRenameItem={renameItem}
            onDeleteItem={deleteItem}
            onMoveItem={moveItemToTier}
          />
          <DragOverlay dropAnimation={null}>
            {activeItem ? <ItemChip item={activeItem} overlay /> : null}
            {activeTier ? <RowDragPreview tier={activeTier} /> : null}
          </DragOverlay>
        </DndContext>
      </main>

      <SiteFooter />
      <ExportCanvas ref={exportRef} state={state} />
    </div>
  );
}

const titleClassName =
  "mb-6 block h-[1.15em] w-full min-w-0 appearance-none border-0 bg-transparent p-0 text-center text-[clamp(1.4rem,6vw,3.75rem)] font-extrabold leading-none tracking-tight text-white shadow-none outline-none ring-0 focus-visible:border-0 focus-visible:ring-0";

function EditableTitle({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  const [focused, setFocused] = useState(false);
  const skipCommit = useRef(false);
  const display = value.trim() || "Untitled";

  return (
    <input
      aria-label="Tier list title"
      title="Click to edit title"
      value={focused ? draft : display}
      onFocus={() => {
        skipCommit.current = false;
        setDraft(display);
        setFocused(true);
      }}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        if (!skipCommit.current) {
          onChange(draft.trim() || "Untitled");
        }
        skipCommit.current = false;
        setFocused(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          event.currentTarget.blur();
        }
        if (event.key === "Escape") {
          event.preventDefault();
          skipCommit.current = true;
          setDraft(display);
          event.currentTarget.blur();
        }
      }}
      className={titleClassName}
    />
  );
}

function TierRow({
  tier,
  items,
  tiers,
  canDelete,
  dragType,
  isDropTarget,
  onAddItem,
  onRenameItem,
  onDeleteItem,
  onMoveItem,
  onUpdateTier,
  onDeleteTier,
}: {
  tier: Tier;
  items: Record<string, TierItem>;
  tiers: Tier[];
  canDelete: boolean;
  dragType: DragType | null;
  isDropTarget: boolean;
  onAddItem: (tierId: string, label: string) => void;
  onRenameItem: (itemId: string, label: string) => void;
  onDeleteItem: (itemId: string) => void;
  onMoveItem: (itemId: string, tierId: string) => void;
  onUpdateTier: (tierId: string, patch: Partial<Pick<Tier, "label" | "color">>) => void;
  onDeleteTier: (tierId: string) => void;
}) {
  const { setNodeRef: setDropRef } = useDroppable({
    id: containerId(tier.id),
    data: { type: "container", containerId: tier.id },
  });
  const {
    attributes,
    listeners,
    setNodeRef: setSortRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: rowSortableId(tier.id),
    data: { type: "row", tierId: tier.id },
    disabled: dragType === "item",
  });

  return (
    <div
      ref={setSortRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.45 : 1,
      }}
      className="group/row flex min-h-[5.75rem] items-stretch"
      data-tier-row={tier.id}
    >
      <button
        type="button"
        className={cn(
          "flex w-7 shrink-0 touch-none items-center justify-center text-[#8a8a96] hover:text-white",
          isDragging ? "cursor-grabbing" : "cursor-grab",
        )}
        aria-label={`Reorder ${tier.label} tier`}
        data-row-handle={tier.id}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-4" />
      </button>
      <TierLabelEditor
        tier={tier}
        canDelete={canDelete}
        onUpdateTier={onUpdateTier}
        onDeleteTier={onDeleteTier}
      />
      <SortableContext
        items={(tier.itemIds ?? []).map((id) => itemSortableId(id))}
        strategy={rectSortingStrategy}
      >
        <div
          ref={setDropRef}
          data-tier-drop={tier.id}
          className={cn(
            "flex min-h-[5.75rem] min-w-0 flex-1 flex-wrap content-center items-center gap-2.5 px-4 py-3",
            isDropTarget && dragType === "item" && "ring-2 ring-white/25 ring-inset",
          )}
          style={{ background: COLORS.rowBody }}
        >
          {(tier.itemIds ?? []).map((itemId) => {
            const item = items[itemId];
            if (!item) return null;
            return (
              <SortableItem
                key={item.id}
                item={item}
                tiers={tiers}
                currentTierId={tier.id}
                dragType={dragType}
                onRename={onRenameItem}
                onDelete={onDeleteItem}
                onMove={onMoveItem}
              />
            );
          })}
          <AddItemControl onAdd={(label) => onAddItem(tier.id, label)} />
        </div>
      </SortableContext>
    </div>
  );
}

function TierLabelEditor({
  tier,
  canDelete,
  onUpdateTier,
  onDeleteTier,
}: {
  tier: Tier;
  canDelete: boolean;
  onUpdateTier: (tierId: string, patch: Partial<Pick<Tier, "label" | "color">>) => void;
  onDeleteTier: (tierId: string) => void;
}) {
  return (
    <Popover>
      <PopoverTrigger
        className="cursor-pointer whitespace-normal"
        style={tierLabelTriggerStyle(tier)}
        title="Edit tier"
      >
        <TierLabelText label={tier.label} />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-56">
        <PopoverTitle>Edit tier</PopoverTitle>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Label
          <textarea
            value={tier.label}
            rows={3}
            aria-label={`${tier.label} label`}
            onChange={(event) => {
              const next = event.target.value;
              if (next.trim()) onUpdateTier(tier.id, { label: next });
            }}
            onBlur={(event) => {
              const next = event.target.value.trim();
              if (next) onUpdateTier(tier.id, { label: next });
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                event.currentTarget.blur();
              }
            }}
            className="min-h-16 w-full min-w-0 resize-y rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm break-words [overflow-wrap:anywhere] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
          />
        </label>
        <label className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          Color
          <input
            type="color"
            value={tier.color}
            onChange={(event) => onUpdateTier(tier.id, { color: event.target.value })}
            className="h-8 w-14 cursor-pointer rounded border border-input bg-transparent p-0.5"
            aria-label={`${tier.label} color`}
          />
        </label>
        <Button
          variant="destructive"
          size="sm"
          disabled={!canDelete}
          onClick={() => onDeleteTier(tier.id)}
        >
          <Trash data-icon="inline-start" />
          Remove tier
        </Button>
      </PopoverContent>
    </Popover>
  );
}

function AddItemControl({ onAdd }: { onAdd: (label: string) => void }) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");

  const submit = () => {
    if (!label.trim()) return;
    onAdd(label);
    setLabel("");
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={(next) => setOpen(next)}>
      <PopoverTrigger
        className={cn(
          buttonVariants({ variant: "ghost", size: "sm" }),
          "opacity-100 transition-opacity sm:opacity-0 sm:group-hover/row:opacity-100 sm:group-focus-within/row:opacity-100 data-popup-open:opacity-100",
        )}
        aria-label="Add item"
      >
        <Plus />
        Add
      </PopoverTrigger>
      <PopoverContent align="start" className="w-56">
        <PopoverTitle>New item</PopoverTitle>
        <Input
          autoFocus
          value={label}
          placeholder="Item name"
          onChange={(event) => setLabel(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") submit();
          }}
        />
        <Button onClick={submit} disabled={!label.trim()}>
          Add item
        </Button>
      </PopoverContent>
    </Popover>
  );
}

function UnrankedPool({
  itemIds,
  items,
  tiers,
  dragType,
  isDropTarget,
  onAddItem,
  onRenameItem,
  onDeleteItem,
  onMoveItem,
}: {
  itemIds: string[];
  items: Record<string, TierItem>;
  tiers: Tier[];
  dragType: DragType | null;
  isDropTarget: boolean;
  onAddItem: (container: string, label: string) => void;
  onRenameItem: (itemId: string, label: string) => void;
  onDeleteItem: (itemId: string) => void;
  onMoveItem: (itemId: string, container: string) => void;
}) {
  const { setNodeRef } = useDroppable({
    id: containerId(UNRANKED_ID),
    data: { type: "container", containerId: UNRANKED_ID },
  });

  return (
    <section className="group/row mt-12">
      <h2 className="mb-2 text-sm font-medium text-[#8a8a96]">Unranked</h2>
      <SortableContext
        items={itemIds.map((id) => itemSortableId(id))}
        strategy={rectSortingStrategy}
      >
        <div
          ref={setNodeRef}
          data-unranked-pool=""
          className={cn(
            "flex min-h-[5.75rem] min-w-0 flex-wrap content-center items-center gap-2.5 rounded-md px-4 py-3",
            isDropTarget && dragType === "item" && "ring-2 ring-white/25 ring-inset",
          )}
          style={{ background: COLORS.rowBody }}
        >
          {itemIds.map((itemId) => {
            const item = items[itemId];
            if (!item) return null;
            return (
              <SortableItem
                key={item.id}
                item={item}
                tiers={tiers}
                currentTierId={UNRANKED_ID}
                dragType={dragType}
                onRename={onRenameItem}
                onDelete={onDeleteItem}
                onMove={onMoveItem}
              />
            );
          })}
          <AddItemControl onAdd={(label) => onAddItem(UNRANKED_ID, label)} />
          {itemIds.length === 0 ? (
            <span className="text-sm text-[#8a8a96]">Drag items here</span>
          ) : null}
        </div>
      </SortableContext>
    </section>
  );
}

function RowDragPreview({ tier }: { tier: Tier }) {
  return (
    <div className="flex items-center gap-2 rounded-md border border-[#4a4a5a] bg-[#1c1c22] px-3 py-2 shadow-lg">
      <div
        className="flex size-10 items-center justify-center text-sm font-extrabold"
        style={{ background: tier.color, color: COLORS.labelText }}
      >
        {tier.label.slice(0, 3)}
      </div>
      <span className="text-sm font-semibold text-white">Move {tier.label}</span>
    </div>
  );
}

function SortableItem({
  item,
  tiers,
  currentTierId,
  dragType,
  onRename,
  onDelete,
  onMove,
}: {
  item: TierItem;
  tiers: Tier[];
  currentTierId: string;
  dragType: DragType | null;
  onRename: (itemId: string, label: string) => void;
  onDelete: (itemId: string) => void;
  onMove: (itemId: string, container: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({
      id: itemSortableId(item.id),
      data: { type: "item", containerId: currentTierId },
      disabled: editing || dragType === "row",
    });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0 : 1,
      }}
      className="group/item relative max-w-full"
      data-item={item.id}
      {...attributes}
      {...listeners}
    >
      {editing ? (
        <InlineItemEditor
          value={item.label}
          onCancel={() => setEditing(false)}
          onSave={(label) => {
            onRename(item.id, label);
            setEditing(false);
          }}
        />
      ) : (
        <ItemChip item={item} onDoubleClick={() => setEditing(true)}>
          <div className="absolute -top-2 -right-2 flex gap-0.5 opacity-0 group-hover/item:opacity-100 group-focus-within/item:opacity-100">
            <button
              type="button"
              className="flex size-6 items-center justify-center rounded-full border border-[#4a4a5a] bg-[#2d2d38] text-white shadow"
              aria-label={`Rename ${item.label}`}
              onClick={(event) => {
                event.stopPropagation();
                setEditing(true);
              }}
              onPointerDown={(event) => event.stopPropagation()}
            >
              <Pencil className="size-3" />
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger
                className="flex size-6 items-center justify-center rounded-full border border-[#4a4a5a] bg-[#2d2d38] text-white shadow"
                aria-label={`${item.label} actions`}
                onPointerDown={(event) => event.stopPropagation()}
              >
                <Ellipsis className="size-3" />
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="min-w-40"
                onPointerDown={(event) => event.stopPropagation()}
              >
                <DropdownMenuItem onClick={() => setEditing(true)}>
                  Rename
                </DropdownMenuItem>
                {tiers.map((tier) => (
                  <DropdownMenuItem
                    key={tier.id}
                    disabled={tier.id === currentTierId}
                    onClick={() => onMove(item.id, tier.id)}
                  >
                    Move to {tier.label}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuItem
                  disabled={currentTierId === UNRANKED_ID}
                  onClick={() => onMove(item.id, UNRANKED_ID)}
                >
                  Move to Unranked
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={() => onDelete(item.id)}>
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </ItemChip>
      )}
    </div>
  );
}

function InlineItemEditor({
  value,
  onSave,
  onCancel,
}: {
  value: string;
  onSave: (value: string) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(value);

  return (
    <input
      autoFocus
      value={draft}
      aria-label="Item name"
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        if (draft.trim()) onSave(draft);
        else onCancel();
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape") onCancel();
      }}
      onPointerDown={(event) => event.stopPropagation()}
      className="rounded-[10px] border px-4 py-2 text-base font-bold text-white outline-none"
      style={{
        background: COLORS.chip,
        borderColor: COLORS.chipBorder,
      }}
    />
  );
}

function ItemChip({
  item,
  overlay = false,
  children,
  onDoubleClick,
}: {
  item: TierItem;
  overlay?: boolean;
  children?: ReactNode;
  onDoubleClick?: () => void;
}) {
  return (
    <div
      className={cn(
        "relative max-w-full rounded-[10px] border px-4 py-2 text-base font-bold break-words text-white select-none",
        overlay ? "cursor-grabbing shadow-lg" : "cursor-grab touch-none",
      )}
      style={{
        background: COLORS.chip,
        borderColor: COLORS.chipBorder,
      }}
      onDoubleClick={onDoubleClick}
    >
      {item.label}
      {children}
    </div>
  );
}
