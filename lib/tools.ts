import type { Tool } from "@anthropic-ai/sdk/resources";

export const tools: Tool[] = [
  {
    name: "rate_answer",
    description:
      "Rate the candidate's answer to the current interview question. Use this after the candidate responds to evaluate quality.",
    input_schema: {
      type: "object" as const,
      properties: {
        score: {
          type: "number",
          description: "Score from 1 (completely wrong) to 10 (perfect answer)",
        },
        comment: {
          type: "string",
          description:
            "Brief evaluation: what was correct, what was missing or wrong",
        },
      },
      required: ["score", "comment"],
    },
  },
  {
    name: "give_hint",
    description:
      "Provide a hint when the candidate is clearly stuck or asks for help. Do not use unless the candidate explicitly struggles.",
    input_schema: {
      type: "object" as const,
      properties: {
        hint: {
          type: "string",
          description: "A guiding hint that points toward the answer without revealing it",
        },
      },
      required: ["hint"],
    },
  },
  {
    name: "track_topic_coverage",
    description:
      "Mark a subtopic as covered after the candidate has demonstrated understanding of it.",
    input_schema: {
      type: "object" as const,
      properties: {
        subtopic: {
          type: "string",
          description: "The subtopic that was covered (e.g. 'call stack', 'microtask queue')",
        },
        understood: {
          type: "boolean",
          description: "Whether the candidate demonstrated understanding",
        },
      },
      required: ["subtopic", "understood"],
    },
  },
];

// In-memory store — resets on server restart, fine for a demo
const coveredTopics: Record<string, boolean> = {};

export type ToolName = "rate_answer" | "give_hint" | "track_topic_coverage";

export interface RateAnswerInput {
  score: number;
  comment: string;
}

export interface GiveHintInput {
  hint: string;
}

export interface TrackTopicInput {
  subtopic: string;
  understood: boolean;
}

export type ToolInput = RateAnswerInput | GiveHintInput | TrackTopicInput;

export function executeTool(name: ToolName, input: ToolInput): string {
  switch (name) {
    case "rate_answer": {
      const { score, comment } = input as RateAnswerInput;
      return JSON.stringify({ score, comment, recorded: true });
    }
    case "give_hint": {
      const { hint } = input as GiveHintInput;
      return JSON.stringify({ hint, delivered: true });
    }
    case "track_topic_coverage": {
      const { subtopic, understood } = input as TrackTopicInput;
      coveredTopics[subtopic] = understood;
      return JSON.stringify({ subtopic, understood, allCovered: coveredTopics });
    }
  }
}
