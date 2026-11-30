// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{M5e,hz}from"./chunk-bhankhfx.js";import{s}from"./chunk-e49737k9.js";import{hh}from"./chunk-fa9bfc1w.js";function V9(){return s.CLAUDE_CODE_REMOTE_SESSION_ORIGIN==="review"}function TH(){return hh()&&V9()}function uva(){return TH()?["CLAUDE_CODE_SESSION_ACCESS_TOKEN","CLAUDE_SESSION_INGRESS_TOKEN_FILE"]:[]}function Aod(r,e){if(!TH())return!1;if(r==="CLAUDE_CODE_SESSION_ACCESS_TOKEN"){if(e!=="")M5e(e);return!0}if(r==="CLAUDE_CODE_OAUTH_TOKEN"){if(e!=="")hz(e);return!0}return!1}
export{V9,TH,uva,Aod};
