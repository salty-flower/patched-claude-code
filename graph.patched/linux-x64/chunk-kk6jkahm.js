// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Qe}from"./chunk-ep78artf.js";function zTo(e){if(typeof e!=="string")return;let n=Qe(e,";").trim();return n.length<=100&&/^[\w.+-]+\/[\w.+-]+$/.test(n)?n:void 0}
export{zTo};
