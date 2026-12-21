/**
 * The background of the signed-in pages: two blurred colour bands that move
 * slowly, top and bottom. They stop when the system asks for reduced motion.
 */
export function Aurora() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-canvas">
      <div
        className="eb-motion absolute -top-64 right-[-15%] left-[-15%] h-[620px] blur-[70px]"
        style={{
          opacity: 'var(--eb-aurora-opacity)',
          background:
            'linear-gradient(100deg, transparent 5%, var(--eb-aurora-1) 25%, var(--eb-aurora-2) 48%, var(--eb-aurora-3) 70%, transparent 92%)',
          animation: 'eb-aurora 18s ease-in-out infinite',
        }}
      />
      <div
        className="eb-motion absolute right-[-10%] -bottom-80 left-[-10%] h-[520px] opacity-45 blur-[90px]"
        style={{
          background: 'linear-gradient(80deg, transparent 10%, var(--eb-aurora-3) 40%, var(--eb-aurora-1) 65%, transparent 90%)',
          animation: 'eb-aurora-2 24s ease-in-out infinite',
        }}
      />
      <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, transparent 0, var(--eb-canvas) 62%, transparent 100%)' }} />
    </div>
  );
}
