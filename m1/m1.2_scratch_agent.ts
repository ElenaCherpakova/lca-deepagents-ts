import { createDeepAgent } from "deepagents";

import { model } from "../models.js";

const agent = createDeepAgent({ model });

const result = await agent.invoke({
    messages: [{ role: "user", content: "Tell me what can i visit while im in Russia?" }]
});

console.log(result.messages.at(-1)?.text);
