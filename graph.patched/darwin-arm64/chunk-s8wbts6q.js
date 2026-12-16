// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ax}from"./chunk-qtezsymf.js";import{E_}from"./chunk-872997pb.js";import{ss}from"./chunk-5d5z1wbq.js";function eRn(s){return s.type==="assistant"&&s.message.model!==ss&&s.isMeta!==!0&&s.isVirtual!==!0&&!ax(s)}function tFr(s,t){let e=s.supersedesUuids;if(e===void 0||e.length===0)return!1;if(e.includes(t.uuid))return!0;return E_([t]).some((i)=>e.includes(i.uuid))}
export{eRn,tFr};
