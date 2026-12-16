// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ee}from"./chunk-n4mqz0z6.js";import{Mws,ba,fo}from"./chunk-v1kyay09.js";var r=86400000,n=3*r;function Mxr(){if(Ee()!=="firstParty"||!ba())return null;let e=fo();if(!e?.refreshToken||!Mws(e.refreshTokenExpiresAt))return null;let t=e.refreshTokenExpiresAt;if(typeof e.expiresAt==="number"&&e.expiresAt>t+n)return null;return new Date(t)}function q7n(){let e=Mxr();if(e===null)return null;let t=e.getTime()-Date.now();if(t>n||t<=0)return null;return{daysLeft:Math.ceil(t/r)}}
export{Mxr,q7n};
