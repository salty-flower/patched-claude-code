// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{r,de,P,O,u}from"./chunk-j7rrrdnv.js";import{p}from"./chunk-qrtx2q6a.js";import{is}from"./chunk-bqhgd24a.js";var n2a="Resumed agent. Its final report is not in this message.",r2a="Resumed agent. Its final report follows this JSON, framed by the harness.",o2a="Agent was not resumed, and your message was not delivered. A further message to it will try to resume the agent. Its final report is not in this message.",s2a="Agent was not resumed, and your message was not delivered. A further message to it will try to resume the agent. Its final report, read from its saved transcript, follows this JSON, framed by the harness.";function kai({displayName:e,content:t,stored:s}){let n=is(t,`
`)||"(no text output)";return s?`Agent ${e} was not resumed, and your message was not delivered. A further message to it will try to resume the agent. Its final report, read from its saved transcript:

${n}`:`Resumed agent ${e}. Result:

${n}`}var Eai=p(()=>u({message:r().optional(),display:r().optional(),inlineHandback:u({displayName:r(),content:O(u({type:P("text"),text:r()})),stored:P(!0).optional()}).optional().catch(void 0),routing:de().optional(),request_id:de().optional(),target:de().optional()}));function vai(e){if(e.routing)return;if(e.request_id!==void 0&&e.target!==void 0)return;return e.display??(e.inlineHandback?kai(e.inlineHandback):e.message)}function i2a(e){let t=Eai().safeParse(e);return t.success?vai(t.data)??"":""}
export{n2a,r2a,o2a,s2a,kai,Eai,vai,i2a};
