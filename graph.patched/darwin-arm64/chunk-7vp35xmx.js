// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{bo}from"./chunk-nev07cb1.js";import{r}from"./chunk-3sgya0kt.js";var n=3;var u="tengu_hazel_trellis";function GD(){let e=r.CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH;if(e!==void 0)return e;let t=bo();if(t.maxSubagentSpawnDepthFromGrowthBook===void 0){let{getFeatureValue_CACHED_MAY_BE_STALE:A}=((...args)=>{const value=import.meta.require(...args);return typeof args[0]==="string"&&args[0].endsWith(".embedded.txt")?value.default:value})("./chunk-w66wfewg.js"),{getCachedClientData:S}=((...args)=>{const value=import.meta.require(...args);return typeof args[0]==="string"&&args[0].endsWith(".embedded.txt")?value.default:value})("./chunk-6qf1fndn.js"),o=S()?.[u],_=a(o)?o:A(u,n);t.maxSubagentSpawnDepthFromGrowthBook=a(_)?_:n}return t.maxSubagentSpawnDepthFromGrowthBook}function a(e){return typeof e==="number"&&Number.isInteger(e)&&e>=1}
export{GD};
