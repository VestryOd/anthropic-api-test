import {ChatMessage, ChatResponse} from "@/types/chat";
import { anthropic, MODEL, SYSTEM_PROMPT } from "@/lib/anthropic";

export async function POST(req: Request) {
  const body = await req.json();
  const messages: ChatMessage[] = body.messages;
  const response = await anthropic.messages.create({
    max_tokens: 1024,
    model: MODEL,
    system: SYSTEM_PROMPT,
    messages,
  });

  const block = response.content[0];
  if (block.type !== "text") {
    throw new Error(`Unexpected block type: ${block.type}`);
  }

  const chatResponse: ChatResponse = {
    message: { role: "assistant", content: block.text },
  };

  return Response.json(chatResponse)
}