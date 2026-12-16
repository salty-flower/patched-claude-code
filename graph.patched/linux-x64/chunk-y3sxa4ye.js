// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{rP}from"./chunk-eg2mabgs.js";import{k_}from"./chunk-e7v5b1rc.js";import{ss}from"./chunk-bt9dsm2p.js";function vCn(s){return s.type==="assistant"&&s.message.model!==ss&&s.isMeta!==!0&&s.isVirtual!==!0&&!rP(s)}function UHr(s,t){let e=s.supersedesUuids;if(e===void 0||e.length===0)return!1;if(e.includes(t.uuid))return!0;return k_([t]).some((i)=>e.includes(i.uuid))}
export{vCn,UHr};
