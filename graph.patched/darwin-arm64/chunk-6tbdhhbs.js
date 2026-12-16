// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{r}from"./chunk-3sgya0kt.js";import{Ea,f$e,rs,W8,LU}from"./chunk-p6c67wxy.js";import{$C}from"./chunk-v7pbmb70.js";function m6r(o){if(r.CLAUDE_CODE_CHROME_SIDE_PANEL==="1")return"none";if(o)return"chat";if(!$C())return"claude_code";if(Ea()||r.CCR_SESSION_PROFILE&&W8())return"chat";if(f$e())return"cowork";return rs()==="remote_cowork_trigger"&&LU()?"scheduled_task":"none"}
export{m6r};
