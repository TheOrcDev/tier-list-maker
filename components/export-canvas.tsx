import type { Ref } from "react";

import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  COLORS,
  type TierListState,
} from "@/lib/tier-list";

const FONT =
  'var(--font-geist-sans), ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';

type ExportCanvasProps = {
  state: TierListState;
};

export function ExportCanvas({
  state,
  ref,
}: ExportCanvasProps & { ref?: Ref<HTMLDivElement> }) {
  const title = state.title.trim() || "Untitled";
  const watermark = state.watermark.trim();

  return (
    <div
      ref={ref}
      data-export-canvas="true"
      style={{
        position: "fixed",
        left: -10000,
        top: 0,
        width: CANVAS_WIDTH,
        height: CANVAS_HEIGHT,
        background: COLORS.page,
        color: COLORS.title,
        fontFamily: FONT,
        boxSizing: "border-box",
        overflow: "hidden",
        zIndex: -1,
      }}
    >
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          boxSizing: "border-box",
          padding: "48px 56px 44px",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <h1
          style={{
            margin: "0 0 28px",
            textAlign: "center",
            fontSize: 72,
            lineHeight: 1.05,
            fontWeight: 800,
            letterSpacing: "-0.03em",
            color: COLORS.title,
            flexShrink: 0,
          }}
        >
          {title}
        </h1>

        <div
          style={{
            flex: 1,
            minHeight: 0,
            display: "flex",
            flexDirection: "column",
            gap: 8,
          }}
        >
          {state.tiers.map((tier) => (
            <div
              key={tier.id}
              style={{
                flex: 1,
                minHeight: 0,
                display: "flex",
                background: COLORS.rowBody,
              }}
            >
              <div
                style={{
                  aspectRatio: "1 / 1",
                  height: "100%",
                  flex: "0 0 auto",
                  background: tier.color,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: COLORS.labelText,
                  fontWeight: 800,
                  fontSize: tier.label.length > 2 ? 28 : tier.label.length > 1 ? 40 : 56,
                  letterSpacing: "-0.03em",
                  lineHeight: 1,
                  padding: 8,
                  boxSizing: "border-box",
                  textAlign: "center",
                  overflow: "hidden",
                }}
              >
                {tier.label}
              </div>
              <div
                style={{
                  flex: 1,
                  minWidth: 0,
                  display: "flex",
                  flexWrap: "wrap",
                  alignContent: "flex-start",
                  alignItems: "flex-start",
                  gap: 10,
                  padding: "14px 16px",
                  boxSizing: "border-box",
                  overflow: "hidden",
                }}
              >
                {tier.itemIds.map((itemId) => {
                  const item = state.items[itemId];
                  if (!item) return null;
                  return (
                    <span
                      key={item.id}
                      style={{
                        background: COLORS.chip,
                        border: `1px solid ${COLORS.chipBorder}`,
                        borderRadius: 10,
                        color: COLORS.title,
                        fontWeight: 700,
                        fontSize: 22,
                        lineHeight: 1.2,
                        padding: "8px 16px",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {item.label}
                    </span>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {watermark ? (
          <div
            style={{
              position: "absolute",
              right: 32,
              bottom: 18,
              color: COLORS.watermark,
              fontSize: 18,
              fontWeight: 500,
              letterSpacing: "0.01em",
            }}
          >
            {watermark}
          </div>
        ) : null}
      </div>
    </div>
  );
}
