"use client";

import { useState, useRef } from "react";
import { ChatMessage } from "@/types/chat";

export default function Home() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  async function sendMessage() {
    if (!input.trim() || isLoading) return;

    const userMessage: ChatMessage = { role: "user", content: input };
    const nextMessages = [...messages, userMessage];

    setMessages(nextMessages);
    setInput("");
    setIsLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages }),
      });

      if (!res.ok) throw new Error(`Response status: ${res.status}`);

      const data = await res.json();
      setMessages((prev) => [...prev, data.message]);
    } finally {
      setIsLoading(false);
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
        {isLoading && (
          <div style={{ marginBottom: 12, color: "#999" }}>
            Interviewer is thinking...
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
        disabled={isLoading}
      />
      <button onClick={sendMessage} disabled={isLoading}>
        {isLoading ? "Thinking..." : "Send"}
      </button>
    </main>
  );
}
