// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{zfe}from"./chunk-jaxrbt15.js";import{xar,_4t}from"./chunk-5w5p4bfy.js";function eMe(t,o){let s=t.firstPromptShown??t.firstPrompt,e=s?.startsWith(`<${zfe}>`),r=s?_4t(s):"",i=r&&!e,n=t.agentName||t.customTitle||t.aiTitle||t.summary||(i?r:void 0)||o||(e?"Autonomous session":void 0)||(t.sessionId?t.sessionId.slice(0,8):"")||"";return xar(n).trim()}
export{eMe};
