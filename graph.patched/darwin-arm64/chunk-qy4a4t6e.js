// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ree}from"./chunk-c3zv5pw1.js";import{Vwe,er,oQt,Br}from"./chunk-9kmagzgp.js";import{Gwe}from"./chunk-yspv3fad.js";function vSt(r){return r.replace(/:\d+$/,"")}var e="gitlab.com",n="bitbucket.org",lrd={github:er,gitlab:e,bitbucket:n},o={"ssh.github.com":"github","altssh.gitlab.com":"gitlab","altssh.bitbucket.org":"bitbucket"};function RR(r){if(r=vSt(r),Br(r))return"github";let t=oQt(r),i=o[t];if(i)return i;if(t===e)return"gitlab";if(t===n)return"bitbucket";return"other"}function ure(r){let t=r.trim();if(Vwe(t)||ree(t)||Gwe(t))return null;if(t.includes("://"))try{return new URL(t).hostname||null}catch{return null}return/^(?:[^@:/]+@)?([^:/]+):/.exec(t)?.[1]??null}function lVo(r){let t=/^([^@:/[\]]+)@([^@:/[\]]+):(.*)$/s.exec(r);return t?.[1]!==void 0&&t[2]!==void 0&&t[3]!==void 0&&!ree(r)?{user:t[1],host:t[2],path:t[3]}:null}
export{vSt,lrd,RR,ure,lVo};
