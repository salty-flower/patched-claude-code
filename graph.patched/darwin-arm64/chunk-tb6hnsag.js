// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{fn}from"./chunk-mt4e5ppy.js";import{randomBytes as r}from"crypto";var i=9,u=/^([0-9a-z]{9})-[0-9a-f]{8}$/;function nx(n){let{runIds:t,evictedRunIds:e}=fn();return t.get(n)??e.get(n)}function o(n){let t=nx(n);return t===void 0?void 0:fvo(t)}function fvo(n){let t=u.exec(n)?.[1];return t===void 0?void 0:parseInt(t,36)}function OAs(n,t=d(n)){fn().runIds.set(n,t)}function d(n){return`${Math.max(Date.now(),(o(n)??-1)+1).toString(36).padStart(i,"0")}-${r(4).toString("hex")}`}
export{nx,fvo,OAs};
