// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Re}from"./chunk-bpxxqpby.js";import{At}from"./chunk-ep78artf.js";import{rHt,re}from"./chunk-b4hgyr1n.js";import{$S}from"./chunk-n8aejt4a.js";import{Z_}from"./chunk-nny49fx2.js";import{X5,Pzt}from"./chunk-5tcmwj7e.js";import{Vr}from"./chunk-k8atdt03.js";function p(){let t=Z_("app:toggleTranscript","Global","ctrl+o");return Re.dim(`(${t} to expand)`)}var l=3,u=10;function d(t){return(X5()?Pzt(t):t).split(`
`)}function g(t,s){let r=d(t),n=[];for(let e of r){let a=re(e);if(a<=s)n.push(e.trimEnd());else{let m=0;while(m<a){let c=rHt(e,m,m+s);n.push(c.trimEnd()),m+=s}}}let o=n.length-l;if(o===1)return{aboveTheFold:n.slice(0,l+1).join(`
`).trimEnd(),remainingLines:0};return{aboveTheFold:n.slice(0,l).join(`
`).trimEnd(),remainingLines:Math.max(0,o)}}function v0i(t,s,r=!1){let n=t.trimEnd();if(!n)return"";let o=Math.max(s-u,10),e=l*o*4,a=n.length>e,m=a?n.slice(0,e):n,{aboveTheFold:c,remainingLines:i}=g(m,o),f=i;if(a){let h=Math.max(At(n,`
`)+1,Math.ceil(Vr(n).length/o));f=Math.max(1,i,h-l)}return[c,f>0?Re.dim($S(f)+(r?"":` ${p()}`)):""].filter(Boolean).join(`
`)}function Y5(t,s){if(typeof t!=="string")return!1;let r=t.trimEnd(),n=0,o=0;for(let i=0;i<=l;i++){if(n=r.indexOf(`
`,n),n===-1)break;o++,n++}if(n!==-1&&n<r.length)return!0;if(s===void 0)return!1;let e=Math.max(s-u,10),a=l+1,m=l*e*4;if(r.length>m)return!0;if(o===0&&!X5()){let i=a*e;if(r.length<=i)return!1;return re(r)>i}let c=0;for(let i of d(r))if(c+=Math.max(1,Math.ceil(re(i)/e)),c>a)return!0;return!1}
export{v0i,Y5};
