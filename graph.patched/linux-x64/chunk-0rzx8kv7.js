// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{At}from"./chunk-ep78artf.js";import{Uy}from"./chunk-ahbn20h1.js";import{s9t}from"./chunk-xv20h9sv.js";import{A_}from"./chunk-6bm6jz2w.js";var sy="MEMORY.md",eV=200,zye=25000,u1s=4*zye,ght=200,n1e=4096;function _ht(t){let r=t.trim();return{trimmed:r,lineCount:At(r,`
`)+1,byteCount:r.length}}function EP(t){return t.normalize("NFC").toLowerCase()}function _ae(t){let r=t?.lastIndexOf("/")??-1;if(r<=0)return"";let n=t.slice(0,r+1);return n.split("/").some((e)=>e.startsWith("."))?"":n}var gMt="This directory already exists \u2014 write to it directly with the Write tool (do not run mkdir or check for its existence).",f1s="Both directories already exist \u2014 write to them directly with the Write tool (do not run mkdir or check for their existence).";function _z(t){let r="";for(let n of s9t(Uy(t.replace(/\r\n?|[\u2028\u2029]/g,`
`)))){let e=n.codePointAt(0),o=e!==9&&e!==10&&(e<32||e>=127&&e<=159);r+=o?"\uFFFD":n}return r}function BQ(t){return A_(c(t))}function V$o(t){return G8n(t)||/[\p{Cc}\u2028\u2029]/u.test(t)}function t$r(t){return BQ(t.replace(/[\t\n\r\u2028\u2029]/g,""))}var Csa=new Set([8204,8205,65038,65039]),i=/^[\p{Cf}\p{Co}\p{Cn}\p{Cs}\p{DI}]$/u;function G8n(t){let r=t.codePointAt(0);if(Csa.has(r)||r===9||r===10||r===13)return!1;return i.test(t)||r<32||r>=127&&r<=159}var s=/(?![\u200c\u200d\ufe0e\ufe0f])[\0-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\p{Cf}\p{Co}\p{Cn}\p{Cs}\p{DI}]/gu;function c(t){let r=t.replace(/\r\n?|[\u2028\u2029]/g,`
`).replace(s,"");return Buffer.from(r).toString()}
export{sy,eV,zye,u1s,ght,n1e,_ht,EP,_ae,gMt,f1s,_z,BQ,V$o,t$r,Csa,G8n};
