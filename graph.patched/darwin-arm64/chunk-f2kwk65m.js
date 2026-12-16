// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{epe}from"./chunk-4crffn9k.js";import{flr,$4t}from"./chunk-4tb2x5rm.js";function fPe(t,o){let s=t.firstPromptShown??t.firstPrompt,e=s?.startsWith(`<${epe}>`),r=s?$4t(s):"",i=r&&!e,n=t.agentName||t.customTitle||t.aiTitle||t.summary||(i?r:void 0)||o||(e?"Autonomous session":void 0)||(t.sessionId?t.sessionId.slice(0,8):"")||"";return flr(n).trim()}
export{fPe};
