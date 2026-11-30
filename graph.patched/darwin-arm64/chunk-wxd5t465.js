// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{b9}from"./chunk-2zpkqm46.js";import{z1e}from"./chunk-0bp3q1nf.js";import{P6,pKt}from"./chunk-123ssn1z.js";import{wse}from"./chunk-yc52gktf.js";function v5o(i){let n="client_platform"in i?i.client_platform:void 0;return!(z1e("origin"in i?i.origin:void 0,"isSynthetic"in i&&Boolean(i.isSynthetic))||("is_meta"in i)&&i.is_meta===!0||("seeded_summon"in i)&&i.seeded_summon===!0||("client_composed"in i)&&i.client_composed===!0||("inbound_origin"in i)&&i.inbound_origin!==void 0||n!==void 0&&!(typeof n==="string"&&(P6(n)||pKt(n)))||b9(i)||wse("initiator"in i&&typeof i.initiator==="string"?i.initiator:void 0)!==void 0)}
export{v5o};
