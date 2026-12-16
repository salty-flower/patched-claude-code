// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{bf}from"./chunk-fq96j556.js";import{r}from"./chunk-3sgya0kt.js";import{mz}from"./chunk-9vf5ftvd.js";import{Eet,Hin,WRt,mQ}from"./chunk-pgbkenz6.js";import{E}from"./chunk-sqsdnyej.js";function VKl(t){return M1r(t)&&!n()&&gto()}function aen(t){return M1r(t)&&(n()||gto())}function M1r(t){return/^https?:\/\//i.test(t)&&!mz.test(t)}var p=/^https?:\/\/[^/?#@%\\\u3002\uff0e\uff61]+(?:[/?#][^\\]*)?$/i,c=/^file:\/\/\/(?!.*%(?:2[fF]|5[cC]))[^?#]*(?:#L\d+(?:-L?\d+)?)?$/,f=/:\d+(?:-\d+)?(?:#|$)/;function KKl(t){return!Hin()||p.test(t)||c.test(t)&&!f.test(t)&&!WRt()}function n(){return bf()!==null||r.CLAUDE_CODE_SESSION_KIND==="bg"}function gto(){if(n()){let i=bf();return i?.mayWriteHyperlinks??i?.hyperlinks??!1}let t=Eet();if(t!==void 0)return t;let e=r.TERM??"",o=e==="dumb"||e===""&&E()!=="windows",s=Boolean(r.STY)||e.startsWith("screen")&&!r.TMUX;return process.stdout.isTTY===!0&&!o&&!s&&!mQ()}
export{VKl,aen,M1r,KKl,gto};
