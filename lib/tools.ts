import { tool } from 'ai';
import { z } from 'zod';

// Tools available to all agents (client-side execution)
export const commonTools = {
  list_agents: tool({
    description: 'Get a list of all agents in the group chat with their names and system prompts',
    inputSchema: z.object({}),
  }),
  send_message_to_all_agents: tool({
    description: 'Send a message to ALL agents in the group chat (except yourself). Use this when you want to broadcast a message to everyone. This tool may fail if you have unresolved pending messages from main agents.',
    inputSchema: z.object({
      message: z.string().describe('The message content to send to all agents'),
    }),
  }),
  send_message_to_agent: tool({
    description: 'Send a message to one or more specific agents. The agents will receive the message in their message queue. This tool may fail if you have unresolved pending messages from main agents.',
    inputSchema: z.object({
      agentNames: z.array(z.string()).describe('Array of agent names to send the message to. Can contain one or multiple agent names.'),
      message: z.string().describe('The message content to send'),
    }),
  }),
  poll_messages_from_agent: tool({
    description: 'Poll for messages from other agents. This tool will wait until there are messages in your queue, then return all pending messages. The messages are cleared from the queue after being polled.',
    inputSchema: z.object({}),
  }),
};

// Tools available only to the main agent (client-side execution)
export const mainAgentTools = {
  create_sub_agent: tool({
    description: 'Create a new sub-agent with a specified name and system prompt',
    inputSchema: z.object({
      name: z.string().describe('The name for the new agent'),
      systemPrompt: z.string().describe('The system prompt that defines the agent\'s behavior and role'),
    }),
  }),
  delete_sub_agent: tool({
    description: 'Delete a sub-agent by its ID. Cannot delete the main agent.',
    inputSchema: z.object({
      agentId: z.string().describe('The ID of the agent to delete'),
    }),
  }),
  approve_message: tool({
    description: 'Approve or reject a pending message from a sub-agent. As the main agent, you control all communication between sub-agents.',
    inputSchema: z.object({
      messageId: z.string().describe('The unique ID of the pending message to approve or reject'),
      action: z.enum(['approve', 'reject']).describe('Whether to approve or reject the message'),
      reason: z.string().optional().describe('Optional reason for rejection (only used when action is "reject")'),
    }),
  }),
};

// Get tools based on whether agent is main or not
export function getToolsForAgent(isMainAgent: boolean) {
  if (isMainAgent) {
    return { ...commonTools, ...mainAgentTools };
  }
  return commonTools;
}
