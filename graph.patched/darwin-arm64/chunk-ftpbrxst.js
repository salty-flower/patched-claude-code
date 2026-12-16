// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ae}from"./chunk-n9rrw51h.js";import{iks,ka,po}from"./chunk-zcwbv349.js";var r=86400000,n=3*r;function Vxr(){if(Ae()!=="firstParty"||!ka())return null;let e=po();if(!e?.refreshToken||!iks(e.refreshTokenExpiresAt))return null;let t=e.refreshTokenExpiresAt;if(typeof e.expiresAt==="number"&&e.expiresAt>t+n)return null;return new Date(t)}function MXn(){let e=Vxr();if(e===null)return null;let t=e.getTime()-Date.now();if(t>n||t<=0)return null;return{daysLeft:Math.ceil(t/r)}}
export{Vxr,MXn};
