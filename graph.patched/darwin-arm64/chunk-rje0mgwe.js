// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Rp,vS,xD,Knt,vZ,x_t,Ynt,dGr,cGr}from"./chunk-vmea3pdz.js";import{Xwn}from"./chunk-me1t8ztj.js";import{cH,lj,RTn,xTn}from"./chunk-9zjcfq69.js";import{Qo}from"./chunk-1qnjh7x8.js";import{qo}from"./chunk-3nd5efcd.js";import{R}from"./chunk-hb5923nq.js";var A=[vZ,"terminal","browser"],a=/(< +(?:[Tt]ick|TICK|[Tt]erminal|TERMINAL|[Bb]rowser|BROWSER)\b(?! *[/>])|<\/?(?:Terminal|TERMINAL|Browser|BROWSER)\b)/,i=Qo(()=>[lj(R([...Knt,Rp,vS,xD,x_t,Xwn,...Ynt,...dGr]).filter((e)=>!A.includes(e))),lj(cGr,()=>""),RTn(),xTn()]),E=Qo(()=>lj(A)),s=new RegExp(`[${cH.open}]`,"iu");function C8(e){let T=(n)=>!s.test(n)?n:i().reduce((r,o)=>r.replace(o,"&lt;"),n).split(a).map((r,o)=>o%2===0?r.replace(E(),"&lt;"):r).join(""),t=T(e),_=T(qo(t));return qo(`${t}<`)===`${_}<`?t:_}
export{C8};
