import { Response } from '@/components/ai-elements/response';
import { StateIndicator, getStateColorClasses } from './common';
import type { SendMessageToAgentToolPart } from '@/lib/types';

export function SendMessageToAgentDisplay(props: SendMessageToAgentToolPart) {
  const input = props.input;
  const output = props.output;
  const state = props.state;
  const agentNames = input?.agentNames || [];
  const targetNames = agentNames.join(', ');
  const messageContent = input?.message || '';

  // Handle error state
  if (state === 'output-error') {
    return (
      <div className="bg-red-50 dark:bg-red-900/30 rounded-lg px-4 py-3">
        <div className="flex items-center gap-2 text-xs text-red-600 dark:text-red-400 font-medium mb-2">
          <StateIndicator state={state} />
          <span>Failed to send to {targetNames}</span>
        </div>
        <Response className="text-sm text-red-900 dark:text-red-100 opacity-75">
          {messageContent}
        </Response>
      </div>
    );
  }

  // Determine the state color
  const colorClasses = getStateColorClasses(state);
  const isRunning = !state || state === 'input-streaming' || state === 'input-available' || !output;

  return (
    <div className={`rounded-lg px-4 py-3 ${colorClasses}`}>
      <div className="flex items-center gap-2 text-xs font-medium mb-2">
        <StateIndicator state={state} />
        <span>
          {isRunning ? 'Sending to' : 'Sent to'} {targetNames}
        </span>
      </div>
      <Response className="text-sm opacity-90">
        {messageContent}
      </Response>
    </div>
  );
}

