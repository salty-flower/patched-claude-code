// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{w3e,l2}from"./chunk-kpsx6rkm.js";import{s}from"./chunk-xc5r471z.js";import{Um}from"./chunk-r1abt1gf.js";function NY(){return s.CLAUDE_CODE_REMOTE_SESSION_ORIGIN==="review"}function vD(){return Um()&&NY()}function Ska(){return vD()?["CLAUDE_CODE_SESSION_ACCESS_TOKEN","CLAUDE_SESSION_INGRESS_TOKEN_FILE"]:[]}function ftd(r,e){if(!vD())return!1;if(r==="CLAUDE_CODE_SESSION_ACCESS_TOKEN"){if(e!=="")w3e(e);return!0}if(r==="CLAUDE_CODE_OAUTH_TOKEN"){if(e!=="")l2(e);return!0}return!1}
export{NY,vD,Ska,ftd};
