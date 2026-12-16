// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Yh}from"./chunk-jrabtc4a.js";import{de,sD}from"./chunk-c1yw9ee7.js";import{zr}from"./chunk-73xzgksk.js";var n="Error POSTing to endpoint: MCP server not allowed";function Zzd(t){if(!(t instanceof Error))return!1;let e=t.message.trimEnd();if(e===`Streamable HTTP error: ${n}`)return"code"in t&&t.code===403;if(e!==n)return!1;return"status"in t?t.status===403:("telemetryMessage"in t)&&typeof t.telemetryMessage==="string"&&t.telemetryMessage.startsWith("SdkHttpError ")}function SV(){return(Yh()??[]).find((t)=>t.name===zr)}function u3a(){return sD()?de().mcpEntryRowNotServed:null}function k3e(t){return u3a()===t}
export{Zzd,SV,u3a,k3e};
