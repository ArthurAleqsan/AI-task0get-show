/**
 * MCP client wrapper — manages the lifecycle of the local MCP stub server
 * and provides typed `callTool` wrappers used by the agents.
 */

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { fileURLToPath } from "url";
import path from "path";
import type { InstagramProfile, StreamingAvailability } from "../types/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export class McpClient {
  private client: Client;
  private transport: StdioClientTransport;
  private connected = false;

  constructor() {
    // Resolve the compiled MCP server path at runtime
    const serverPath = path.resolve(__dirname, "../../dist/mcp/server.js");

    this.transport = new StdioClientTransport({
      command: "node",
      args: [serverPath],
      env: {
        ...process.env,
        // Pass only safe, non-sensitive env vars to child process
        APIFY_API_TOKEN: process.env["APIFY_API_TOKEN"] ?? "",
        STREAMING_API_KEY: process.env["STREAMING_API_KEY"] ?? "",
      } as Record<string, string>,
    });

    this.client = new Client(
      { name: "get-show-client", version: "1.0.0" },
      { capabilities: {} }
    );
  }

  async connect(): Promise<void> {
    if (this.connected) return;
    await this.client.connect(this.transport);
    this.connected = true;
  }

  async disconnect(): Promise<void> {
    if (!this.connected) return;
    await this.client.close();
    this.connected = false;
  }

  async getInstagramProfile(username: string): Promise<InstagramProfile> {
    await this.ensureConnected();
    const result = await this.client.callTool({
      name: "instagram_get_public_profile",
      arguments: { username },
    });

    const text = this.extractText(result);
    const parsed = JSON.parse(text) as Record<string, unknown>;

    if (parsed["error"]) {
      throw new Error(`Instagram MCP error: ${parsed["error"]}`);
    }

    return parsed as unknown as InstagramProfile;
  }

  async checkStreamingAvailability(
    title: string,
    year?: number,
    imdbId?: string
  ): Promise<StreamingAvailability> {
    await this.ensureConnected();
    const args: Record<string, unknown> = { title };
    if (year !== undefined) args["year"] = year;
    if (imdbId !== undefined) args["imdbId"] = imdbId;

    const result = await this.client.callTool({
      name: "streaming_check_availability",
      arguments: args,
    });

    const text = this.extractText(result);
    const parsed = JSON.parse(text) as Record<string, unknown>;

    if (parsed["error"]) {
      throw new Error(`Streaming MCP error: ${parsed["error"]}`);
    }

    return parsed as unknown as StreamingAvailability;
  }

  private async ensureConnected(): Promise<void> {
    if (!this.connected) await this.connect();
  }

  private extractText(result: unknown): string {
    const r = result as { content?: Array<{ type: string; text?: string }> };
    const textBlock = r.content?.find((c) => c.type === "text");
    if (!textBlock?.text) throw new Error("MCP returned empty response");
    return textBlock.text;
  }
}
