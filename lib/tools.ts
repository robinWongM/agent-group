import { tool } from 'ai';
import { z } from 'zod';

// Tools available to all agents (client-side execution)
export const commonTools = {
  list_agents: tool({
    description: 'Get a list of all agents in the group chat with their IDs, names, and system prompts',
    inputSchema: z.object({}),
  }),
  send_message_to_agent: tool({
    description: 'Send a message to one or more agents. The agents will receive the message and respond automatically.',
    inputSchema: z.object({
      agentIds: z.array(z.string()).describe('Array of agent IDs to send the message to. Can contain one or multiple agent IDs.'),
      message: z.string().describe('The message content to send'),
    }),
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
};

// Get tools based on whether agent is main or not
export function getToolsForAgent(isMainAgent: boolean, currentAgentId?: string) {
  if (isMainAgent) {
    return { ...commonTools, ...mainAgentTools };
  }
  return commonTools;
}

