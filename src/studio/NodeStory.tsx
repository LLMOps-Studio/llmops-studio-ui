import { cn } from '../lib/utils';
import { nodeStory } from './nodeStory';

/** "rows → answers" of a node; a dot moves along it under the pointer. */
export function NodeStory({ type, colour, className }: { type: string; colour: string; className?: string }) {
  const story = nodeStory(type);
  if (!story) return null;
  return (
    <span className={cn('group/story flex items-center gap-1.5 text-[10px] leading-tight text-ink-muted', className)}>
      <span className="max-w-[45%]">{story[0]}</span>
      <span aria-hidden className="relative h-px min-w-5 flex-1 bg-line-strong">
        <span className="eb-story-dot absolute -top-[2.5px] left-0 size-1.5 rounded-full" style={{ background: colour }} />
      </span>
      <span className="sr-only">→</span>
      <span className="max-w-[45%] text-right text-ink">{story[1]}</span>
    </span>
  );
}
