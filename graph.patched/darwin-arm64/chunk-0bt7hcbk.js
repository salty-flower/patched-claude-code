// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{pEe,e_,xw,C6e}from"./chunk-p19c33ra.js";import{$Z}from"./chunk-6ygaszbn.js";var o=2000;async function u$r(e){if(e.pidSpace!==$Z())return!1;return e_(e.pid)||await pEe(e.pid)||(e.procStart!==void 0?await xw(e.pid,e.procStart)===!1:(await C6e(e.pid)??0)>e.claimedAt+o)}
export{u$r};
