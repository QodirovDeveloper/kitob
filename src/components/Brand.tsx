import { BookOpen } from "lucide-react";

/** Kichik logotip. O'qish ekranida bosilsa, bosh sahifaga qaytaradi. */
export function Brand({ label, onClick }: { label: string; onClick?: () => void }) {
  const className = "flex h-9 items-center gap-2 rounded-full px-2 text-sm font-medium whitespace-nowrap text-white/80";
  const content = (
    <>
      <BookOpen className="size-[18px]" aria-hidden="true" />
      Reading Rain
    </>
  );
  if (!onClick) return <div className={className}>{content}</div>;
  return (
    <button type="button" title={label} aria-label={`Reading Rain, ${label}`} onClick={onClick} className={`${className} transition hover:bg-white/10 hover:text-white`}>
      {content}
    </button>
  );
}
