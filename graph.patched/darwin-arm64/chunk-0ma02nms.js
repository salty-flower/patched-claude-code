// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Re}from"./chunk-3d163xan.js";import{At}from"./chunk-rtrpjy8e.js";import{R0t,oe}from"./chunk-480y177d.js";import{US}from"./chunk-0dhtd7pr.js";import{ty}from"./chunk-6vejwn2t.js";import{o5,ozt}from"./chunk-ffz2tg5f.js";import{qo}from"./chunk-3nd5efcd.js";function p(){let t=ty("app:toggleTranscript","Global","ctrl+o");return Re.dim(`(${t} to expand)`)}var l=3,u=10;function d(t){return(o5()?ozt(t):t).split(`
`)}function g(t,s){let r=d(t),n=[];for(let e of r){let a=oe(e);if(a<=s)n.push(e.trimEnd());else{let m=0;while(m<a){let c=R0t(e,m,m+s);n.push(c.trimEnd()),m+=s}}}let o=n.length-l;if(o===1)return{aboveTheFold:n.slice(0,l+1).join(`
`).trimEnd(),remainingLines:0};return{aboveTheFold:n.slice(0,l).join(`
`).trimEnd(),remainingLines:Math.max(0,o)}}function TNi(t,s,r=!1){let n=t.trimEnd();if(!n)return"";let o=Math.max(s-u,10),e=l*o*4,a=n.length>e,m=a?n.slice(0,e):n,{aboveTheFold:c,remainingLines:i}=g(m,o),f=i;if(a){let h=Math.max(At(n,`
`)+1,Math.ceil(qo(n).length/o));f=Math.max(1,i,h-l)}return[c,f>0?Re.dim(US(f)+(r?"":` ${p()}`)):""].filter(Boolean).join(`
`)}function n5(t,s){if(typeof t!=="string")return!1;let r=t.trimEnd(),n=0,o=0;for(let i=0;i<=l;i++){if(n=r.indexOf(`
`,n),n===-1)break;o++,n++}if(n!==-1&&n<r.length)return!0;if(s===void 0)return!1;let e=Math.max(s-u,10),a=l+1,m=l*e*4;if(r.length>m)return!0;if(o===0&&!o5()){let i=a*e;if(r.length<=i)return!1;return oe(r)>i}let c=0;for(let i of d(r))if(c+=Math.max(1,Math.ceil(oe(i)/e)),c>a)return!0;return!1}
export{TNi,n5};
