// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ht}from"./chunk-9y2jacz4.js";import{pv}from"./chunk-tgp4zzcj.js";import{so}from"./chunk-2ka6c5j2.js";var r=/^[a-zA-Z0-9_-]{1,128}$/;function qno(o){let e=so(o);return e?.toolName&&r.test(e.serverName)&&r.test(e.toolName)?{serverName:e.serverName,toolName:e.toolName}:void 0}function D2o(o){if(!ht())return;let e=qno(o);return pv()?e:void 0}
export{qno,D2o};
