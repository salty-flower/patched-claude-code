// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{fY}from"./chunk-xv20h9sv.js";import{IBe}from"./chunk-vsv2t7a9.js";import{EK,MVt}from"./chunk-map6djmy.js";import{ase}from"./chunk-bqhgd24a.js";function x5r(i){let n="client_platform"in i?i.client_platform:void 0;return!(IBe("origin"in i?i.origin:void 0,"isSynthetic"in i&&Boolean(i.isSynthetic))||("is_meta"in i)&&i.is_meta===!0||("seeded_summon"in i)&&i.seeded_summon===!0||("client_composed"in i)&&i.client_composed===!0||("inbound_origin"in i)&&i.inbound_origin!==void 0||n!==void 0&&!(typeof n==="string"&&(EK(n)||MVt(n)))||fY(i)||ase("initiator"in i&&typeof i.initiator==="string"?i.initiator:void 0)!==void 0)}
export{x5r};
