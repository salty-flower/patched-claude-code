// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{rwn}from"./chunk-01j3g97h.js";import{randomBytes as o}from"crypto";import{hostname as s}from"os";var i=/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/,a=/^[A-Za-z]{1,64}$/,c=/^([A-Za-z0-9][A-Za-z0-9._-]{0,63})\/([A-Za-z]{1,64})\/\d{1,4}$/,m=8,d=64,I=9999,r={hostname:s,randomHex:(t)=>o(t).toString("hex")};function cNa(t=r){return`dev-${t.randomHex(m)}`}function EPn(t=r){let[e=""]=t.hostname().split(".");return rwn(e,d)}function uNa(t,e,n){if(!i.test(t)||!a.test(e)||!Number.isInteger(n)||n<0||n>I)throw Error("cannot form a device hook id from these inputs");return`${t}/${e}/${n}`}function m9e(t){let e=c.exec(t);return e?.[1]!==void 0&&e[2]!==void 0?{instanceId:e[1],event:e[2]}:null}
export{cNa,EPn,uNa,m9e};
