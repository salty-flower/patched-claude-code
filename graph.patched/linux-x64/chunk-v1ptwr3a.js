// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Fe}from"./chunk-1vd5sbwa.js";import{xt}from"./chunk-s91452mx.js";import{T9t,se}from"./chunk-kyrwpaz1.js";import{Zb}from"./chunk-w3qzh7b4.js";import{yw}from"./chunk-r5xvwth7.js";import{Ssn}from"./chunk-0fvszjdy.js";import{I4}from"./chunk-prb1zh9v.js";import{hr}from"./chunk-s0bvvp55.js";function p(){let t=yw("app:toggleTranscript","Global","ctrl+o");return Fe.dim(`(${t} to expand)`)}var m=3,u=10,g=/\x1b(?:\[[0-?]*[ -/]*|[ -/]+)?$/;function d(t){return(I4()?Ssn(t):t).split(`
`)}function E(t,s){let r=d(t),n=[];for(let e of r){let a=se(e);if(a<=s)n.push(e.trimEnd());else{let l=0;while(l<a){let c=T9t(e,l,l+s);n.push(c.trimEnd()),l+=s}}}let o=n.length-m;if(o===1)return{aboveTheFold:n.slice(0,m+1).join(`
`).trimEnd(),remainingLines:0};return{aboveTheFold:n.slice(0,m).join(`
`).trimEnd(),remainingLines:Math.max(0,o)}}function Nxa(t,s,r=!1){let n=t.trimEnd();if(!n)return"";let o=Math.max(s-u,10),e=m*o*4,a=n.length>e,l=a?n.slice(0,e).replace(g,""):n,{aboveTheFold:c,remainingLines:i}=E(l,o),f=i;if(a){let h=Math.max(xt(n,`
`)+1,Math.ceil(hr(n).length/o));f=Math.max(1,i,h-m)}return[c,f>0?Fe.dim(Zb(f)+(r?"":` ${p()}`)):""].filter(Boolean).join(`
`)}function usn(t,s){if(typeof t!=="string")return!1;let r=t.trimEnd(),n=0,o=0;for(let i=0;i<=m;i++){if(n=r.indexOf(`
`,n),n===-1)break;o++,n++}if(n!==-1&&n<r.length)return!0;if(s===void 0)return!1;let e=Math.max(s-u,10),a=m+1,l=m*e*4;if(r.length>l)return!0;if(o===0&&!I4()){let i=a*e;if(r.length<=i)return!1;return se(r)>i}let c=0;for(let i of d(r))if(c+=Math.max(1,Math.ceil(se(i)/e)),c>a)return!0;return!1}
export{Nxa,usn};
