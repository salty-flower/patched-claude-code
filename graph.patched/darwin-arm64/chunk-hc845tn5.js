// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{fh}from"./chunk-0tke9r7c.js";import{jo}from"./chunk-02ze3bky.js";var Mwt={asks:void 0,isAsking:!1,readAs:void 0,told:void 0};function MYe(){let e=Mwt;if(e.isAsking)return e.readAs??=fh(),e.readAs;let n=fh();if(e.asks!==void 0){e.isAsking=!0;try{n=e.asks()}finally{e.isAsking=!1}}let s=e.readAs!==void 0&&e.readAs!==n;if(e.readAs=n,s)jo().invalidatePolicyLayer();return n}
export{Mwt,MYe};
