// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Qo}from"./chunk-02ze3bky.js";import{tC,$f,Om,DC,OL}from"./chunk-whq6dad7.js";function Nms(){return Qo(),y7a()}function y7a(){if(Om().settings.disableRemoteControl===!0||OL("disableRemoteControl").some((t)=>t===!0)||$f().some((t)=>t.disableRemoteControl===!0))return!0;return[...DC(),...tC("flagSettings"),...tC("userSettings")].some((t)=>{if(t.path==="")return!0;if(t.severity!=="warning")return!0;return!t.statusOnly&&t.path==="disableRemoteControl"})}
export{Nms,y7a};
