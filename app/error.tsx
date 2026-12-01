"use client";

import { TierListErrorFallback } from "@/components/tier-list-error-fallback";

export default function Error({
  reset,
  retry,
}: {
  error: unknown;
  reset?: () => void;
  retry?: () => void;
}) {
  return <TierListErrorFallback onRetry={retry ?? reset} />;
}
