// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{sh}from"./chunk-fq96j556.js";import{de,lL}from"./chunk-rv7c80y7.js";import{zr}from"./chunk-fkyy2fbg.js";var n="Error POSTing to endpoint: MCP server not allowed";function V3d(t){if(!(t instanceof Error))return!1;let e=t.message.trimEnd();if(e===`Streamable HTTP error: ${n}`)return"code"in t&&t.code===403;if(e!==n)return!1;return"status"in t?t.status===403:("telemetryMessage"in t)&&typeof t.telemetryMessage==="string"&&t.telemetryMessage.startsWith("SdkHttpError ")}function RV(){return(sh()??[]).find((t)=>t.name===zr)}function nYa(){return lL()?de().mcpEntryRowNotServed:null}function U9e(t){return nYa()===t}
export{V3d,RV,nYa,U9e};
