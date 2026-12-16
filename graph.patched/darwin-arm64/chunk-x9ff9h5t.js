// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{xin,whe}from"./chunk-pgbkenz6.js";import{ube,Wte,_qe}from"./chunk-yr0ce8s4.js";var p=["shift+up","shift+down","ctrl+="].map(ube);function Tvn(t,n){let e=Wte(t,"Chat",n),o=e.at(-1)??null,s=xin()??"",r=whe()!==null||/^(tmux|screen|ssh-session)/.test(s);if(!r&&s!=="Apple_Terminal")return o;return e.findLast((_)=>!_.some((i)=>p.some((T)=>_qe(T,i))))??(r?o:null)}var n0r="Just want the answer? Run /focus now to hide the steps along the way",xGl="Focus view is on and the steps are hidden. Run /focus to show them",OGl=10;var IGl="Want Claude to teach as it works?",PGl="config",LGl="outputStyle=explanatory",o0r=`${"Want Claude to teach as it works?"} \xB7 /${"config"} outputStyle=explanatory`;var E=/^served-tip-[a-z0-9]+(?:-[a-z0-9]+)*$/;var MGl="served-tip-";function aEt(t){return t.length<=64&&E.test(t)}
export{Tvn,n0r,xGl,OGl,IGl,PGl,LGl,o0r,MGl,aEt};
