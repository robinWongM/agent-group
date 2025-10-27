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
      agents = [],
      agentId = '',
      agentName = 'Agent',
    } = config || {};

    // Inject agent identity into system prompt
    const enhancedSystemPrompt = `${systemPrompt}\n\n[Your Identity]\nYour Agent ID: ${agentId}\nYour Name: ${agentName}`;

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
