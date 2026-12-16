// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Sf}from"./chunk-jrabtc4a.js";import{r}from"./chunk-yqe5b9pc.js";import{lK}from"./chunk-s91452mx.js";import{uet,Ksn,gRt,aQ}from"./chunk-h3pw5vwr.js";import{v}from"./chunk-942w3q9z.js";function Eql(t){return kFr(t)&&!n()&&Reo()}function IZt(t){return kFr(t)&&(n()||Reo())}function kFr(t){return/^https?:\/\//i.test(t)&&!lK.test(t)}var p=/^https?:\/\/[^/?#@%\\\u3002\uff0e\uff61]+(?:[/?#][^\\]*)?$/i,c=/^file:\/\/\/(?!.*%(?:2[fF]|5[cC]))[^?#]*(?:#L\d+(?:-L?\d+)?)?$/,f=/:\d+(?:-\d+)?(?:#|$)/;function vql(t){return!Ksn()||p.test(t)||c.test(t)&&!f.test(t)&&!gRt()}function n(){return Sf()!==null||r.CLAUDE_CODE_SESSION_KIND==="bg"}function Reo(){if(n()){let i=Sf();return i?.mayWriteHyperlinks??i?.hyperlinks??!1}let t=uet();if(t!==void 0)return t;let e=r.TERM??"",o=e==="dumb"||e===""&&v()!=="windows",s=Boolean(r.STY)||e.startsWith("screen")&&!r.TMUX;return process.stdout.isTTY===!0&&!o&&!s&&!aQ()}
export{Eql,IZt,kFr,vql,Reo};
