import type { LlmProviderConfig, ProviderModelOption, SdkPackage } from './types';
import { generateShortId } from './utils';

export interface ProviderTemplate {
  name: string;
  baseUrl: string;
  sdkPackage: SdkPackage;
  description: string;
  icon?: string;
  models: Array<{
    label: string;
    modelId: string;
    contextWindow?: string;
  }>;
}

export const PROVIDER_TEMPLATES: ProviderTemplate[] = [
  {
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    sdkPackage: 'openai',
    description: 'GPT-4, GPT-5, and other OpenAI models',
    models: [
      { label: 'GPT-5', modelId: 'gpt-5', contextWindow: '400K' },
      { label: 'GPT-5 Mini', modelId: 'gpt-5-mini', contextWindow: '400K' },
      { label: 'GPT-5 Nano', modelId: 'gpt-5-nano', contextWindow: '400K' },
      { label: 'GPT-5 Codex', modelId: 'gpt-5-codex', contextWindow: '400K' },
      { label: 'GPT-4.1', modelId: 'gpt-4.1', contextWindow: '1M' },
      { label: 'GPT-4.1 Mini', modelId: 'gpt-4.1-mini', contextWindow: '1M' },
      { label: 'GPT-4.1 Nano', modelId: 'gpt-4.1-nano', contextWindow: '1M' },
      { label: 'GPT-4o', modelId: 'gpt-4o', contextWindow: '128K' },
      { label: 'GPT-4o Mini', modelId: 'gpt-4o-mini', contextWindow: '128K' },
      { label: 'o3', modelId: 'o3', contextWindow: '200K' },
      { label: 'o4 Mini', modelId: 'o4-mini', contextWindow: '200K' },
    ],
  },
  {
    name: 'Anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    sdkPackage: 'anthropic',
    description: 'Claude 4.5, Claude 3.5, and other Anthropic models',
    models: [
      { label: 'Claude Sonnet 4.5', modelId: 'claude-sonnet-4.5', contextWindow: '200K' },
      { label: 'Claude Sonnet 4', modelId: 'claude-sonnet-4', contextWindow: '200K' },
      { label: 'Claude Haiku 4.5', modelId: 'claude-haiku-4.5', contextWindow: '200K' },
      { label: 'Claude Opus 4.1', modelId: 'claude-opus-4.1', contextWindow: '200K' },
      { label: 'Claude 3.7 Sonnet', modelId: 'claude-3.7-sonnet', contextWindow: '200K' },
      { label: 'Claude 3.5 Sonnet', modelId: 'claude-3.5-sonnet', contextWindow: '200K' },
      { label: 'Claude 3.5 Haiku', modelId: 'claude-3.5-haiku', contextWindow: '200K' },
      { label: 'Claude 3 Haiku', modelId: 'claude-3-haiku', contextWindow: '200K' },
    ],
  },
  {
    name: 'Google AI',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    sdkPackage: 'google-generative-ai',
    description: 'Gemini 2.5, Gemini 2.0, and other Google models',
    models: [
      { label: 'Gemini 2.5 Pro', modelId: 'gemini-2.5-pro', contextWindow: '1M' },
      { label: 'Gemini 2.5 Flash', modelId: 'gemini-2.5-flash', contextWindow: '1M' },
      { label: 'Gemini 2.5 Flash Lite', modelId: 'gemini-2.5-flash-lite', contextWindow: '1M' },
      { label: 'Gemini 2.0 Flash', modelId: 'gemini-2.0-flash', contextWindow: '1M' },
      { label: 'Gemini 2.0 Flash Lite', modelId: 'gemini-2.0-flash-lite', contextWindow: '1M' },
    ],
  },
  {
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    sdkPackage: 'openai-compatible',
    description: 'DeepSeek V3 and reasoning models',
    models: [
      { label: 'DeepSeek V3.2 Exp', modelId: 'deepseek-v3.2-exp', contextWindow: '164K' },
      { label: 'DeepSeek V3.2 Exp Thinking', modelId: 'deepseek-v3.2-exp-thinking', contextWindow: '164K' },
      { label: 'DeepSeek V3.1', modelId: 'deepseek-v3.1', contextWindow: '164K' },
      { label: 'DeepSeek V3', modelId: 'deepseek-v3', contextWindow: '164K' },
      { label: 'DeepSeek R1', modelId: 'deepseek-r1', contextWindow: '160K' },
      { label: 'DeepSeek Chat', modelId: 'deepseek-chat', contextWindow: '128K' },
    ],
  },
  {
    name: 'xAI',
    baseUrl: 'https://api.x.ai/v1',
    sdkPackage: 'openai-compatible',
    description: 'Grok 4, Grok 3, and other xAI models',
    models: [
      { label: 'Grok 4', modelId: 'grok-4', contextWindow: '256K' },
      { label: 'Grok 4 Fast Reasoning', modelId: 'grok-4-fast-reasoning', contextWindow: '2M' },
      { label: 'Grok 4 Fast Non-Reasoning', modelId: 'grok-4-fast-non-reasoning', contextWindow: '2M' },
      { label: 'Grok 3 Fast', modelId: 'grok-3-fast', contextWindow: '131K' },
      { label: 'Grok 3 Mini', modelId: 'grok-3-mini', contextWindow: '131K' },
      { label: 'Grok 2 Vision', modelId: 'grok-2-vision', contextWindow: '33K' },
      { label: 'Grok Code Fast 1', modelId: 'grok-code-fast-1', contextWindow: '256K' },
    ],
  },
  {
    name: 'Meta (via Provider)',
    baseUrl: '',
    sdkPackage: 'openai-compatible',
    description: 'Llama models (requires provider like Together AI, Groq, etc.)',
    models: [
      { label: 'Llama 4 Maverick', modelId: 'meta-llama/llama-4-maverick', contextWindow: '1.3M' },
      { label: 'Llama 4 Scout', modelId: 'meta-llama/llama-4-scout', contextWindow: '128K' },
      { label: 'Llama 3.1 8B', modelId: 'meta-llama/llama-3.1-8b', contextWindow: '128K' },
    ],
  },
  {
    name: 'Alibaba Cloud',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    sdkPackage: 'openai-compatible',
    description: 'Qwen models',
    models: [
      { label: 'Qwen 3 Max', modelId: 'qwen3-max', contextWindow: '262K' },
      { label: 'Qwen 3 235B', modelId: 'qwen-3-235b', contextWindow: '262K' },
      { label: 'Qwen 3 Coder', modelId: 'qwen3-coder', contextWindow: '131K' },
      { label: 'Qwen 3 Next 80B', modelId: 'qwen3-next-80b-a3b-instruct', contextWindow: '131K' },
    ],
  },
  {
    name: 'Zhipu AI',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    sdkPackage: 'openai-compatible',
    description: 'GLM models',
    models: [
      { label: 'GLM-4.6', modelId: 'glm-4.6', contextWindow: '200K' },
    ],
  },
  {
    name: 'Moonshot AI',
    baseUrl: 'https://api.moonshot.cn/v1',
    sdkPackage: 'openai-compatible',
    description: 'Kimi models',
    models: [
      { label: 'Kimi K2', modelId: 'kimi-k2', contextWindow: '131K' },
      { label: 'Kimi K2 0905', modelId: 'kimi-k2-0905', contextWindow: '131K' },
    ],
  },
];

export function createProviderFromTemplate(template: ProviderTemplate): LlmProviderConfig {
  const now = Date.now();
  const models: ProviderModelOption[] = template.models.map((model) => ({
    id: generateShortId(),
    label: model.label,
    modelId: model.modelId,
  }));

  return {
    id: generateShortId(),
    name: template.name,
    baseUrl: template.baseUrl,
    sdkPackage: template.sdkPackage,
    encryptedApiKey: null,
    models,
    defaultModelId: models.length > 0 ? models[0].modelId : null,
    createdAt: now,
    updatedAt: now,
  };
}

export const SDK_PACKAGE_OPTIONS = [
  { value: 'openai' as const, label: 'OpenAI' },
  { value: 'anthropic' as const, label: 'Anthropic' },
  { value: 'google-generative-ai' as const, label: 'Google Generative AI' },
  { value: 'openai-compatible' as const, label: 'OpenAI-Compatible' },
] as const;

