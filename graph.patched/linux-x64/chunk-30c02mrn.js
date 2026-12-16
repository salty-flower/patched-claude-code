// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{gt}from"./chunk-7tbe9gpr.js";import{cC}from"./chunk-edhd8qdb.js";import{so}from"./chunk-1d95beg5.js";var r=/^[a-zA-Z0-9_-]{1,128}$/;function dno(o){let e=so(o);return e?.toolName&&r.test(e.serverName)&&r.test(e.toolName)?{serverName:e.serverName,toolName:e.toolName}:void 0}function HWo(o){if(!gt())return;let e=dno(o);return cC()?e:void 0}
export{dno,HWo};
