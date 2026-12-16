// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Qo}from"./chunk-mr13p2gx.js";import{eT,Nf,Rm,NT,xD}from"./chunk-qzxj00db.js";function fps(){return Qo(),t3a()}function t3a(){if(Rm().settings.disableRemoteControl===!0||xD("disableRemoteControl").some((t)=>t===!0)||Nf().some((t)=>t.disableRemoteControl===!0))return!0;return[...NT(),...eT("flagSettings"),...eT("userSettings")].some((t)=>{if(t.path==="")return!0;if(t.severity!=="warning")return!0;return!t.statusOnly&&t.path==="disableRemoteControl"})}
export{fps,t3a};
