// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{d,b}from"./chunk-8wjf2a0h.js";import{t}from"./chunk-625sh1p3.js";var s=new Set(["EIO","ENOTTY","EBADF"]);function QT(e,n){if(!("setRawMode"in e)||typeof e.setRawMode!=="function")return;try{e.setRawMode(n)}catch(o){let r=d(o),a=b(o);if(r.includes("setRawMode failed")||s.has(a??"")){t(`setRawMode(${n}) failed on revoked tty: ${r}`);return}throw o}}
export{QT};
