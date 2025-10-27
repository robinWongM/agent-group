import type { UIMessage } from "ai";

export interface Agent {
  id: string;
  name: string;
  systemPrompt: string;
  messages: UIMessage[];
  isMainAgent: boolean;
}

export interface AgentConfig {
  name: string;
  systemPrompt: string;
}
