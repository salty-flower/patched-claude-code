// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{t8}from"./chunk-eg2mabgs.js";import{c8e}from"./chunk-vp18zr8r.js";import{f7,F2t}from"./chunk-86crhgas.js";import{e7}from"./chunk-bdv2j0gp.js";function $Cr(i){let n="client_platform"in i?i.client_platform:void 0;return!(c8e("origin"in i?i.origin:void 0,"isSynthetic"in i&&Boolean(i.isSynthetic))||("is_meta"in i)&&i.is_meta===!0||("seeded_summon"in i)&&i.seeded_summon===!0||("client_composed"in i)&&i.client_composed===!0||("inbound_origin"in i)&&i.inbound_origin!==void 0||n!==void 0&&!(typeof n==="string"&&(f7(n)||F2t(n)))||t8(i)||e7("initiator"in i&&typeof i.initiator==="string"?i.initiator:void 0)!==void 0)}
export{$Cr};
