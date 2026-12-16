// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{dh}from"./chunk-e87mrgwm.js";import{Wo}from"./chunk-mr13p2gx.js";var mwt={asks:void 0,isAsking:!1,readAs:void 0,told:void 0};function E7e(){let e=mwt;if(e.isAsking)return e.readAs??=dh(),e.readAs;let n=dh();if(e.asks!==void 0){e.isAsking=!0;try{n=e.asks()}finally{e.isAsking=!1}}let s=e.readAs!==void 0&&e.readAs!==n;if(e.readAs=n,s)Wo().invalidatePolicyLayer();return n}
export{mwt,E7e};
