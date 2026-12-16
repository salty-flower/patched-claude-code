// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{r}from"./chunk-yqe5b9pc.js";import{GOo,rs,au,tf,oy}from"./chunk-rj7j1d01.js";import{ngn}from"./chunk-v1kyay09.js";import{Cn}from"./chunk-w3whry2t.js";function o(){if(au()||oy())return null;if(Cn()){let t=rs();if(t===void 0||!t.startsWith("remote")||GOo.has(t))return null;return ngn()?null:"cloud"}if(r.CLAUDE_CODE_REMOTE)return null;return tf()?"desktop":null}function Das(){return r.CLAUDE_CODE_ARTIFACT_SHARE===!0&&o()!==null}
export{Das};
