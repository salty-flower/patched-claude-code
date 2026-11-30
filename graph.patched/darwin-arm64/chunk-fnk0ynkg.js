// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{be}from"./chunk-mv82w4aa.js";import{GBr,ya,so}from"./chunk-0sar3p2s.js";var r=86400000,n=3*r;function q9o(){if(be()!=="firstParty"||!ya())return null;let e=so();if(!e?.refreshToken||!GBr(e.refreshTokenExpiresAt))return null;let t=e.refreshTokenExpiresAt;if(typeof e.expiresAt==="number"&&e.expiresAt>t+n)return null;return new Date(t)}function OPn(){let e=q9o();if(e===null)return null;let t=e.getTime()-Date.now();if(t>n||t<=0)return null;return{daysLeft:Math.ceil(t/r)}}
export{q9o,OPn};
