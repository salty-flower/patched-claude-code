// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{cR}from"./chunk-2zpkqm46.js";import{F_}from"./chunk-yc52gktf.js";import{us}from"./chunk-2njvf01r.js";function Eon(s){return s.type==="assistant"&&s.message.model!==us&&s.isMeta!==!0&&s.isVirtual!==!0&&!cR(s)}function PZo(s,t){let e=s.supersedesUuids;if(e===void 0||e.length===0)return!1;if(e.includes(t.uuid))return!0;return F_([t]).some((i)=>e.includes(i.uuid))}
export{Eon,PZo};
