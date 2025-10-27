import { CollapsibleItem } from '../collapsible-item';
import { StateIndicator } from './common';
import type { PollMessagesToolPart } from '@/lib/types';

export function PollMessagesDisplay(props: PollMessagesToolPart) {
  const input = props.input;
  const output = props.output;
  const state = props.state;
  const messageCount = output?.messageCount || 0;
  const receivedMessages = output?.messages || [];

  // Handle error state
  if (state === 'output-error') {
    return (
      <div className="flex items-center gap-2 text-xs">
        <StateIndicator state={state} />
        <span className="text-red-600 dark:text-red-400">
          Failed to poll messages
        </span>
      </div>
    );
  }

  // Handle running state (input-streaming, input-available - waiting for messages)
  if (!output || !state || state === 'input-streaming' || state === 'input-available') {
    return (
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <StateIndicator state={state} />
        <span>
          Polling for messages{input?.timeoutSeconds ? ` (timeout: ${input.timeoutSeconds}s)` : ''}...
        </span>
      </div>
    );
  }

  // Handle completed state with no messages
  if (messageCount === 0) {
    return (
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <StateIndicator state={state} />
        <span>
          No messages polled{input?.timeoutSeconds ? ` in the last ${input.timeoutSeconds} seconds` : ''}
        </span>
      </div>
    );
  }

  // Handle completed state with messages
  const senderNames = [...new Set(receivedMessages.map((m) => m.from))].join(', ');

  return (
    <CollapsibleItem
      summary={(isExpanded) =>
        <span className="text-xs flex items-center gap-1.5 font-medium text-green-700 dark:text-green-300">
          <StateIndicator state={state} />
          <span>
            Polled {messageCount} message{messageCount !== 1 ? 's' : ''}
            {!isExpanded && ` from ${senderNames}`}
          </span>
        </span>
      }
    >
      <div className="mt-2">
        <div className="space-y-3">
          {receivedMessages.map((msg, idx: number) => (
            <div
              key={idx}
              className="bg-secondary py-3 px-4 rounded-lg"
            >
              <div className="text-xs font-medium text-muted-foreground mb-1">
                {msg.from}
              </div>
              <div className="text-xs text-secondary-foreground">
                {msg.content}
              </div>
            </div>
          ))}
        </div>
      </div>
    </CollapsibleItem>
  );
}

