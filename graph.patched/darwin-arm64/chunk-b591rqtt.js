// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{n,ce,H,x,u}from"./chunk-sdc2yvh4.js";import{f}from"./chunk-m9cwgt3r.js";import{Ls}from"./chunk-872997pb.js";var OVl="Resumed agent. Its final report is not in this message.",IVl="Resumed agent. Its final report follows this JSON, framed by the harness.",PVl="Agent was not resumed, and your message was not delivered. A further message to it will try to resume the agent. Its final report is not in this message.",LVl="Agent was not resumed, and your message was not delivered. A further message to it will try to resume the agent. Its final report, read from its saved transcript, follows this JSON, framed by the harness.";function $Zi({displayName:e,content:t,stored:r}){let s=Ls(t,`
`)||"(no text output)";return r?`Agent ${e} was not resumed, and your message was not delivered. A further message to it will try to resume the agent. Its final report, read from its saved transcript:

${s}`:`Resumed agent ${e}. Result:

${s}`}var UZi=f(()=>u({message:n().optional(),display:n().optional(),inlineHandback:u({displayName:n(),content:x(u({type:H("text"),text:n()})),stored:H(!0).optional()}).optional().catch(void 0),routing:ce().optional(),request_id:ce().optional(),target:ce().optional()}));function BZi(e){if(e.routing)return;if(e.request_id!==void 0&&e.target!==void 0)return;return e.display??(e.inlineHandback?$Zi(e.inlineHandback):e.message)}function MVl(e){let t=UZi().safeParse(e);return t.success?BZi(t.data)??"":""}
export{OVl,IVl,PVl,LVl,$Zi,UZi,BZi,MVl};
