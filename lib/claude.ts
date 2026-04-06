import Anthropic from "@anthropic-ai/sdk";

export interface ClaudeMessage {
  role: "user" | "assistant";
  content: string;
}

interface ApiKeyConfig {
  key: string;
  label: string;
}

export class ClaudeClient {
  private keys: ApiKeyConfig[];
  private currentKeyIndex: number = 0;
  private client: Anthropic;

  constructor(keys?: ApiKeyConfig[]) {
    this.keys = keys || [
      { key: process.env.ANTHROPIC_API_KEY || "", label: "default" },
    ];
    this.client = new Anthropic({ apiKey: this.keys[0].key });
  }

  private rotateKey(): boolean {
    if (this.keys.length <= 1) return false;
    this.currentKeyIndex = (this.currentKeyIndex + 1) % this.keys.length;
    this.client = new Anthropic({ apiKey: this.keys[this.currentKeyIndex].key });
    return true;
  }

  async *streamChat(
    messages: ClaudeMessage[],
    systemPrompt: string,
    model: string = "claude-sonnet-4-5-20250514"
  ): AsyncGenerator<string> {
    let attempts = 0;
    const maxAttempts = this.keys.length;

    while (attempts < maxAttempts) {
      try {
        const stream = this.client.messages.stream({
          model,
          max_tokens: 8192,
          system: systemPrompt,
          messages: messages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        });

        for await (const event of stream) {
          if (
            event.type === "content_block_delta" &&
            event.delta.type === "text_delta"
          ) {
            yield event.delta.text;
          }
        }
        return;
      } catch (error: unknown) {
        const err = error as { status?: number };
        if (err.status === 429 && this.rotateKey()) {
          attempts++;
          continue;
        }
        throw error;
      }
    }
    throw new Error("All API keys exhausted (rate limited)");
  }

  async chat(
    messages: ClaudeMessage[],
    systemPrompt: string,
    model: string = "claude-sonnet-4-5-20250514"
  ): Promise<string> {
    let attempts = 0;
    const maxAttempts = this.keys.length;

    while (attempts < maxAttempts) {
      try {
        const response = await this.client.messages.create({
          model,
          max_tokens: 4096,
          system: systemPrompt,
          messages: messages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        });

        const textBlock = response.content.find((b) => b.type === "text");
        return textBlock ? textBlock.text : "";
      } catch (error: unknown) {
        const err = error as { status?: number };
        if (err.status === 429 && this.rotateKey()) {
          attempts++;
          continue;
        }
        throw error;
      }
    }
    throw new Error("All API keys exhausted (rate limited)");
  }
}

// Approximate token count (rough: 1 token ≈ 4 chars)
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}
