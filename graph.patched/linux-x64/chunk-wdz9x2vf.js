// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Vsn,dhe}from"./chunk-h3pw5vwr.js";import{fbe,Hte,w5e}from"./chunk-m7hjd6ca.js";var p=["shift+up","shift+down","ctrl+="].map(fbe);function tCn(t,n){let e=Hte(t,"Chat",n),o=e.at(-1)??null,s=Vsn()??"",r=dhe()!==null||/^(tmux|screen|ssh-session)/.test(s);if(!r&&s!=="Apple_Terminal")return o;return e.findLast((_)=>!_.some((i)=>p.some((T)=>w5e(T,i))))??(r?o:null)}var XLr="Just want the answer? Run /focus now to hide the steps along the way",fWl="Focus view is on and the steps are hidden. Run /focus to show them",pWl=10;var mWl="Want Claude to teach as it works?",hWl="config",gWl="outputStyle=explanatory",JLr=`${"Want Claude to teach as it works?"} \xB7 /${"config"} outputStyle=explanatory`;var E=/^served-tip-[a-z0-9]+(?:-[a-z0-9]+)*$/;var _Wl="served-tip-";function WEt(t){return t.length<=64&&E.test(t)}
export{tCn,XLr,fWl,pWl,mWl,hWl,gWl,JLr,_Wl,WEt};
