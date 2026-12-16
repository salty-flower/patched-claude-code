// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{OJ,qk}from"./chunk-yfcc62f8.js";import{Be}from"./chunk-9vf5ftvd.js";var o=["disable","enable","install","list","marketplace","uninstall","update"],i=new Map([["auth",!0],["edit-chrome-settings",!0],["edit-hook",!0],["edit-memory-settings",!0],["edit-permission-rules",!0],["edit-sandbox-settings",!0],["mcp",["add","add-json","get","list","login","logout","remove"]],["plugin",o],["plugins",o],["sandbox",!0],["update",!0],["upgrade",!0],["workspace-trust",!0]]),a=new Set(["--managed-settings","--setting-sources","--settings"]);function A2i(e){if(qk("-p",e)||qk("--print",e))return!1;let t=0;while(a.has(Be(e[t]??"","=")))t=OJ(e,t)+1;let[n="",r=""]=e.slice(t);if(n==="--help"||n==="-h")return!0;if(n==="agents")return r==="--json";let s=i.get(n);return s===!0||s?.includes(r)===!0}
export{A2i};
