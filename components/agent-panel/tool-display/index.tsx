'use client';

import type { ToolMessagePart } from '@/lib/types';
import { CreateSubAgentDisplay } from './create-sub-agent';
import { DeleteSubAgentDisplay } from './delete-sub-agent';
import { ListAgentsDisplay } from './list-agents';
import { SendMessageToAgentDisplay } from './send-message-to-agent';
import { SendMessageToAllAgentsDisplay } from './send-message-to-all-agents';
import { PollMessagesDisplay } from './poll-messages';
import { ApproveMessageDisplay } from './approve-message';

export function ToolDisplay(props: ToolMessagePart) {
  switch (props.type) {
    case 'tool-create_sub_agent':
      return <CreateSubAgentDisplay {...props} />;
    
    case 'tool-delete_sub_agent':
      return <DeleteSubAgentDisplay {...props} />;
    
    case 'tool-list_agents':
      return <ListAgentsDisplay {...props} />;
    
    case 'tool-send_message_to_agent':
      return <SendMessageToAgentDisplay {...props} />;
    
    case 'tool-send_message_to_all_agents':
      return <SendMessageToAllAgentsDisplay {...props} />;
    
    case 'tool-poll_messages_from_agent':
      return <PollMessagesDisplay {...props} />;
    
    case 'tool-approve_message':
      return <ApproveMessageDisplay {...props} />;
  }
}

