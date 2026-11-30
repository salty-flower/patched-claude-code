// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{C}from"./chunk-qg37gakr.js";import{PR}from"./chunk-6j3wt2wk.js";import{Sm}from"./chunk-scg7n2rz.js";import{W}from"./chunk-acvdgrxm.js";class s{closes=void 0}var l=new W(()=>new s);function Cnr(e,n,{isSameLaunch:t}){}function Anr(){if(C()!=="windows"||!process.stdin.isTTY)return;try{process.stdin.setRawMode(!0),process.stdin.setRawMode(!1)}catch{}}function Rnr(e){{let n=(o)=>o.toUpperCase()===PR;for(let o of Object.keys(e).filter(n))delete e[o];let t=Sm();for(let o of Object.keys(t).filter(n))e[o]=t[o]}}
export{Cnr,Anr,Rnr};
