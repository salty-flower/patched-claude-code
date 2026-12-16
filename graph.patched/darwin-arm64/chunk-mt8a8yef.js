// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{pe,Zat}from"./chunk-fq96j556.js";import{Qn}from"./chunk-d69ae81m.js";import{r}from"./chunk-3sgya0kt.js";import{Fr}from"./chunk-0tke9r7c.js";import{pOt,jgi}from"./chunk-rj49143t.js";import{Cw,dv,Oki}from"./chunk-k27b6jjp.js";import{E}from"./chunk-sqsdnyej.js";function WGt(){if(E()==="macos")return!0;return!1}var dM=()=>o()&&!dv(),o=()=>!pe()&&!r.CLAUDE_CODE_REMOTE&&pOt(),kQr=()=>(o()?Qn().namesKeptInChild:[]).filter((e)=>e!=="cc-plugin-keep-awake"||WGt()).map((e)=>({name:e,manifest:{name:e},path:Fr,source:`${e}@${Fr}`,repository:`${e}@${Fr}`,enabled:jgi(`${e}@${Fr}`)})),AQr=()=>dM()||pe()&&Cw()===void 0&&Zat()===void 0&&!dv()&&!r.CLAUDE_JOB_DIR&&!r.CLAUDE_CODE_EVAL_CONFINED&&pOt()&&(!r.CLAUDE_CODE_REMOTE||Oki());export{WGt,dM,kQr,AQr};
