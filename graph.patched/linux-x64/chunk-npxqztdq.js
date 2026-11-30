// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Cp,ES,RL,Ont,fZ,c_t,Mnt,tGo,nGo}from"./chunk-dak9ecaw.js";import{kwn}from"./chunk-jzd3zvyn.js";import{dD,tW,tTn,nTn}from"./chunk-ykmfg9y7.js";import{Jr}from"./chunk-zwa3rdhf.js";import{Vr}from"./chunk-k8atdt03.js";import{R}from"./chunk-5kq44zrd.js";var A=[fZ,"terminal","browser"],a=/(< +(?:[Tt]ick|TICK|[Tt]erminal|TERMINAL|[Bb]rowser|BROWSER)\b(?! *[/>])|<\/?(?:Terminal|TERMINAL|Browser|BROWSER)\b)/,i=Jr(()=>[tW(R([...Ont,Cp,ES,RL,c_t,kwn,...Mnt,...tGo]).filter((e)=>!A.includes(e))),tW(nGo,()=>""),tTn(),nTn()]),E=Jr(()=>tW(A)),s=new RegExp(`[${dD.open}]`,"iu");function g8(e){let T=(n)=>!s.test(n)?n:i().reduce((r,o)=>r.replace(o,"&lt;"),n).split(a).map((r,o)=>o%2===0?r.replace(E(),"&lt;"):r).join(""),t=T(e),_=T(Vr(t));return Vr(`${t}<`)===`${_}<`?t:_}
export{g8};
