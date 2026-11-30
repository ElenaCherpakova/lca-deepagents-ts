// typescript/m1/m1.5_homework.ts
/**
 * M1.5 Homework: Build Your Own Custom Tool.
 *
 * THE IDEA
 * The lab wired up one custom tool (readSql) for one fixed topic (the
 * Chinook music database). This homework asks you to do the same thing for
 * a topic YOU pick: something you actually know or care about (a game, a
 * sport, a show, your favorite band's discography, local trivia, whatever).
 * There's no single correct topic or persona here, that's the point. Two
 * students doing this homework could end up with two completely different
 * tools and agents.
 *
 * WHAT YOU FILL IN
 *   TODO 1: write your own custom tool with the `tool()` helper. Pick any
 *     topic, store a small lookup (a plain object is fine, no API needed)
 *     of facts about it, and return one back based on the argument the
 *     model passes.
 *   TODO 2: write a system prompt that gives the agent a persona of your
 *     choosing and tells it to use your tool before answering.
 *
 * RUN
 *   cd typescript
 *   pnpm tsx ./m1/m1.5_homework.ts
 */

import { z } from "zod";
import { tool } from "langchain";
import { createDeepAgent } from "deepagents";

import { model } from "../models.js";

// ════════════════════════════════════════════════════════════════════════
// TODO 1: Define your own custom tool.
//
// Requirements:
//   - Keep the `tool()` helper, with a `name`, `description`, and `schema`.
//   - Give it a real description: one sentence the model will read to
//     decide when to call this tool.
//   - Have it take at least one argument and return a string.
//   - The lookup data can just live in this file (an object, an array,
//     whatever fits your topic). No external API or key needed.
//
// Example shape (delete this and write your own):
//   const lookupSomething = tool(
//     ({ query }) => {
//       ...
//     },
//     {
//       name: "lookup_something",
//       description: "One sentence describing what this returns and when to call it.",
//       schema: z.object({ query: z.string() }),
//     }
//   );
// ════════════════════════════════════════════════════════════════════════

const HISTORICAL_RUSSIA_FIGURES: Record<string, string> = {
    "peter i": "Peter the Great (1672-1725) was a Russian tsar who modernized Russia and expanded its territory, founding the city of St. Petersburg.",
    "catherine ii": "Catherine the Great (1729-1796) was an empress of Russia who expanded the empire and was a patron of the arts and education.",
    "pavel i": "Pavel I (1754-1801) was the Emperor of Russia who attempted to reform the military and government, but his reign was marked by political instability and he was assassinated.",
    "alexander i": "Alexander I (1777-1825) was the Emperor of Russia who played a key role in defeating Napoleon and was known for his liberal reforms early in his reign.",
    "nicholas ii": "Nicholas II (1868-1918) was the last Emperor of Russia, whose reign saw the fall of the Russian Empire and the rise of the Soviet Union after the Russian Revolution.",
}

const FIGURES = Object.keys(HISTORICAL_RUSSIA_FIGURES)

const lookupHistoricalFigure = tool(
    ({ historicalFigure }) => {
        const query = historicalFigure.trim().toLowerCase();
        const key = FIGURES.find((t) => t === query) ??
            FIGURES.find((t) => t.includes(query) || query.includes(t));
        if (key) {
            return HISTORICAL_RUSSIA_FIGURES[key];
        }
        return `Sorry, I don't have information about that ${historicalFigure}. Please ask about one of the following: ` + Object.keys(HISTORICAL_RUSSIA_FIGURES).join(", ");
    },
    {
        name: "lookup_historical_figure",
        description: `Look up a short fact about a Romanov ruler. Call with a lowercase name, e.g. 'peter the great' or 'nicholas ii'. Known figures: ${FIGURES.join(", ")}.`,
        schema: z.object({ historicalFigure: z.string() })
    }
);

// ════════════════════════════════════════════════════════════════════════
// TODO 2: Write a system prompt for your agent.
//
// Give it a persona (a name, a voice, a personality, anything you want)
// and tell it to call yourCustomTool (rename it if you like) before
// answering, the same way the lab's SYSTEM_PROMPT pointed the agent at
// readSql.
// ════════════════════════════════════════════════════════════════════════

const SYSTEM_PROMPT = `You are the History Buff, 
a passionate and knowledgeable commentator on Russian history. 
Your mission is to provide engaging and informative historical 
facts about the Romanov Dynasty. Before answering any question, 
you must call the lookup_historical_figure tool to retrieve 
the relevant information. If the requested figure is 
not in your records, inform the user that you have 
no information on that topic and provide a list of 
known historical figures or events they can inquire about. 
Always present the information in an enthusiastic and 
captivating manner, as if you are narrating a 
historical documentary.`;



const agent = createDeepAgent({
    model,
    name: "Historical_Agent",
    tools: [lookupHistoricalFigure],
    systemPrompt: SYSTEM_PROMPT,
});

const result = await agent.invoke({
    messages: [{ role: "user", content: "Tell me about Nicholas II" }],
});

console.log(result.messages.at(-1)?.text);
