// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{vZ}from"./chunk-vmea3pdz.js";import{tFo,FIt}from"./chunk-977mg3fg.js";function ybe(t,o){let s=t.firstPromptShown??t.firstPrompt,e=s?.startsWith(`<${vZ}>`),r=s?FIt(s):"",i=r&&!e,n=t.agentName||t.customTitle||t.aiTitle||t.summary||(i?r:void 0)||o||(e?"Autonomous session":void 0)||(t.sessionId?t.sessionId.slice(0,8):"")||"";return tFo(n).trim()}
export{ybe};
