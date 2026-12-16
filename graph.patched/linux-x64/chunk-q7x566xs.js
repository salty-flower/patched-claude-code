// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{pe,Fat}from"./chunk-jrabtc4a.js";import{Qn}from"./chunk-fb4rf69h.js";import{r}from"./chunk-yqe5b9pc.js";import{Fr}from"./chunk-e87mrgwm.js";import{$Pt,Mmi}from"./chunk-b8fjhkvc.js";import{bw,iC,bwi}from"./chunk-xjejswn6.js";import{v}from"./chunk-942w3q9z.js";function dzt(){if(v()==="macos")return!0;return!1}var aL=()=>o()&&!iC(),o=()=>!pe()&&!r.CLAUDE_CODE_REMOTE&&$Pt(),WXr=()=>(o()?Qn().namesKeptInChild:[]).filter((e)=>e!=="cc-plugin-keep-awake"||dzt()).map((e)=>({name:e,manifest:{name:e},path:Fr,source:`${e}@${Fr}`,repository:`${e}@${Fr}`,enabled:Mmi(`${e}@${Fr}`)})),GXr=()=>aL()||pe()&&bw()===void 0&&Fat()===void 0&&!iC()&&!r.CLAUDE_JOB_DIR&&!r.CLAUDE_CODE_EVAL_CONFINED&&$Pt()&&(!r.CLAUDE_CODE_REMOTE||bwi());export{dzt,aL,WXr,GXr};
