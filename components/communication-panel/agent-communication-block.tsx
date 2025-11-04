'use client';

import { Response } from '@/components/ai-elements/response';
import type { AgentCommunication } from '@/lib/types';

interface AgentCommunicationBlockProps {
  communication: AgentCommunication;
  senderName: string;
}

export function AgentCommunicationBlock({ communication }: AgentCommunicationBlockProps) {
  const { recipientNames, message, toolType } = communication;
  
  const getRecipientText = () => {
    if (toolType === 'send_message_to_all_agents') {
      return 'all agents';
    }
    return recipientNames.join(', ');
  };

  // Use the same styling as the original "Sent to xxx" blocks in agent messages
  return (
    <div className="rounded-lg px-4 py-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800">
      <div className="flex items-center gap-2 text-xs font-medium mb-2">
        <span>Sent to {getRecipientText()}</span>
      </div>
      <Response className="text-sm opacity-90">
        {message}
      </Response>
    </div>
  );
}
