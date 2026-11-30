// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{fZ}from"./chunk-dak9ecaw.js";import{aNr,pIt}from"./chunk-d8z1p27x.js";function obe(t,o){let s=t.firstPromptShown??t.firstPrompt,e=s?.startsWith(`<${fZ}>`),r=s?pIt(s):"",i=r&&!e,n=t.agentName||t.customTitle||t.aiTitle||t.summary||(i?r:void 0)||o||(e?"Autonomous session":void 0)||(t.sessionId?t.sessionId.slice(0,8):"")||"";return aNr(n).trim()}
export{obe};
