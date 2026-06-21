import { ChatRequest, ChatResponse } from "@/types/chat";
import { anthropic, MODEL, SYSTEM_PROMPT } from "@/lib/anthropic";
import { tools, executeTool, ToolName, ToolInput } from "@/lib/tools";
import { MessageParam, ToolUseBlock } from "@anthropic-ai/sdk/resources";
import { checkRateLimit } from "@/lib/rateLimit";
import { APIError } from "@anthropic-ai/sdk";

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for") ?? "unknown";
  const isAvailable = checkRateLimit(ip);

  if (!isAvailable) {
    return Response.json({ error: "Rate Limit" }, { status: 429 })
  }

  const body: ChatRequest = await req.json();
  const messages: MessageParam[] = body.messages;

  try {
    let response = await anthropic.messages.create({
      max_tokens: 1024,
      model: MODEL,
      tools,
      system: SYSTEM_PROMPT,
      messages,
    });

    while (response.stop_reason === "tool_use") {
      // STEP 1: Save the assistant's response to history.
      // response.content contains tool_use blocks (and possibly text).
      // Without this step, the next request won't know what the model wanted to call.
      messages.push({
        role: "assistant",
        content: response.content,
      })

      // STEP 2: Find all tool_use blocks (there may be several).
      const toolUsedBlocks = response.content.filter((block): block is ToolUseBlock =>
        block.type === "tool_use");

      // STEP 3: Execute each tool and collect tool_result blocks.
      // executeTool is the tool itself. It returns the result string.
      // tool_use_id - required: Anthropic matches the result with the call.
      const toolResults = toolUsedBlocks.map((block) => ({
        type: "tool_result" as const,
        tool_use_id: block.id,
        content: executeTool(block.name as ToolName, block.input as ToolInput),
      }))

      // STEP 4: Send the results back as a user message.
      // Role: "user" is the Anthropic protocol.
      messages.push({
        role: "user",
        content: toolResults,
      })

      // STEP 5: The next request is with the full accumulated history.
      response = await anthropic.messages.create({
        max_tokens: 1024,
        model: MODEL,
        tools,
        system: SYSTEM_PROMPT,
        messages,
      })
    }

    // ── Exit the loop: stop_reason === "end_turn" ───────────────
    // The model has finished — extract the final text.
    // (same narrowing as in Phase 1)
    const finalBlock = response.content.find((b) => b.type === "text");
    if (!finalBlock || finalBlock.type !== "text") {
      throw new Error("Expected text block in final response");
    }

    const chatResponse: ChatResponse = {
      message: { role: "assistant", content: finalBlock.text },
    };
    return Response.json(chatResponse);
  } catch (err) {
    if (err instanceof APIError) {
      return Response.json({ error: err.message }, { status: err.status });
    }

    throw err;
  }
}