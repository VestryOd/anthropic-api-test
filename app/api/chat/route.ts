import { ChatMessage } from "@/types/chat";
import { anthropic, MODEL, SYSTEM_PROMPT } from "@/lib/anthropic";

export async function POST(req: Request) {
  const encoder = new TextEncoder()
  const body = await req.json();
  const messages: ChatMessage[] = body.messages;
  const responseStream = anthropic.messages.stream({
    max_tokens: 1024,
    model: MODEL,
    system: SYSTEM_PROMPT,
    messages,
  });

  const stream = new ReadableStream({
    async start(controller) {
      for await (const event of responseStream) {
        if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
          controller.enqueue(encoder.encode(event.delta.text));
        }
      }

      controller.close()
    },
  })

  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream" }
  });
}