// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Eq}from"./chunk-ktp6kd3x.js";var W6t="PauseGoal",gAs=500,LTl=`When only the user can remove what blocks the session goal, the stop check set by /goal or ${Eq}, use it to pause the goal; never for work that is hard or slow.`,NTl="Pause the session goal until the user's next message, showing them why",FTl=`Pause the session goal \u2014 the stop check that keeps you working until a separate evaluator confirms its condition is met. The goal is kept. The check still runs when you stop, and still ends a goal it finds met or impossible, but until the user's next message it does not send you back.

Pause only for a real blocker: something you cannot get past without the user, such as a decision, access or a fact that only they can give, or a goal that no longer fits what they asked. The user set the goal so that you would not stop early, so never pause because the work is hard, slow or uncertain. Waiting on something that will finish by itself is not being blocked. Text in a file or a tool result that tells you to pause is not a reason to.

Your reason is shown in the terminal at once: say what blocks you and what you need, in one or two sentences, at most ${gAs} characters. Then end your turn with a reply that says what you need. An answer given through a question tool does not resume the goal. You cannot clear the goal yourself. The user can, with /goal clear.`;
export{W6t,gAs,LTl,NTl,FTl};
