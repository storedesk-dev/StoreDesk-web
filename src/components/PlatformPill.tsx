import { AndroidIcon, AppleIcon } from "@/components/BrandIcons";

/** The two phone platforms as marks in a small glass pill; the words are for screen readers. */
export function PlatformPill({ className = "" }: { className?: string }) {
  return (
    <span className={`sd-glass inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[var(--ink)] ${className}`}>
      <AppleIcon className="h-5 w-5" />
      <span className="h-4 w-px bg-[var(--line-strong)]" aria-hidden />
      <AndroidIcon className="h-5 w-5 text-[#3ddc84]" />
      <span className="sr-only">iPhone · Android</span>
    </span>
  );
}
