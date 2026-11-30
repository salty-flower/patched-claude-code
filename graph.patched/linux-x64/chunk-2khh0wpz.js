// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{zZ}from"./chunk-h1tys0q3.js";import{Iwe,Zr,MJt,Bo}from"./chunk-y888aagd.js";import{Pwe}from"./chunk-hb5wfhke.js";function oSt(r){return r.replace(/:\d+$/,"")}var e="gitlab.com",n="bitbucket.org",Ytd={github:Zr,gitlab:e,bitbucket:n},o={"ssh.github.com":"github","altssh.gitlab.com":"gitlab","altssh.bitbucket.org":"bitbucket"};function vR(r){if(r=oSt(r),Bo(r))return"github";let t=MJt(r),i=o[t];if(i)return i;if(t===e)return"gitlab";if(t===n)return"bitbucket";return"other"}function eoe(r){let t=r.trim();if(Iwe(t)||zZ(t)||Pwe(t))return null;if(t.includes("://"))try{return new URL(t).hostname||null}catch{return null}return/^(?:[^@:/]+@)?([^:/]+):/.exec(t)?.[1]??null}function pKr(r){let t=/^([^@:/[\]]+)@([^@:/[\]]+):(.*)$/s.exec(r);return t?.[1]!==void 0&&t[2]!==void 0&&t[3]!==void 0&&!zZ(r)?{user:t[1],host:t[2],path:t[3]}:null}
export{oSt,Ytd,vR,eoe,pKr};
