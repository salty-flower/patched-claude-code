// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ym,ure}from"./chunk-fq96j556.js";import{r}from"./chunk-3sgya0kt.js";import{vt}from"./chunk-whq6dad7.js";import{mt}from"./chunk-kncwt8ak.js";import{hS}from"./chunk-a85g39f3.js";import{Un}from"./chunk-ycevgchy.js";import{PY}from"./chunk-t77n7asy.js";import{Pne,Ege}from"./chunk-74vkzgeg.js";function DUt(o){return i()&&!Ege(PY)&&(o===void 0||l(o))}function i(){if(!hS())return!1;if(Pne()||ym())return!1;if(r.CLAUDE_CODE_ENTRYPOINT==="local-agent")return!1;let o=vt().skillOverrides?.[PY];if(o==="off"||o==="user-invocable-only")return!1;let e=ure();if(e!==void 0&&!e.includes(PY))return!1;return!0}function l(o){return o.some((e)=>mt(e,Un))}
export{DUt};
