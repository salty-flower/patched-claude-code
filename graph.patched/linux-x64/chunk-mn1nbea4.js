// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Hnt,Ch,hw,oLe}from"./chunk-3gcbfy7q.js";import{Yae}from"./chunk-aw2t4wr9.js";var o=2000;async function Ceo(e){if(e.pidSpace!==Yae())return!1;return Ch(e.pid)||await Hnt(e.pid)||(e.procStart!==void 0?await hw(e.pid,e.procStart)===!1:(await oLe(e.pid)??0)>e.claimedAt+o)}
export{Ceo};
