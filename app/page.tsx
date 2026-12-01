import { TierListErrorBoundary } from "@/components/tier-list-error-boundary";
import { TierListApp } from "@/components/tier-list-app";

export default function Home() {
  return (
    <TierListErrorBoundary>
      <TierListApp />
    </TierListErrorBoundary>
  );
}
