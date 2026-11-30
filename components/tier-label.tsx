import {
  EDITOR_LABEL_WIDTH_PX,
  tierLabelBoxStyle,
  type Tier,
} from "@/lib/tier-list";

export function TierLabelText({ label }: { label: string }) {
  return (
    <span
      className="max-w-full min-w-0 [overflow-wrap:anywhere] [word-break:break-word]"
      style={{ overflowWrap: "anywhere", wordBreak: "break-word" }}
    >
      {label}
    </span>
  );
}

export function tierLabelTriggerStyle(tier: Tier) {
  return tierLabelBoxStyle(tier.label, tier.color, EDITOR_LABEL_WIDTH_PX);
}
