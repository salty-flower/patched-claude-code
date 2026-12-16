// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{tve,Qg,Aw,p2e}from"./chunk-7ryvmwr7.js";import{PZ}from"./chunk-bfk0m68h.js";var o=2000;async function ZFr(e){if(e.pidSpace!==PZ())return!1;return Qg(e.pid)||await tve(e.pid)||(e.procStart!==void 0?await Aw(e.pid,e.procStart)===!1:(await p2e(e.pid)??0)>e.claimedAt+o)}
export{ZFr};
