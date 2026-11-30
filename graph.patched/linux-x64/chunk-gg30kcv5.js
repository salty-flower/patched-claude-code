// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ld}from"./chunk-chxe00ea.js";var HU=8;function tdo(e,n){let o=[],t="",r=0;for(let u of e){let s=l(u);if(r+s>n&&t!=="")o.push(t),t="",r=0;t+=u,r+=s}return o.push(t),o}function aEi(e,n){let o=[],t="",r=0;for(let{segment:u}of ld().segment(e)){let s=0;for(let c of u)s+=l(c);if(s>n){for(let c of tdo(t+u,n))o.push(c);t=o.pop()??"",r=b9e(t);continue}if(r+s>n&&t!=="")o.push(t),t="",r=0;t+=u,r+=s}return o.push(t),o}function l(e){return e.length===1&&e<"\x80"?1:2}function b9e(e){let n=0;for(let o of e)n+=l(o);return n}
export{HU,tdo,aEi,b9e};
