import type { UIMessage, ToolUIPart } from "ai";

// ============================================================================
// LLM Provider & Model Types
// ============================================================================

export interface ProviderModelOption {
  id: string;
  modelId: string;
  label: string;
}

export type SdkPackage = 'openai' | 'anthropic' | 'google-generative-ai' | 'openai-compatible';

export interface LlmProviderConfig {
  id: string;
  name: string;
  baseUrl: string;
  sdkPackage: SdkPackage;
  encryptedApiKey: string | null;
  models: ProviderModelOption[];
  defaultModelId?: string | null;
  createdAt?: number;
  updatedAt?: number;
}

export type SubAgentModelStrategy = 'inherit' | 'custom';

export interface AgentModelSelection {
  providerId: string;
  modelId: string;
}

export interface Agent {
  id: string;
  name: string;
  systemPrompt: string;
  messages: UIMessage[];
  isMainAgent: boolean;
  isUserAgent?: boolean; // 新增：标识是否为用户Agent
  providerId?: string | null;
  modelId?: string | null;
  subAgentModelStrategy?: SubAgentModelStrategy;
  subAgentModelPreference?: AgentModelSelection | null;
  subAgentModelPool?: AgentModelSelection[];
}

export interface AgentConfig {
  name: string;
  systemPrompt: string;
  providerId?: string | null;
  modelId?: string | null;
  subAgentModelStrategy?: SubAgentModelStrategy;
  subAgentModelPreference?: AgentModelSelection | null;
  subAgentModelPool?: AgentModelSelection[];
}

// ============================================================================
// Tool Input Types
// ============================================================================

export interface CreateSubAgentInput {
  name: string;
  systemPrompt: string;
}

export interface DeleteSubAgentInput {
  agentId: string;
}

export type ListAgentsInput = Record<string, never>;

export interface SendMessageToAgentInput {
  agentNames: string[];
  message: string;
}

export interface SendMessageToAllAgentsInput {
  message: string;
}

export interface PollMessagesInput {
  timeoutSeconds?: number;
}

export interface ApproveMessageInput {
  messageId: string;
  action: 'approve' | 'reject';
  reason?: string; // Only used for rejection
}

// ============================================================================
// Tool Output Types
// ============================================================================

export interface CreateSubAgentOutput {
  success: boolean;
  agentId: string;
  message: string;
}

export interface DeleteSubAgentOutput {
  success: boolean;
  message: string;
}

export interface ListAgentsOutput {
  agents: Array<{
    id: string;
    name: string;
    systemPrompt: string;
  }>;
}

export interface SendMessageOutput {
  success: boolean;
  message: string;
}

export interface ReceivedMessage {
  from: string;
  to: string[];
  content: string;
  timestamp: number;
}

export interface PollMessagesOutput {
  success: boolean;
  messageCount: number;
  messages: ReceivedMessage[];
  timedOut: boolean;
  message?: string;
}

export interface ApproveMessageOutput {
  success: boolean;
  message: string;
  messageId: string;
}

// ============================================================================
// Tool Message Part Types
// ============================================================================

export interface CreateSubAgentToolPart {
  type: 'tool-create_sub_agent';
  toolCallId: string;
  state?: ToolUIPart['state'];
  input?: CreateSubAgentInput;
  output?: CreateSubAgentOutput;
}

export interface DeleteSubAgentToolPart {
  type: 'tool-delete_sub_agent';
  toolCallId: string;
  state?: ToolUIPart['state'];
  input?: DeleteSubAgentInput;
  output?: DeleteSubAgentOutput;
}

export interface ListAgentsToolPart {
  type: 'tool-list_agents';
  toolCallId: string;
  state?: ToolUIPart['state'];
  input?: ListAgentsInput;
  output?: ListAgentsOutput;
}

export interface SendMessageToAgentToolPart {
  type: 'tool-send_message_to_agent';
  toolCallId: string;
  state?: ToolUIPart['state'];
  input?: SendMessageToAgentInput;
  output?: SendMessageOutput;
}

export interface SendMessageToAllAgentsToolPart {
  type: 'tool-send_message_to_all_agents';
  toolCallId: string;
  state?: ToolUIPart['state'];
  input?: SendMessageToAllAgentsInput;
  output?: SendMessageOutput;
}

export interface PollMessagesToolPart {
  type: 'tool-poll_messages_from_agent';
  toolCallId: string;
  state?: ToolUIPart['state'];
  input?: PollMessagesInput;
  output?: PollMessagesOutput;
}

export interface ApproveMessageToolPart {
  type: 'tool-approve_message';
  toolCallId: string;
  state?: ToolUIPart['state'];
  input?: ApproveMessageInput;
  output?: ApproveMessageOutput;
}

export type ToolMessagePart =
  | CreateSubAgentToolPart
  | DeleteSubAgentToolPart
  | ListAgentsToolPart
  | SendMessageToAgentToolPart
  | SendMessageToAllAgentsToolPart
  | PollMessagesToolPart
  | ApproveMessageToolPart;

// ============================================================================
// Extended Message Types
// ============================================================================

export interface TextMessagePart {
  type: 'text';
  text: string;
}

export type ExtendedMessagePart = TextMessagePart | ToolMessagePart;

export interface ExtendedUIMessage extends Omit<UIMessage, 'parts'> {
  parts: ExtendedMessagePart[];
}

// ============================================================================
// Tool Result Handler Type
// ============================================================================

export interface ToolResultSuccess {
  tool: string;
  toolCallId: string;
  output: unknown;
  state?: never;
  errorText?: never;
}

export interface ToolResultError {
  tool: string;
  toolCallId: string;
  state: 'output-error';
  errorText: string;
  output?: never;
}

export type ToolResult = ToolResultSuccess | ToolResultError;

export type AddToolResult = (result: ToolResult) => void;

// ============================================================================
// Communication Tracking Types
// ============================================================================

export interface PendingCommunicationRecipient {
  id: string;
  name: string;
}

export interface PendingCommunicationMessage {
  id: string;
  recipients: PendingCommunicationRecipient[];
  timestamp: number;
}

export interface AgentCommunication {
  id: string;
  senderId: string;
  senderName: string;
  recipientIds: string[];
  recipientNames: string[];
  message: string;
  timestamp: number;
  toolType: 'send_message_to_agent' | 'send_message_to_all_agents';
  status: 'sent' | 'pending_approval' | 'approved' | 'rejected';
  isMainAgentInvolved: boolean;
  pendingMessages?: PendingCommunicationMessage[];
}
