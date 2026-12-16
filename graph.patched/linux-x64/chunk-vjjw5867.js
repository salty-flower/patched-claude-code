// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{r}from"./chunk-yqe5b9pc.js";import{Ea,Z$e,rs,N8,PB}from"./chunk-rj7j1d01.js";import{HT}from"./chunk-2mave78p.js";function $zr(o){if(r.CLAUDE_CODE_CHROME_SIDE_PANEL==="1")return"none";if(o)return"chat";if(!HT())return"claude_code";if(Ea()||r.CCR_SESSION_PROFILE&&N8())return"chat";if(Z$e())return"cowork";return rs()==="remote_cowork_trigger"&&PB()?"scheduled_task":"none"}
export{$zr};
