import { KineticTextLoader } from "@/components/ui/kinetic-text-loader";

/** Full-width loading state for app screens. */
export function PageLoader() {
  return (
    <div role="status" aria-label="Loading" className="flex h-40 items-center justify-center overflow-hidden">
      <KineticTextLoader className="origin-center scale-[0.6]" />
    </div>
  );
}
