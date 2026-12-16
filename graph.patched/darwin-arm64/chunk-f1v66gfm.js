// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{t}from"./chunk-nr4akrds.js";import{D}from"./chunk-pr6csj8w.js";var f=new Set([1]),h=new Set(["plugin"]),C=/^[ \t]*<claude-code-hint(?=[ \t])(?:[ \t]+(?:v|type|value)=(?:"[\w.@:/-]*"|[\w.@:-]+)){0,3}[ \t]*\/>[ \t]*$/,m=1024,H=/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}@[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/,T=/(\w+)=(?:"([^"]*)"|([^\s/>]+))/g,c="<claude-code-hint";function G7o(n,e){if(!n.includes(c))return{hints:[],stripped:n};let i=w(e),d=[],r=u(n,(p)=>{let s=_(p),l=Number(s.v),{type:o,value:g}=s;if(!f.has(l)){t(`[claudeCodeHints] dropped hint with unsupported v=${s.v}`);return}if(!o||!h.has(o)){t(`[claudeCodeHints] dropped hint with unsupported type=${o}`);return}if(!g){t("[claudeCodeHints] dropped hint with empty value");return}if(o==="plugin"&&!H.test(g)){t("[claudeCodeHints] dropped plugin hint whose value is not name@marketplace");return}d.push({v:l,type:o,value:g,sourceCommand:i})}),a=d.length>0||r!==n?r.replace(/\n{3,}/g,`

`):r;return{hints:d,stripped:a}}function T0n(n){if(!n.includes(c))return n;return u(n).replace(/\n{3,}/g,`

`)}function PJr(n){if(n.length>m||!n.includes(c))return!1;return C.test(n)}function Apt(n){if(!n.includes(c))return n;return n.split(`
`).filter((e)=>!PJr(e.trim())).join(`
`)}function u(n,e){let i="",d=0,r=n.indexOf(c);while(r!==-1){let a=n.lastIndexOf(`
`,r)+1,p=n.indexOf(`
`,r),s=p===-1?n.length:p,l=n.slice(a,s),o=l.trim();if(PJr(o)&&/^[\t\r -~]*$/.test(l))i+=n.slice(d,a),d=n[s-1]==="\r"?s-1:s,e?.(o.slice(c.length+1,-2));r=n.indexOf(c,s)}return i+n.slice(d)}function _(n){let e={};for(let i of n.matchAll(T))e[D(i,1)]=i[2]??i[3]??"";return e}function w(n){let e=n.trim(),i=e.search(/\s/);return i===-1?e:e.slice(0,i)}
export{G7o,T0n,PJr,Apt};
