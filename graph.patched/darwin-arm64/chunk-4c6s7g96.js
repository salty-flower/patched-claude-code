// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{lr,HO,CR}from"./chunk-gjwxd6ta.js";import{W}from"./chunk-fq96j556.js";import{os,ft}from"./chunk-f7mq22yc.js";import{t}from"./chunk-nr4akrds.js";import{uHe,Hgt}from"./chunk-n41am8nh.js";import{ae}from"./chunk-5pjvj5et.js";import{mkdir as p,writeFile as g}from"fs/promises";import{join as u,sep as w}from"path";var Yx=524288,Qus=1048576,aGd="workflow-";function nHe(r){return r.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"")||"workflow"}function cfn(){return u(Hgt(),W(),"workflows","scripts")+w}function m(r,o){return`${cfn()}${nHe(r)}-${o}.js`}function Zus(r,o,s,n){let a=cfn(),e=m(r,o),c=`${nHe(r)}-${o}.js`;return(async()=>{let l=ae()&&n?uHe(Hgt()):void 0,f=W();try{if(await p(a,{recursive:!0,mode:448}),ae()&&n&&l!==void 0&&os(c)){let i=await n.write(ft.sidecar(l,f,["workflows","scripts",c]),s,{publishDiscipline:"inPlace",mode:384});if(!i.ok)t(`Failed to persist workflow script to ${e}: ${i.error.code}`,{level:"warn"});return}await g(e,s,{encoding:"utf-8",mode:384})}catch(i){t(`Failed to persist workflow script to ${e}: ${i}`,{level:"warn"})}})(),e}function A0e(r){return r.replaceAll(`\r
`,`
`)}function lGd(r,o){return lr(r)||HO(r)||CR(r)||CR(o)?`Network (UNC, NT-namespace, or automount) paths are not allowed for workflow scriptPath: ${r}`:null}
export{Yx,Qus,aGd,nHe,cfn,Zus,A0e,lGd};
