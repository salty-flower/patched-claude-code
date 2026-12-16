// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{n,ce,x,P,u}from"./chunk-pkcz3wzh.js";import{f}from"./chunk-m2j3hc35.js";import{Is}from"./chunk-e7v5b1rc.js";var r2l="Resumed agent. Its final report is not in this message.",s2l="Resumed agent. Its final report follows this JSON, framed by the harness.",i2l="Agent was not resumed, and your message was not delivered. A further message to it will try to resume the agent. Its final report is not in this message.",a2l="Agent was not resumed, and your message was not delivered. A further message to it will try to resume the agent. Its final report, read from its saved transcript, follows this JSON, framed by the harness.";function BJi({displayName:e,content:t,stored:r}){let s=Is(t,`
`)||"(no text output)";return r?`Agent ${e} was not resumed, and your message was not delivered. A further message to it will try to resume the agent. Its final report, read from its saved transcript:

${s}`:`Resumed agent ${e}. Result:

${s}`}var jJi=f(()=>u({message:n().optional(),display:n().optional(),inlineHandback:u({displayName:n(),content:P(u({type:x("text"),text:n()})),stored:x(!0).optional()}).optional().catch(void 0),routing:ce().optional(),request_id:ce().optional(),target:ce().optional()}));function WJi(e){if(e.routing)return;if(e.request_id!==void 0&&e.target!==void 0)return;return e.display??(e.inlineHandback?BJi(e.inlineHandback):e.message)}function l2l(e){let t=jJi().safeParse(e);return t.success?WJi(t.data)??"":""}
export{r2l,s2l,i2l,a2l,BJi,jJi,WJi,l2l};
