// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{o,de,O,P,u}from"./chunk-e8dbbm3k.js";import{p}from"./chunk-9d17dr18.js";import{is}from"./chunk-yc52gktf.js";var J6a="Resumed agent. Its final report is not in this message.",Q6a="Resumed agent. Its final report follows this JSON, framed by the harness.",Z6a="Agent was not resumed, and your message was not delivered. A further message to it will try to resume the agent. Its final report is not in this message.",eVa="Agent was not resumed, and your message was not delivered. A further message to it will try to resume the agent. Its final report, read from its saved transcript, follows this JSON, framed by the harness.";function Wli({displayName:e,content:t,stored:r}){let n=is(t,`
`)||"(no text output)";return r?`Agent ${e} was not resumed, and your message was not delivered. A further message to it will try to resume the agent. Its final report, read from its saved transcript:

${n}`:`Resumed agent ${e}. Result:

${n}`}var jli=p(()=>u({message:o().optional(),display:o().optional(),inlineHandback:u({displayName:o(),content:P(u({type:O("text"),text:o()})),stored:O(!0).optional()}).optional().catch(void 0),routing:de().optional(),request_id:de().optional(),target:de().optional()}));function Gli(e){if(e.routing)return;if(e.request_id!==void 0&&e.target!==void 0)return;return e.display??(e.inlineHandback?Wli(e.inlineHandback):e.message)}function tVa(e){let t=jli().safeParse(e);return t.success?Gli(t.data)??"":""}
export{J6a,Q6a,Z6a,eVa,Wli,jli,Gli,tVa};
