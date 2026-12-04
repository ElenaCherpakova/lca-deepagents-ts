import { createInterface } from "node:readline/promises";
import { z } from "zod";

import { InterruptOnConfig, tool, ToolMessage, type Decision } from "langchain";
import { Command, INTERRUPT, isInterrupted, MemorySaver } from "@langchain/langgraph";
import { createDeepAgent } from "deepagents";

import { model } from "../models.js";

interface ActionRequest {
    name: string;
    args: Record<string, unknown>;
}

interface ApprovalRequest {
    actionRequests: ActionRequest[];
}
const bookRoom = tool(
    ({ room, date, time, meetingName }) => {
        return `Meeting room "${room}" booked for "${meetingName}" on ${date} at ${time}.`;
    },
    {
        name: "book_room",
        description: "Book a named meeting room for a meeting at a specific date and time.",
        schema: z.object({
            room: z.string().describe("The meeting room name"),
            date: z.string().describe("The meeting date"),
            time: z.string().describe("The meeting start time"),
            meetingName: z.string().describe("The name or purpose of the meeting"),
        }),
    }
);


const SYSTEM_PROMPT = `You are a personal assistant that books meeting rooms for the user.

Rules:
- Use the book_room tool whenever the user asks you to book a room.
- Call book_room with room, date, time, and meetingName.
- If the room name is missing, choose a reasonable room name such as "Conference Room A".
- Keep the booking details concise and professional.
- Do not claim a room was booked until the tool result confirms it.`;
const INITIAL_REQUEST = "Book Conference Room A for the team meeting on December 7, 2026 at 9 AM.";
const INTERRUPT_ON = { book_room: { allowedDecisions: ["approve", "edit", "reject"] } } satisfies Record<string, boolean | InterruptOnConfig>;
const APPROVED = ["approve", "yes", "y"];
const EDIT = ["edit", "e"];
const REJECT = ["reject", "no", "n"];

const agent = createDeepAgent({
    model,
    tools: [bookRoom],
    systemPrompt: SYSTEM_PROMPT,
    interruptOn: INTERRUPT_ON,
    checkpointer: new MemorySaver(),
});

const config = { configurable: { thread_id: "m1-8-book-room" } };

let result = await agent.invoke(
    { messages: [{ role: "user", content: INITIAL_REQUEST }] },
    config
);

const rl = createInterface({ input: process.stdin, output: process.stdout });

try {
    while (isInterrupted<ApprovalRequest>(result) && result[INTERRUPT].length) {
        const pending = result[INTERRUPT][0].value!;
        const decisions: Decision[] = [];

        for (const req of pending.actionRequests) {
            console.log(`\nApproval required for ${req.name}:`);
            console.log(req.args);

            let choice = "";

            while (![...APPROVED, ...EDIT, ...REJECT].includes(choice)) {
                if (choice) console.log(`Unknown option '${choice}'. Please try again.`);
                choice = (
                    await rl.question("\nApprove, edit, or reject? (approve/edit/reject): ")
                )
                    .trim()
                    .toLowerCase();

            }
            if (APPROVED.includes(choice)) {
                decisions.push({ type: "approve" });
            } else if (EDIT.includes(choice)) {
                const editedArgs = { ...req.args };
                const keys = Object.keys(editedArgs);
                console.log(`Available fields to edit: ${keys.join(", ")}`);

                let key = "";
                while (!keys.includes(key)) {
                    if (key) console.log(`Unknown field '${key}'. Options: ${keys.join(", ")}`);
                    key = (
                        await rl.question(`What do you want to edit? (Enter the field name): `)
                    ).trim();
                }

                editedArgs[key] = await rl.question(`New value for '${key}': `);
                decisions.push({
                    type: "edit",
                    editedAction: { name: req.name, args: editedArgs },
                });
            } else {
                decisions.push({ type: "reject", message: "User rejected this action." });
            }
        }

        result = await agent.invoke(new Command({ resume: { decisions } }), config);
    }

    for (const msg of result.messages) {
        if (ToolMessage.isInstance(msg) && msg.name === "book_room") {
            console.log(msg.text);
            break;
        }
    }
} catch (error) {
    console.error("Booking flow failed:", error);
    process.exitCode = 1;
} finally {
    rl.close();
}
