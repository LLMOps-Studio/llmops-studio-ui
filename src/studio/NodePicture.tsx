import { cn } from '../lib/utils';
import { nodeArt } from './nodeArt';

/** The picture of a node type. It moves when the node is in use or under the pointer. */
export function NodePicture({ type, className }: { type: string; className?: string }) {
  return (
    <span aria-hidden className={cn('relative block h-[34px] w-[148px]', className)}>
      {nodeArt(type).map((piece, index) => (
        <span
          key={index}
          className={`eb-art-${piece.motion} absolute grid place-items-center rounded font-mono text-[11px] leading-none font-semibold whitespace-nowrap`}
          style={{ left: piece.x, top: piece.y, width: piece.w, height: piece.h, background: piece.fill, color: piece.ink, animationDelay: `${piece.delay}s` }}
        >
          {piece.text}
        </span>
      ))}
    </span>
  );
}
