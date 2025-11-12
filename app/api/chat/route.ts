import { createOpenAI } from '@ai-sdk/openai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import { streamText, convertToModelMessages, type UIMessage, stepCountIs } from 'ai';
import { getModelConfig } from '@/lib/model-config';
import { getToolsForAgent } from '@/lib/tools';
import type { SdkPackage } from '@/lib/types';

export const runtime = 'edge';
export const maxDuration = 30;

interface ProviderOverridePayload {
  providerId?: string;
  providerName?: string;
  baseUrl?: string;
  apiKey?: string;
  modelId?: string;
  sdkPackage?: SdkPackage;
}

interface ChatRequestConfig {
  systemPrompt?: string;
  isMainAgent?: boolean;
  agentId?: string;
  agentName?: string;
  provider?: ProviderOverridePayload | null;
}

export async function POST(req: Request) {
  try {
    const {
      messages,
      config,
    }: { messages: UIMessage[]; config?: ChatRequestConfig } = await req.json();

    const {
      systemPrompt = 'You are a helpful assistant.',
      isMainAgent = false,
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

    const providerOverride = config?.provider;
    let targetModel: string | null = null;
    let apiKey: string | null = null;
    let baseURL: string | null = null;
    let sdkPackage: SdkPackage = 'openai-compatible';
    let providerLabel = 'custom-client-provider';

    if (providerOverride && typeof providerOverride === 'object') {
      const {
        modelId,
        apiKey: overrideKey,
        baseUrl: overrideBaseUrl,
        providerId,
        providerName,
        sdkPackage: overrideSdkPackage,
      } = providerOverride;

      if (typeof modelId === 'string' && modelId.trim().length > 0) {
        targetModel = modelId.trim();
      }
      if (typeof overrideKey === 'string' && overrideKey.trim().length > 0) {
        apiKey = overrideKey.trim();
      }
      if (typeof overrideBaseUrl === 'string' && overrideBaseUrl.trim().length > 0) {
        baseURL = overrideBaseUrl.trim();
      }
      if (overrideSdkPackage) {
        sdkPackage = overrideSdkPackage;
      }
      if (providerId || providerName) {
        providerLabel = (providerId || providerName) as string;
      }
    }

    if (!apiKey || !baseURL || !targetModel) {
      const fallbackModel = process.env.MODEL || 'gpt-3.5-turbo';
      const modelConfig = getModelConfig(fallbackModel);

      if (!modelConfig.apiKey) {
        return new Response(
          JSON.stringify({ error: 'API key not configured for this model' }),
          {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      }

      apiKey = modelConfig.apiKey;
      baseURL = modelConfig.baseURL;
      targetModel = modelConfig.name;
      providerLabel = 'server-configured-provider';
    }

    // Create the appropriate provider based on SDK package
    let model;
    switch (sdkPackage) {
      case 'openai': {
        const openaiProvider = createOpenAI({
          apiKey,
          baseURL,
        });
        model = openaiProvider(targetModel);
        break;
      }
      case 'anthropic': {
        const anthropicProvider = createAnthropic({
          apiKey,
          baseURL,
        });
        model = anthropicProvider(targetModel);
        break;
      }
      case 'google-generative-ai': {
        const googleProvider = createGoogleGenerativeAI({
          apiKey,
          baseURL,
        });
        model = googleProvider(targetModel);
        break;
      }
      case 'openai-compatible':
      default: {
        const compatibleProvider = createOpenAICompatible({
          name: providerLabel,
          apiKey,
          baseURL,
        });
        model = compatibleProvider(targetModel);
        break;
      }
    }

    // Get tools based on agent type (client-side execution only)
    const tools = getToolsForAgent(isMainAgent);

    const result = streamText({
      model,
      system: enhancedSystemPrompt,
      temperature: 1,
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
