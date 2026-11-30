// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{aR}from"./chunk-xv20h9sv.js";import{H_}from"./chunk-bqhgd24a.js";import{us}from"./chunk-g1px2jh4.js";function nrn(s){return s.type==="assistant"&&s.message.model!==us&&s.isMeta!==!0&&s.isVirtual!==!0&&!aR(s)}function HQr(s,t){let e=s.supersedesUuids;if(e===void 0||e.length===0)return!1;if(e.includes(t.uuid))return!0;return H_([t]).some((i)=>e.includes(i.uuid))}
export{nrn,HQr};
