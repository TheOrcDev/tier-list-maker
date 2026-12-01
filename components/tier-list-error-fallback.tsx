"use client";

import { Button } from "@/components/ui/button";
import { resetStore } from "@/lib/tier-list";

export function TierListErrorFallback({
  onRetry,
}: {
  onRetry?: () => void;
}) {
  const handleReset = () => {
    resetStore();
    onRetry?.();
    if (!onRetry && typeof window !== "undefined") {
      window.location.reload();
    }
  };

  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center text-white"
      style={{ background: "#111114" }}
    >
      <h1 className="text-2xl font-bold">Something went wrong</h1>
      <p className="max-w-md text-sm text-[#8a8a96]">
        The tier list hit an error while editing. Reset clears saved data and
        restores the default list.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {onRetry ? (
          <Button variant="outline" onClick={onRetry}>
            Try again
          </Button>
        ) : null}
        <Button onClick={handleReset}>Reset list</Button>
      </div>
    </div>
  );
}
