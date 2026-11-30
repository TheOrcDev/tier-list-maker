"use client";

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { toPng } from "html-to-image";
import {
  Download,
  Ellipsis,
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
  containerId,
  createDefaultState,
  createId,
  getServerSnapshot,
  getSnapshot,
  nextTierColor,
  nextTierLabel,
  parseContainerId,
  setStore,
  slugify,
  subscribe,
  type Tier,
  type TierItem,
} from "@/lib/tier-list";
import { cn } from "@/lib/utils";

export function TierListApp() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const findContainer = useCallback((id: string) => {
    const parsed = parseContainerId(id);
    if (parsed) return parsed;
    return getSnapshot().tiers.find((tier) => tier.itemIds.includes(id))?.id;
  }, []);

  const handleDragStart = useCallback((event: DragStartEvent) => {
    setActiveId(String(event.active.id));
  }, []);

  const handleDragOver = useCallback(
    (event: DragOverEvent) => {
      const { active, over } = event;
      if (!over) return;

      const activeItemId = String(active.id);
      const overId = String(over.id);
      const activeContainer = findContainer(activeItemId);
      const overContainer = findContainer(overId);
      if (!activeContainer || !overContainer || activeContainer === overContainer) {
        return;
      }

      setStore((prev) => {
        const source = prev.tiers.find((tier) => tier.id === activeContainer);
        const target = prev.tiers.find((tier) => tier.id === overContainer);
        if (!source || !target) return prev;

        const overIndex = target.itemIds.indexOf(overId);
        const newIndex = overIndex >= 0 ? overIndex : target.itemIds.length;

        return {
          ...prev,
          tiers: prev.tiers.map((tier) => {
            if (tier.id === activeContainer) {
              return {
                ...tier,
                itemIds: tier.itemIds.filter((id) => id !== activeItemId),
              };
            }
            if (tier.id === overContainer) {
              const next = tier.itemIds.filter((id) => id !== activeItemId);
              next.splice(newIndex, 0, activeItemId);
              return { ...tier, itemIds: next };
            }
            return tier;
          }),
        };
      });
    },
    [findContainer],
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      setActiveId(null);
      if (!over) return;

      const activeItemId = String(active.id);
      const overId = String(over.id);
      const activeContainer = findContainer(activeItemId);
      const overContainer = findContainer(overId);
      if (!activeContainer || !overContainer || activeContainer !== overContainer) {
        return;
      }
      if (activeItemId === overId) return;

      setStore((prev) => {
        const tier = prev.tiers.find((entry) => entry.id === activeContainer);
        if (!tier) return prev;
        const oldIndex = tier.itemIds.indexOf(activeItemId);
        const newIndex = parseContainerId(overId)
          ? tier.itemIds.length - 1
          : tier.itemIds.indexOf(overId);
        if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) return prev;
        return {
          ...prev,
          tiers: prev.tiers.map((entry) =>
            entry.id === activeContainer
              ? { ...entry, itemIds: arrayMove(entry.itemIds, oldIndex, newIndex) }
              : entry,
          ),
        };
      });
    },
    [findContainer],
  );

  const updateTitle = (title: string) => {
    setStore((prev) => ({ ...prev, title }));
  };

  const updateWatermark = (watermark: string) => {
    setStore((prev) => ({ ...prev, watermark }));
  };

  const addItem = (tierId: string, label: string) => {
    const trimmed = label.trim();
    if (!trimmed) return;
    const id = createId();
    setStore((prev) => ({
      ...prev,
      items: { ...prev.items, [id]: { id, label: trimmed } },
      tiers: prev.tiers.map((tier) =>
        tier.id === tierId ? { ...tier, itemIds: [...tier.itemIds, id] } : tier,
      ),
    }));
  };

  const renameItem = (itemId: string, label: string) => {
    const trimmed = label.trim();
    if (!trimmed) return;
    setStore((prev) => ({
      ...prev,
      items: {
        ...prev.items,
        [itemId]: { ...prev.items[itemId], label: trimmed },
      },
    }));
  };

  const deleteItem = (itemId: string) => {
    setStore((prev) => {
      const items = { ...prev.items };
      delete items[itemId];
      return {
        ...prev,
        items,
        tiers: prev.tiers.map((tier) => ({
          ...tier,
          itemIds: tier.itemIds.filter((id) => id !== itemId),
        })),
      };
    });
  };

  const moveItemToTier = (itemId: string, tierId: string) => {
    setStore((prev) => ({
      ...prev,
      tiers: prev.tiers.map((tier) => {
        const without = tier.itemIds.filter((id) => id !== itemId);
        if (tier.id === tierId) {
          return { ...tier, itemIds: [...without, itemId] };
        }
        return { ...tier, itemIds: without };
      }),
    }));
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
      const items = { ...prev.items };
      for (const itemId of tier.itemIds) delete items[itemId];
      return {
        ...prev,
        items,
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

  const activeItem = activeId ? state.items[activeId] : undefined;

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
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
          onDragCancel={() => setActiveId(null)}
        >
          <div className="relative flex flex-col gap-2">
            {state.tiers.map((tier) => (
              <TierRow
                key={tier.id}
                tier={tier}
                items={state.items}
                tiers={state.tiers}
                canDelete={state.tiers.length > 1}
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
          <DragOverlay dropAnimation={null}>
            {activeItem ? <ItemChip item={activeItem} overlay /> : null}
          </DragOverlay>
        </DndContext>
      </main>

      <SiteFooter />
      <ExportCanvas ref={exportRef} state={state} />
    </div>
  );
}

const titleClassName =
  "mb-6 block h-[1.15em] w-full appearance-none border-0 bg-transparent p-0 text-center text-5xl font-extrabold leading-none tracking-tight text-white shadow-none outline-none ring-0 focus-visible:border-0 focus-visible:ring-0 md:text-6xl";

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
  onAddItem: (tierId: string, label: string) => void;
  onRenameItem: (itemId: string, label: string) => void;
  onDeleteItem: (itemId: string) => void;
  onMoveItem: (itemId: string, tierId: string) => void;
  onUpdateTier: (tierId: string, patch: Partial<Pick<Tier, "label" | "color">>) => void;
  onDeleteTier: (tierId: string) => void;
}) {
  const { setNodeRef } = useDroppable({
    id: containerId(tier.id),
    data: { type: "tier", tierId: tier.id },
  });

  return (
    <div className="group/row flex min-h-[5.75rem] items-stretch">
      <TierLabelEditor
        tier={tier}
        canDelete={canDelete}
        onUpdateTier={onUpdateTier}
        onDeleteTier={onDeleteTier}
      />
      <SortableContext items={tier.itemIds} strategy={rectSortingStrategy}>
        <div
          ref={setNodeRef}
          className="flex min-h-[5.75rem] flex-1 flex-wrap content-center items-center gap-2.5 px-4 py-3"
          style={{ background: COLORS.rowBody }}
        >
          {tier.itemIds.map((itemId) => {
            const item = items[itemId];
            if (!item) return null;
            return (
              <SortableItem
                key={item.id}
                item={item}
                tiers={tiers}
                currentTierId={tier.id}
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
        className="flex aspect-square min-h-[5.75rem] w-[5.75rem] shrink-0 cursor-pointer items-center justify-center px-1 text-center text-4xl font-extrabold tracking-tight"
        style={{ background: tier.color, color: COLORS.labelText }}
        title="Edit tier"
      >
        {tier.label}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-56">
        <PopoverTitle>Edit tier</PopoverTitle>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Label
          <Input
            value={tier.label}
            onChange={(event) => {
              const next = event.target.value;
              if (next.trim()) onUpdateTier(tier.id, { label: next });
            }}
            onBlur={(event) => {
              const next = event.target.value.trim();
              if (next) onUpdateTier(tier.id, { label: next });
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
            }}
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
          "opacity-0 transition-opacity group-hover/row:opacity-100 group-focus-within/row:opacity-100 data-popup-open:opacity-100",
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

function SortableItem({
  item,
  tiers,
  currentTierId,
  onRename,
  onDelete,
  onMove,
}: {
  item: TierItem;
  tiers: Tier[];
  currentTierId: string;
  onRename: (itemId: string, label: string) => void;
  onDelete: (itemId: string) => void;
  onMove: (itemId: string, tierId: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({
      id: item.id,
      data: { type: "item" },
      disabled: editing,
    });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.35 : 1,
      }}
      className="group/item relative"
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
        "relative rounded-[10px] border px-4 py-2 text-base font-bold text-white select-none",
        overlay ? "cursor-grabbing shadow-lg" : "cursor-grab",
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
