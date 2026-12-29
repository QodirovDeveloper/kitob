/** Saytning nomi, kitob muqovasidagidek yozilgan. O'qish ekranida bosilsa, bosh sahifaga qaytaradi. */
export function Brand({ label, onClick }: { label: string; onClick?: () => void }) {
  const className = "flex h-9 items-center rounded-[3px] font-serif text-lg whitespace-nowrap text-paper/90";
  const content = "Reading Rain";
  if (!onClick) return <div className={className}>{content}</div>;
  return (
    <button type="button" title={label} aria-label={`Reading Rain, ${label}`} onClick={onClick} className={`${className} transition hover:text-paper`}>
      {content}
    </button>
  );
}
