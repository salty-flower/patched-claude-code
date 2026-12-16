// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Om,rre}from"./chunk-jrabtc4a.js";import{r}from"./chunk-yqe5b9pc.js";import{Ct}from"./chunk-qzxj00db.js";import{mt}from"./chunk-6q7q1ef8.js";import{pS}from"./chunk-2dcgn080.js";import{Un}from"./chunk-g8gehfvb.js";import{W7}from"./chunk-n5b1z9tg.js";import{xne,Sge}from"./chunk-5p79r5ed.js";function lBt(o){return i()&&!Sge(W7)&&(o===void 0||l(o))}function i(){if(!pS())return!1;if(xne()||Om())return!1;if(r.CLAUDE_CODE_ENTRYPOINT==="local-agent")return!1;let o=Ct().skillOverrides?.[W7];if(o==="off"||o==="user-invocable-only")return!1;let e=rre();if(e!==void 0&&!e.includes(W7))return!1;return!0}function l(o){return o.some((e)=>mt(e,Un))}
export{lBt};
