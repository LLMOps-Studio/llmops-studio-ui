/** The Evenbeam mark. The body takes the text color; the beam is amber. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 256 256" aria-hidden className={className}>
      <path fill="currentColor" d="M68 26h168v44H112v36H68zM68 150h44v36h124v44H68z" />
      <path fill="#F59E0B" d="M20 106h48v44H20zM112 106h124v44H112z" />
      <path fill="#FCD34D" d="M68 106h44v44H68z" />
    </svg>
  );
}
