// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{be}from"./chunk-wkjwe08f.js";import{NBo,ya,or}from"./chunk-6bm6jz2w.js";var r=86400000,n=3*r;function J3r(){if(be()!=="firstParty"||!ya())return null;let e=or();if(!e?.refreshToken||!NBo(e.refreshTokenExpiresAt))return null;let t=e.refreshTokenExpiresAt;if(typeof e.expiresAt==="number"&&e.expiresAt>t+n)return null;return new Date(t)}function tOn(){let e=J3r();if(e===null)return null;let t=e.getTime()-Date.now();if(t>n||t<=0)return null;return{daysLeft:Math.ceil(t/r)}}
export{J3r,tOn};
