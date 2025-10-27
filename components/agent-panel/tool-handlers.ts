import { useAgentStore } from '@/stores/agent-store';
import { messageBus } from '@/lib/message-bus';
import type { AddToolResult } from '@/lib/types';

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
  currentAgentName: string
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

  return { successfulAgents, failedAgents };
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
  // Check if current agent has pending messages to process
  if (checkPendingMessages(currentAgentId, 'send_message_to_agent', toolCallId, addToolResult)) {
    return;
  }

  const agents = useAgentStore.getState().agents;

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
    const { successfulAgents, failedAgents } = sendMessagesToAgents(
      validTargets,
      message,
      currentAgentId,
      currentAgentName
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
  // Check if current agent has pending messages to process
  if (checkPendingMessages(currentAgentId, 'send_message_to_all_agents', toolCallId, addToolResult)) {
    return;
  }

  const agents = useAgentStore.getState().agents;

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
    const { successfulAgents, failedAgents } = sendMessagesToAgents(
      validTargets,
      message,
      currentAgentId,
      currentAgentName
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
  currentAgentId: string,
  timeoutSeconds?: number
) => {
  try {
    // Default timeout is 30 seconds
    const timeout = timeoutSeconds !== undefined ? timeoutSeconds : 30;
    const timeoutMs = timeout > 0 ? timeout * 1000 : undefined;
    
    // Wait for messages - this will block until messages arrive or timeout
    const messages = await messageBus.waitForMessages(currentAgentId, timeoutMs);

    if (messages.length === 0) {
      // Timeout occurred, no messages received
      addToolResult({
        tool: 'poll_messages_from_agent',
        toolCallId,
        output: {
          success: true,
          messageCount: 0,
          messages: [],
          timedOut: true,
          message: `No messages polled within ${timeout} second(s).`,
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
          timedOut: false,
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
