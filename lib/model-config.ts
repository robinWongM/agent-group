// Model configurations for backend
export interface ModelConfig {
  name: string;
  baseURL: string;
  apiKey: string;
}

// Define available models and their configurations
// This should be configured via environment variables in production
export function getModelConfig(modelName: string): ModelConfig {
  // Default to environment variables
  const defaultApiKey = process.env.OPENAI_API_KEY || '';
  const defaultBaseURL = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';

  // You can add more model configurations here
  const modelConfigs: Record<string, Partial<ModelConfig>> = {
    // OpenAI models
    'gpt-4': { baseURL: defaultBaseURL, apiKey: defaultApiKey },
    'gpt-4-turbo': { baseURL: defaultBaseURL, apiKey: defaultApiKey },
    'gpt-3.5-turbo': { baseURL: defaultBaseURL, apiKey: defaultApiKey },
    
    // Add other providers here
    // 'claude-3-opus': { baseURL: process.env.ANTHROPIC_BASE_URL, apiKey: process.env.ANTHROPIC_API_KEY },
  };

  const config = modelConfigs[modelName] || {};

  return {
    name: modelName,
    baseURL: config.baseURL || defaultBaseURL,
    apiKey: config.apiKey || defaultApiKey,
  };
}

// Get list of available models
export function getAvailableModels(): string[] {
  return [
    'gpt-3.5-turbo',
    'gpt-4',
    'gpt-4-turbo',
    // Add more models as needed
  ];
}

