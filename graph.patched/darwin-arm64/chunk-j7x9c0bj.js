// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{d8}from"./chunk-qtezsymf.js";import{T8e}from"./chunk-sb0wg4hp.js";import{yY,Azt}from"./chunk-wwqvh3ns.js";import{aY}from"./chunk-4emvr1d8.js";function GRr(i){let n="client_platform"in i?i.client_platform:void 0;return!(T8e("origin"in i?i.origin:void 0,"isSynthetic"in i&&Boolean(i.isSynthetic))||("is_meta"in i)&&i.is_meta===!0||("seeded_summon"in i)&&i.seeded_summon===!0||("client_composed"in i)&&i.client_composed===!0||("inbound_origin"in i)&&i.inbound_origin!==void 0||n!==void 0&&!(typeof n==="string"&&(yY(n)||Azt(n)))||d8(i)||aY("initiator"in i&&typeof i.initiator==="string"?i.initiator:void 0)!==void 0)}
export{GRr};
