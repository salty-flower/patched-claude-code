// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{s}from"./chunk-e49737k9.js";import{DDe}from"./chunk-bvxf13mq.js";import{G3s}from"./chunk-mv82w4aa.js";import{cS}from"./chunk-8y672c8b.js";function rB(){let{forceLoginMethod:o,forceLoginGatewayUrl:e}=DDe();return o==="gateway"||e!==void 0}function tyt(o){return!s.CLAUDE_CODE_PROVIDER_MANAGED_BY_HOST&&!((o??G3s())&&cS.some((e)=>s[e]))&&rB()}
export{rB,tyt};
