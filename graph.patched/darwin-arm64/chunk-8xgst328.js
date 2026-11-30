// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Ph}from"./chunk-bhankhfx.js";import{re,IN}from"./chunk-j80pkvtw.js";import{_s}from"./chunk-tzv1r99n.js";var n="Error POSTing to endpoint: MCP server not allowed";function Rjl(t){if(!(t instanceof Error))return!1;let e=t.message.trimEnd();if(e===`Streamable HTTP error: ${n}`)return"code"in t&&t.code===403;if(e!==n)return!1;return"status"in t?t.status===403:("telemetryMessage"in t)&&typeof t.telemetryMessage==="string"&&t.telemetryMessage.startsWith("SdkHttpError ")}function bet(){return(Ph()??[]).find((t)=>t.name===_s)}function EZi(){return IN()?re().mcpEntryRowNotServed:null}function u1e(t){return EZi()===t}
export{Rjl,bet,EZi,u1e};
