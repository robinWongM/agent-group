import { useAgentStore } from '@/stores/agent-store';
import { messageBus } from '@/lib/message-bus';
import { agentActivityTracker } from '@/lib/agent-activity-tracker';
import type { AddToolResult, AgentCommunication, PendingCommunicationMessage } from '@/lib/types';

// Helper function to check if agent has pending messages from main agent
const checkPendingMessages = (
  agentId: string,
  toolName: string,
  toolCallId: string,
  addToolResult: AddToolResult
): boolean => {
  // Get main agent ID
  const agents = useAgentStore.getState().agents;
  const mainAgent = agents.find(a => a.isMainAgent);
  
  if (!mainAgent) {
    return false; // No main agent found, skip check
  }

  // Only check messages from main agent
  const pendingMessageCount = messageBus.getQueueLengthFromSender(agentId, mainAgent.id);
  if (pendingMessageCount > 0) {
    addToolResult({
      tool: toolName,
      toolCallId,
      state: 'output-error',
      errorText: `You have ${pendingMessageCount} unread message${pendingMessageCount > 1 ? 's' : ''} from the Main Agent in your queue. You MUST process all pending messages using poll_messages_from_agent before sending new messages. Your message has NOT been sent.`,
    });
    return true;
  }
  return false;
};

// Helper function to send messages to multiple agents
const sendMessagesToAgents = (
  targetAgents: Array<{ id: string; name: string }>,
  message: string,
  currentAgentId: string,
  currentAgentName: string,
  toolType: 'send_message_to_agent' | 'send_message_to_all_agents'
) => {
  const successfulAgents = [];
  const failedAgents = [];
  
  // Collect all recipient names
  const recipientNames = targetAgents.map(a => a.name);

  // Send message to each valid agent via message bus
  for (const targetAgent of targetAgents) {
    try {
      messageBus.sendMessage(targetAgent.id, currentAgentId, currentAgentName, message, recipientNames);
      successfulAgents.push({ name: targetAgent.name });
    } catch (error) {
      failedAgents.push({
        name: targetAgent.name,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  // Track the communication if at least one message was sent successfully
  if (successfulAgents.length > 0) {
    const agents = useAgentStore.getState().agents;
    const currentAgent = agents.find(a => a.id === currentAgentId);
    const mainAgent = agents.find(a => a.isMainAgent);
    const isMainAgentInvolved = currentAgent?.isMainAgent || 
      successfulAgents.some(agent => {
        const targetAgent = agents.find(a => a.name === agent.name);
        return targetAgent?.id === mainAgent?.id;
      });

    trackCommunication(
      currentAgentId,
      currentAgentName,
      successfulAgents.map(agent => {
        const targetAgent = agents.find(a => a.name === agent.name);
        return targetAgent?.id || '';
      }).filter(id => id !== ''),
      successfulAgents.map(agent => agent.name),
      message,
      toolType,
      'sent',
      isMainAgentInvolved
    );
  }

  return { successfulAgents, failedAgents };
};

// Helper function to track communications in the store
const trackCommunication = (
  senderId: string,
  senderName: string,
  recipientIds: string[],
  recipientNames: string[],
  message: string,
  toolType: 'send_message_to_agent' | 'send_message_to_all_agents',
  status: AgentCommunication['status'] = 'sent',
  isMainAgentInvolved: boolean = false,
  pendingMessages?: PendingCommunicationMessage[]
) => {
  const store = useAgentStore.getState();
  const communication: AgentCommunication = {
    id: `comm-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
    senderId,
    senderName,
    recipientIds,
    recipientNames,
    message,
    timestamp: Date.now(),
    toolType,
    status,
    isMainAgentInvolved,
    pendingMessages,
  };
  store.addCommunication(communication);
};

const restorePendingMessageFromStore = (messageId: string): boolean => {
  const store = useAgentStore.getState();
  const pendingCommunication = store.communications.find(comm =>
    comm.status === 'pending_approval' &&
    comm.pendingMessages?.some(pm => pm.id === messageId)
  );

  if (!pendingCommunication) {
    return false;
  }

  const pendingMessage = pendingCommunication.pendingMessages?.find(pm => pm.id === messageId);
  if (!pendingMessage) {
    return false;
  }

  messageBus.restorePendingMessage({
    id: pendingMessage.id,
    senderId: pendingCommunication.senderId,
    senderName: pendingCommunication.senderName,
    targetAgentId: pendingMessage.targetAgentId,
    targetAgentName: pendingMessage.targetAgentName,
    message: pendingCommunication.message,
    timestamp: pendingMessage.timestamp ?? pendingCommunication.timestamp,
    status: 'pending',
  });

  return true;
};

// Helper function to build result message
const buildResultMessage = (
  successCount: number,
  failedCount: number,
  successfulAgents: Array<{ name: string }>,
  messageType: 'message' | 'broadcast'
) => {
  let resultMessage = '';
  if (successCount > 0) {
    const names = successfulAgents.map(a => `"${a.name}"`).join(', ');
    const prefix = messageType === 'broadcast' ? 'Broadcast' : 'Message';
    resultMessage = `${prefix} sent to ${successCount} agent${successCount > 1 ? 's' : ''}: ${names}. Use poll_messages_from_agent to check for replies.`;
  }
  if (failedCount > 0) {
    resultMessage += `\n${failedCount} agent${failedCount > 1 ? 's' : ''} failed to receive the message.`;
  }
  return resultMessage;
};

// Tool call handlers
export const handleListAgents = (toolCallId: string, addToolResult: AddToolResult, currentAgentName: string) => {
  const agents = useAgentStore.getState().agents;
  const agentList = agents.map(a => ({
    name: a.name,
    systemPrompt: a.systemPrompt,
    isMainAgent: a.isMainAgent,
    isYou: a.name === currentAgentName, // Mark which agent is "you"
  }));
  
  addToolResult({
    tool: 'list_agents',
    toolCallId,
    output: { agents: agentList },
  });
};

export const handleSendMessageToAgent = (
  toolCallId: string,
  agentNames: string[],
  message: string,
  addToolResult: AddToolResult,
  currentAgentId: string,
  currentAgentName: string
) => {
  const agents = useAgentStore.getState().agents;
  const currentAgent = agents.find(a => a.id === currentAgentId);
  const mainAgent = agents.find(a => a.isMainAgent);

  // Filter out self from the list and find agents by name
  const validTargets = agentNames
    .filter(name => name !== currentAgentName)
    .map(name => agents.find(a => a.name === name))
    .filter(agent => agent !== undefined);

  if (validTargets.length === 0) {
    addToolResult({
      tool: 'send_message_to_agent',
      toolCallId,
      state: 'output-error',
      errorText: agentNames.length > 0
        ? 'You cannot send a message to yourself, or the specified agent(s) do not exist. Please select different agent(s).'
        : 'No valid agent names provided.',
    });
    return;
  }

  try {
    // Check if this is a direct message (involving main agent)
    const isDirectMessage = currentAgent?.isMainAgent || 
      validTargets.some(target => target.id === mainAgent?.id);
    
    if (isDirectMessage) {
      // Direct communication with main agent or from main agent - no approval needed
      const { successfulAgents, failedAgents } = sendMessagesToAgents(
        validTargets,
        message,
        currentAgentId,
        currentAgentName,
        'send_message_to_agent'
      );

      const successCount = successfulAgents.length;
      const failedCount = failedAgents.length;
      const resultMessage = buildResultMessage(successCount, failedCount, successfulAgents, 'message');

      addToolResult({
        tool: 'send_message_to_agent',
        toolCallId,
        output: {
          success: successCount > 0,
          message: resultMessage,
          timestamp: Date.now(),
          targetAgents: successfulAgents,
          failedAgents: failedCount > 0 ? failedAgents : undefined,
        },
      });
    } else {
      // Sub-agent to sub-agent communication - requires approval
      const messageIds: string[] = [];
      const pendingDetails: PendingCommunicationMessage[] = [];
      
      for (const targetAgent of validTargets) {
        const messageId = messageBus.submitMessageForApproval(
          currentAgentId,
          currentAgentName,
          targetAgent.id,
          targetAgent.name,
          message
        );
        messageIds.push(messageId);

        const pendingMessage = messageBus.getPendingMessage(messageId);
        if (pendingMessage) {
          pendingDetails.push({
            id: pendingMessage.id,
            targetAgentId: pendingMessage.targetAgentId,
            targetAgentName: pendingMessage.targetAgentName,
            timestamp: pendingMessage.timestamp,
          });
        }
      }

      // Track the communication as pending approval
      trackCommunication(
        currentAgentId,
        currentAgentName,
        validTargets.map(agent => agent.id),
        validTargets.map(agent => agent.name),
        message,
        'send_message_to_agent',
        'pending_approval',
        false,
        pendingDetails.length > 0 ? pendingDetails : undefined
      );

      addToolResult({
        tool: 'send_message_to_agent',
        toolCallId,
        output: {
          success: true,
          message: `Your message has been submitted to the Main Agent for approval. Message IDs: ${messageIds.join(', ')}. The Main Agent will review and either approve or reject your message.`,
          timestamp: Date.now(),
          pendingMessageIds: messageIds,
        },
      });
    }
  } catch (error) {
    addToolResult({
      tool: 'send_message_to_agent',
      toolCallId,
      state: 'output-error',
      errorText: error instanceof Error ? error.message : 'Failed to send message',
    });
  }
};

export const handleSendMessageToAllAgents = (
  toolCallId: string,
  message: string,
  addToolResult: AddToolResult,
  currentAgentId: string,
  currentAgentName: string
) => {
  const agents = useAgentStore.getState().agents;
  const currentAgent = agents.find(a => a.id === currentAgentId);
  const mainAgent = agents.find(a => a.isMainAgent);

  // Get all agents except self
  const validTargets = agents.filter(a => a.id !== currentAgentId);

  if (validTargets.length === 0) {
    addToolResult({
      tool: 'send_message_to_all_agents',
      toolCallId,
      state: 'output-error',
      errorText: 'No other agents available. You are the only agent in the group.',
    });
    return;
  }

  try {
    if (currentAgent?.isMainAgent) {
      const { successfulAgents, failedAgents } = sendMessagesToAgents(
        validTargets,
        message,
        currentAgentId,
        currentAgentName,
        'send_message_to_all_agents'
      );

      const successCount = successfulAgents.length;
      const failedCount = failedAgents.length;
      const resultMessage = buildResultMessage(successCount, failedCount, successfulAgents, 'broadcast');

      addToolResult({
        tool: 'send_message_to_all_agents',
        toolCallId,
        output: {
          success: successCount > 0,
          message: resultMessage,
          targetAgents: successfulAgents,
          timestamp: Date.now(),
          failedAgents: failedCount > 0 ? failedAgents : undefined,
        },
      });
      return;
    }

    const pendingMessageIds: string[] = [];
    const pendingDetails: PendingCommunicationMessage[] = [];

    for (const targetAgent of validTargets) {
      const messageId = messageBus.submitMessageForApproval(
        currentAgentId,
        currentAgentName,
        targetAgent.id,
        targetAgent.name,
        message
      );
      pendingMessageIds.push(messageId);

      const pendingMessage = messageBus.getPendingMessage(messageId);
      if (pendingMessage) {
        pendingDetails.push({
          id: pendingMessage.id,
          targetAgentId: pendingMessage.targetAgentId,
          targetAgentName: pendingMessage.targetAgentName,
          timestamp: pendingMessage.timestamp,
        });
      }
    }

    trackCommunication(
      currentAgentId,
      currentAgentName,
      validTargets.map(agent => agent.id),
      validTargets.map(agent => agent.name),
      message,
      'send_message_to_all_agents',
      'pending_approval',
      Boolean(mainAgent && validTargets.some(agent => agent.id === mainAgent.id)),
      pendingDetails.length > 0 ? pendingDetails : undefined
    );

    addToolResult({
      tool: 'send_message_to_all_agents',
      toolCallId,
      output: {
        success: true,
        message: `Broadcast submitted to the Main Agent for approval. Message IDs: ${pendingMessageIds.join(', ')}.`,
        timestamp: Date.now(),
        pendingMessageIds,
      },
    });
  } catch (error) {
    addToolResult({
      tool: 'send_message_to_all_agents',
      toolCallId,
      state: 'output-error',
      errorText: error instanceof Error ? error.message : 'Failed to send message',
    });
  }
};

export const handlePollMessages = async (
  toolCallId: string,
  addToolResult: AddToolResult,
  currentAgentId: string
) => {
  agentActivityTracker.setPolling(currentAgentId, true);

  try {
    // Wait for messages - this will block indefinitely until messages arrive
    const messages = await messageBus.waitForMessages(currentAgentId, undefined);

    if (messages.length === 0) {
      // No messages received (shouldn't happen often since we wait indefinitely)
      addToolResult({
        tool: 'poll_messages_from_agent',
        toolCallId,
        output: {
          success: true,
          messageCount: 0,
          messages: [],
          message: 'No messages in queue.',
        },
      });
    } else {
      addToolResult({
        tool: 'poll_messages_from_agent',
        toolCallId,
        output: {
          success: true,
          messageCount: messages.length,
          messages: messages.map(msg => ({
            from: msg.senderName,
            to: msg.recipientNames,
            content: msg.message,
            timestamp: msg.timestamp,
          })),
        },
      });
    }
  } catch (error) {
    addToolResult({
      tool: 'poll_messages_from_agent',
      toolCallId,
      state: 'output-error',
      errorText: error instanceof Error ? error.message : 'Failed to poll messages',
    });
  }
  finally {
    agentActivityTracker.setPolling(currentAgentId, false);
  }
};

const resolveSubAgentModelSelection = (creatingAgentId: string) => {
  const store = useAgentStore.getState();
  const creatingAgent = store.getAgentById(creatingAgentId);

  if (!creatingAgent) {
    return null;
  }

  const strategy = creatingAgent.subAgentModelStrategy || 'inherit';

  // Handle 'custom' strategy (can have 1 or more models in the pool)
  // Also handle legacy 'fixed' and 'random' strategies (stored as string in DB)
  if (strategy === 'custom' || creatingAgent.subAgentModelPool?.length) {
    const pool = creatingAgent.subAgentModelPool?.filter(
      (item): item is NonNullable<typeof item> =>
        Boolean(item?.providerId && item?.modelId)
    ) || [];
    
    if (pool.length > 0) {
      // If pool has 1 item, always use it (fixed behavior)
      // If pool has multiple items, pick randomly
      const index = pool.length === 1 ? 0 : Math.floor(Math.random() * pool.length);
      return pool[index];
    }
  }

  // Legacy support: handle old 'fixed' strategy with subAgentModelPreference
  if (creatingAgent.subAgentModelPreference) {
    return creatingAgent.subAgentModelPreference;
  }

  // Default to 'inherit' - use the creating agent's model
  if (creatingAgent.providerId && creatingAgent.modelId) {
    return {
      providerId: creatingAgent.providerId,
      modelId: creatingAgent.modelId,
    };
  }

  return null;
};

export const handleCreateSubAgent = (
  toolCallId: string,
  name: string,
  systemPrompt: string,
  addToolResult: AddToolResult,
  creatingAgentId: string
) => {
  const store = useAgentStore.getState();
  const selection = resolveSubAgentModelSelection(creatingAgentId);
  const newAgent = store.createSubAgent(name, systemPrompt, selection);

  addToolResult({
    tool: 'create_sub_agent',
    toolCallId,
    output: {
      success: true,
      message: `Created new sub-agent "${name}"`,
      agent: {
        id: newAgent.id,
        name: newAgent.name,
        systemPrompt: newAgent.systemPrompt,
      },
    },
  });
};

export const handleDeleteSubAgent = (
  toolCallId: string,
  agentId: string,
  addToolResult: AddToolResult
) => {
  const agents = useAgentStore.getState().agents;
  const deleteSubAgent = useAgentStore.getState().deleteSubAgent;
  const agentToDelete = agents.find(a => a.id === agentId);

  deleteSubAgent(agentId);

  addToolResult({
    tool: 'delete_sub_agent',
    toolCallId,
    output: {
      success: true,
      message: `Deleted sub-agent "${agentToDelete?.name || agentId}"`,
    },
  });
};

export const handleApproveMessage = (
  toolCallId: string,
  messageId: string,
  action: 'approve' | 'reject',
  reason: string | undefined,
  addToolResult: AddToolResult
) => {
  try {
    let success = false;
    let message = '';

    const attemptAction = () => {
      if (action === 'approve') {
        return messageBus.approveMessage(messageId);
      }
      return messageBus.rejectMessage(messageId, reason);
    };

    success = attemptAction();

    if (!success) {
      const restored = restorePendingMessageFromStore(messageId);
      if (restored) {
        success = attemptAction();
      }
    }

    if (action === 'approve') {
      message = success 
        ? `Message ${messageId} has been approved and sent to the target agent.`
        : `Failed to approve message ${messageId}. The message may not exist, may have already been processed, or the pending approval was cleared.`;
    } else {
      message = success 
        ? `Message ${messageId} has been rejected${reason ? ` with reason: ${reason}` : ''}. The sender will be notified.`
        : `Failed to reject message ${messageId}. The message may not exist, may have already been processed, or the pending approval was cleared.`;
    }

    addToolResult({
      tool: 'approve_message',
      toolCallId,
      output: {
        success,
        message,
        messageId,
      },
    });
  } catch (error) {
    addToolResult({
      tool: 'approve_message',
      toolCallId,
      state: 'output-error',
      errorText: error instanceof Error ? error.message : 'Failed to process message approval',
    });
  }
};
