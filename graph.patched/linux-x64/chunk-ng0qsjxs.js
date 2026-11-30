// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{mp,kX}from"./chunk-kpsx6rkm.js";import{s}from"./chunk-xc5r471z.js";import{Rt}from"./chunk-xygbzv11.js";import{mt}from"./chunk-3t6577ew.js";import{oy}from"./chunk-7bk2makr.js";import{Nn}from"./chunk-v4c86sq5.js";import{M4}from"./chunk-dc6qpmpe.js";import{f7,gae}from"./chunk-aw24hq35.js";function $kt(o){return i()&&!gae(M4)&&(o===void 0||l(o))}function i(){if(!oy())return!1;if(f7()||mp())return!1;if(s.CLAUDE_CODE_ENTRYPOINT==="local-agent")return!1;let o=Rt().skillOverrides?.[M4];if(o==="off"||o==="user-invocable-only")return!1;let e=kX();if(e!==void 0&&!e.includes(M4))return!1;return!0}function l(o){return o.some((e)=>mt(e,Nn))}
export{$kt};
