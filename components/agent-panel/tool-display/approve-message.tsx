import { Response } from '@/components/ai-elements/response';
import { StateIndicator, getStateColorClasses } from './common';
import type { ApproveMessageToolPart } from '@/lib/types';
import { CheckCircle, XCircle } from 'lucide-react';

export function ApproveMessageDisplay(props: ApproveMessageToolPart) {
  const input = props.input;
  const output = props.output;
  const state = props.state;
  const messageId = input?.messageId || '';
  const action = input?.action || 'approve';
  const reason = input?.reason || '';

  // Handle error state
  if (state === 'output-error') {
    return (
      <div className="bg-red-50 dark:bg-red-900/30 rounded-lg px-4 py-3">
        <div className="flex items-center gap-2 text-xs text-red-600 dark:text-red-400 font-medium mb-2">
          <StateIndicator state={state} />
          <span>Failed to process message {messageId}</span>
        </div>
        {reason && (
          <div className="text-sm text-red-900 dark:text-red-100 opacity-75">
            Reason: {reason}
          </div>
        )}
      </div>
    );
  }

  // Determine state color
  const colorClasses = getStateColorClasses(state);
  const isRunning = !state || state === 'input-streaming' || state === 'input-available' || !output;

  // Determine action icon and text
  const actionIcon = action === 'approve' 
    ? <CheckCircle className="w-4 h-4 text-green-500" />
    : <XCircle className="w-4 h-4 text-red-500" />;
  
  const actionText = action === 'approve' ? 'Approving' : 'Rejecting';
  const actionTextPast = action === 'approve' ? 'Approved' : 'Rejected';

  return (
    <div className={`rounded-lg px-4 py-3 ${colorClasses}`}>
      <div className="flex items-center gap-2 text-xs font-medium mb-2">
        <StateIndicator state={state} />
        <span>
          {isRunning ? (
            <div className="flex items-center gap-1">
              {actionIcon}
              <span>{actionText} message {messageId}</span>
            </div>
          ) : (
            <div className="flex items-center gap-1">
              {output?.success ? actionIcon : <XCircle className="w-4 h-4 text-red-500" />}
              <span>
                {JSON.stringify(input)}
              </span>
            </div>
          )}
        </span>
      </div>
      
      {reason && (
        <div className="text-sm opacity-90 mb-2">
          <span className="font-medium">Reason: </span>
          <span>{reason}</span>
        </div>
      )}
      
      {output && output.message && (
        <Response className="text-sm opacity-90">
          {output.message}
        </Response>
      )}
    </div>
  );
}
