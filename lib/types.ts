export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Project {
  id: string;
  user_id: string;
  name: string;
  slug: string;
  description: string;
  context_brief: string;
  created_at: string;
  updated_at: string;
}

export interface Conversation {
  id: string;
  project_id: string;
  session_id: string;
  title: string;
  summary: string;
  message_count: number;
  first_message_at: string | null;
  last_message_at: string | null;
  source: "claude-code" | "web-chat" | "api";
  tags: string[];
  created_at: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  role: "user" | "assistant" | "system";
  content: string;
  message_index: number;
  token_count: number;
  timestamp: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface Document {
  id: string;
  project_id: string;
  name: string;
  description: string;
  content: string;
  file_url: string;
  file_type: string;
  file_size: number;
  created_at: string;
  updated_at: string;
}

export interface MemoryEntry {
  id: string;
  project_id: string;
  category: "user" | "feedback" | "project" | "reference";
  title: string;
  content: string;
  source_conversation_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApiKey {
  id: string;
  user_id: string;
  label: string;
  api_key_encrypted: string;
  provider: string;
  model_preference: string;
  is_active: boolean;
  usage_tokens_today: number;
  last_used_at: string | null;
  created_at: string;
}

export interface ConnectedService {
  id: string;
  user_id: string;
  service_type: string;
  service_name: string;
  access_token_encrypted: string;
  refresh_token_encrypted: string;
  token_expires_at: string | null;
  metadata: Record<string, unknown>;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ChatSession {
  id: string;
  project_id: string;
  title: string;
  context_config: {
    conversation_ids?: string[];
    document_ids?: string[];
    memory_ids?: string[];
    include_brief?: boolean;
  };
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: string;
  chat_session_id: string;
  role: "user" | "assistant" | "system";
  content: string;
  token_count: number;
  created_at: string;
}
