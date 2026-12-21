import { useEffect, useState } from 'react';
import { BrandMark } from '../components/ui';
import { t } from '../i18n';

const PHRASES = ['Gate every release.', 'Prove that v2 beats v1.', 'Ship agents without guesswork.', 'Keep your data at home.'];

/**
 * A headline that types a phrase, waits, deletes it and types the next one.
 * With reduced motion it shows the first phrase and does not move.
 */
class Typewriter {
  static readonly STEP_MS = 60;
  static readonly HOLD_STEPS = 30;

  phrase = 0;
  length = PHRASES[0].length;
  deleting = true;
  private hold = Typewriter.HOLD_STEPS;

  /** One step; returns the visible text. */
  step(): string {
    const full = PHRASES[this.phrase];
    if (this.hold > 0) {
      this.hold -= 1;
    } else if (!this.deleting && this.length < full.length) {
      this.length += 1;
    } else if (!this.deleting) {
      this.deleting = true;
      this.hold = Typewriter.HOLD_STEPS;
    } else if (this.length > 0) {
      this.length -= 1;
    } else {
      this.deleting = false;
      this.phrase = (this.phrase + 1) % PHRASES.length;
      this.hold = 4;
    }
    return PHRASES[this.phrase].slice(0, this.length);
  }
}

function useTypedHeadline(): string {
  const [text, setText] = useState(PHRASES[0]);
  useEffect(() => {
    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let timer: number | undefined;
    const start = () => {
      window.clearInterval(timer);
      if (motion?.matches) {
        setText(PHRASES[0]);
        return;
      }
      const writer = new Typewriter();
      timer = window.setInterval(() => setText(writer.step()), Typewriter.STEP_MS);
    };
    start();
    motion?.addEventListener?.('change', start);
    return () => {
      window.clearInterval(timer);
      motion?.removeEventListener?.('change', start);
    };
  }, []);
  return text;
}

const BEAMS = [
  { top: '18%', height: 4, width: '34%', color: 'var(--eb-amber)', opacity: 0.55, duration: 7, delay: 0 },
  { top: '31%', height: 2, width: '22%', color: 'var(--eb-amber-light)', opacity: 0.35, duration: 9, delay: -3 },
  { top: '58%', height: 6, width: '40%', color: 'var(--eb-amber)', opacity: 0.25, duration: 11, delay: -6 },
  { top: '72%', height: 2, width: '18%', color: 'var(--eb-amber-light)', opacity: 0.4, duration: 6, delay: -1 },
  { top: '86%', height: 4, width: '28%', color: 'var(--eb-amber)', opacity: 0.3, duration: 8, delay: -4 },
];

/** The left panel of the sign-in page. It is always dark, in both themes. */
export function LoginShowcase() {
  const typed = useTypedHeadline();
  return (
    <section
      aria-label={t('Evenbeam')}
      className="relative hidden min-h-screen flex-[1_1_620px] flex-col justify-between overflow-hidden bg-[#0b1220] px-14 py-12 text-slate-200 lg:flex"
    >
      <div
        aria-hidden
        className="eb-motion absolute inset-0"
        style={{
          backgroundImage:
            'linear-gradient(rgba(148,163,184,.08) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,.08) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
          animation: 'eb-drift 6s linear infinite',
        }}
      />
      {BEAMS.map((beam) => (
        <div key={beam.top} aria-hidden className="absolute right-0 left-0 overflow-hidden" style={{ top: beam.top, height: beam.height }}>
          <div
            className="eb-motion h-full rounded-sm"
            style={{
              width: beam.width,
              background: beam.color,
              opacity: beam.opacity,
              animation: `eb-beam ${beam.duration}s linear ${beam.delay}s infinite`,
            }}
          />
        </div>
      ))}
      <div
        aria-hidden
        className="eb-motion absolute -bottom-40 -left-32 size-[520px] rounded-full"
        style={{ background: 'radial-gradient(circle, rgba(245,158,11,.22), transparent 70%)', animation: 'eb-float 10s ease-in-out infinite' }}
      />

      <div className="relative flex items-center gap-3">
        <BrandMark className="size-9 text-white" />
        <span className="text-[22px] font-semibold text-white">{t('Evenbeam')}</span>
      </div>

      <div className="relative flex max-w-xl flex-col gap-6">
        <span className="text-[13px] font-semibold tracking-[0.08em] text-[#fcd34d]">{t('BUILD · EVALUATE · SHIP')}</span>
        <p className="min-h-[104px] text-[44px] leading-[1.15] font-semibold text-white" aria-live="off">
          {typed}
          <span aria-hidden className="eb-motion ml-1 inline-block h-10 w-[3px] align-[-6px] bg-[#f59e0b]" style={{ animation: 'eb-blink 1s steps(1) infinite' }} />
        </p>
        <p className="text-base leading-relaxed text-slate-300">
          {t('Open-source platform to build, evaluate and safely ship LLM agents. Self-hosted: your prompts and data stay on your machine.')}
        </p>
        <div className="flex max-w-md flex-col gap-2.5 rounded-2xl border border-slate-800 bg-[#111a2e]/85 px-5 py-4">
          <div className="flex items-center gap-2 text-[13px]">
            <span className="font-mono text-slate-200">{t('refund-bot@v3 · chat@1')}</span>
            <span className="flex-1" />
            <span className="rounded-full bg-[#14532d] px-2.5 py-0.5 text-[11px] font-bold text-[#bbf7d0]">{t('PASS')}</span>
          </div>
          <div className="relative h-2.5 rounded-full bg-slate-800">
            <div className="absolute -top-1 -bottom-1 left-[70%] w-0.5 bg-[#f87171]" />
            <div className="absolute top-0.5 left-[77%] h-1.5 w-[19%] rounded-full bg-[#4ade80]" />
          </div>
          <span className="text-xs text-slate-400">{t('lower bound 0.79 ≥ threshold 0.70 · 40 items · 2 runs')}</span>
        </div>
      </div>

      <div className="relative flex flex-wrap gap-5 text-xs text-slate-400">
        <span>{t('Apache 2.0')}</span>
        <span>{t('Runs on one machine')}</span>
        <span>{t('Local models or your own providers')}</span>
      </div>
    </section>
  );
}
