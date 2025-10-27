import { StateIndicator } from './common';
import type { ListAgentsToolPart } from '@/lib/types';

export function ListAgentsDisplay(props: ListAgentsToolPart) {
  const output = props.output;
  const state = props.state;

  // Handle error state
  if (state === 'output-error') {
    return (
      <div className="flex items-center gap-2 text-xs">
        <StateIndicator state={state} />
        <span className="text-red-600 dark:text-red-400">
          Failed to list agents
        </span>
      </div>
    );
  }

  // Handle running state (input-streaming, input-available)
  if (!output || !state || state === 'input-streaming' || state === 'input-available') {
    return (
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <StateIndicator state={state} />
        <span>Listing agents...</span>
      </div>
    );
  }

  // Handle completed state
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground italic">
      <StateIndicator state={state} />
      <span>Listed {output?.agents?.length || 0} agent(s)</span>
    </div>
  );
}

