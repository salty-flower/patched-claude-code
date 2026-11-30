// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{op,IX}from"./chunk-bhankhfx.js";import{s}from"./chunk-e49737k9.js";import{Rt}from"./chunk-bvxf13mq.js";import{mt}from"./chunk-1ap64ez1.js";import{iy}from"./chunk-vexjv0sd.js";import{Nn}from"./chunk-qz4eays4.js";import{Uq}from"./chunk-qne4sfyf.js";import{k7,Rae}from"./chunk-jnb6rmvr.js";function lEt(o){return i()&&!Rae(Uq)&&(o===void 0||l(o))}function i(){if(!iy())return!1;if(k7()||op())return!1;if(s.CLAUDE_CODE_ENTRYPOINT==="local-agent")return!1;let o=Rt().skillOverrides?.[Uq];if(o==="off"||o==="user-invocable-only")return!1;let e=IX();if(e!==void 0&&!e.includes(Uq))return!1;return!0}function l(o){return o.some((e)=>mt(e,Nn))}
export{lEt};
