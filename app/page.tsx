"use client";

import { useState, useRef } from "react";
import { ChatMessage } from "@/types/chat";

export default function Home() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [streamingContent, setStreamingContent] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  async function sendMessage() {
    if (!input.trim() || isStreaming) return;

    const userMessage: ChatMessage = { role: "user", content: input };
    const nextMessages = [...messages, userMessage];

    setMessages(nextMessages);
    setInput("");
    setIsStreaming(true);
    setStreamingContent("");
    let accumulated = "";

    try {
      const res = await fetch('/api/chat', {
        method: "POST",
        body: JSON.stringify({ messages: nextMessages }),
      })

      if (!res.ok) {
        throw new Error(`Response status: ${res.status}`);
      }

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        setStreamingContent(prev => prev + chunk);
        accumulated += chunk;
      }

      // reset buffer
      decoder.decode();
      
      setMessages((prev) => [...prev, { role: "assistant", content: accumulated }]);
      setStreamingContent("");
    } finally {
      setIsStreaming(false);
    }
  }

  return (
    <main style={{ maxWidth: 700, margin: "40px auto", padding: "0 16px", fontFamily: "monospace" }}>
      <h1 style={{ fontSize: 18, marginBottom: 24 }}>AI Interviewer</h1>

      <div style={{ minHeight: 300, marginBottom: 16 }}>
        {messages.map((msg, i) => (
          <div key={i} style={{ marginBottom: 12 }}>
            <strong>{msg.role === "user" ? "You" : "Interviewer"}:</strong>{" "}
            {msg.content}
          </div>
        ))}
        {isStreaming && (
          <div style={{ marginBottom: 12 }}>
            <strong>Interviewer:</strong> {streamingContent}
            <span>▋</span>
          </div>
        )}
      </div>

      <textarea
        ref={inputRef}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
        placeholder="Enter a topic to start (e.g. 'Node.js event loop')"
        style={{ width: "100%", height: 80, marginBottom: 8, padding: 8, boxSizing: "border-box" }}
        disabled={isStreaming}
      />
      <button onClick={sendMessage} disabled={isStreaming}>
        {isStreaming ? "Thinking..." : "Send"}
      </button>
    </main>
  );
}
