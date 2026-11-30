// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Qnt,xh,_w,mDe}from"./chunk-93f0qkkf.js";import{ale}from"./chunk-sce53tyz.js";var o=2000;async function dtr(e){if(e.pidSpace!==ale())return!1;return xh(e.pid)||await Qnt(e.pid)||(e.procStart!==void 0?await _w(e.pid,e.procStart)===!1:(await mDe(e.pid)??0)>e.claimedAt+o)}
export{dtr};
