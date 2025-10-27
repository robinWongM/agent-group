import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import { streamText, convertToModelMessages, type UIMessage, stepCountIs } from 'ai';
import { getModelConfig } from '@/lib/model-config';
import { getToolsForAgent } from '@/lib/tools';

export const runtime = 'edge';
export const maxDuration = 30;

export async function POST(req: Request) {
  try {
    const { messages, config }: { messages: UIMessage[]; config?: any } = await req.json();

    const {
      systemPrompt = 'You are a helpful assistant.',
      isMainAgent = false,
      agentId = '',
      agentName = 'Agent',
    } = config || {};

    // Inject agent identity and inter-agent communication instructions into system prompt
    const enhancedSystemPrompt = `${systemPrompt}

[Your Identity]
Your Name: ${agentName}

[Inter-Agent Communication Guidelines]
To poll for messages from other agents, you must explicitly call the "poll_messages_from_agent" tool. This tool will wait for incoming messages and return them when available. After polling and receiving messages, you can process them and optionally respond using "send_message_to_agent".

Important: You should periodically poll for messages using "poll_messages_from_agent" to stay responsive to other agents.

CRITICAL: To communicate with other agents, you MUST use the "send_message_to_agent" tool. Regular text responses are NOT visible to other agents. Only messages sent via "send_message_to_agent" will be delivered to other agents' message queues.`;

    // Get model from environment variable
    const model = process.env.MODEL || 'gpt-3.5-turbo';
    
    // Get model configuration from backend
    const modelConfig = getModelConfig(model);

    if (!modelConfig.apiKey) {
      return new Response(
        JSON.stringify({ error: 'API key not configured for this model' }),
        {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }

    // Create provider with backend config
    const provider = createOpenAICompatible({
      name: 'custom',
      apiKey: modelConfig.apiKey,
      baseURL: modelConfig.baseURL,
    });

    // Get tools based on agent type (client-side execution only)
    const tools = getToolsForAgent(isMainAgent, agentId);

    const result = streamText({
      model: provider(model),
      system: enhancedSystemPrompt,
      messages: convertToModelMessages(messages),
      tools,
      stopWhen: stepCountIs(1000),
      temperature: 0.9,
    });

    return result.toUIMessageStreamResponse();
  } catch (error) {
    console.error('Chat API error:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to process chat request' }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}
