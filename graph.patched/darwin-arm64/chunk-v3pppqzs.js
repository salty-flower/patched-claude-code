// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ft}from"./chunk-f7mq22yc.js";import{k,yn}from"./chunk-gxs6n6hw.js";import{rt}from"./chunk-gjwxd6ta.js";import{pr,gr}from"./chunk-fq96j556.js";import{Bse}from"./chunk-q780kxeh.js";import{gt,yt,S}from"./chunk-zcwbv349.js";import{r}from"./chunk-3sgya0kt.js";import{ne}from"./chunk-nr4akrds.js";import{l}from"./chunk-8b9dd5cn.js";import{s7e,kil}from"./chunk-9kekh9m1.js";import{Da,yyn,sDt,iDt}from"./chunk-qtezsymf.js";import{Ic}from"./chunk-mqng47kt.js";import{tL,uDe}from"./chunk-g4davh29.js";import{Xv}from"./chunk-z4z09w0f.js";import{Fxn}from"./chunk-c9xexp8a.js";import{FA}from"./chunk-6ha5x072.js";import{pa}from"./chunk-d5f9dkqa.js";import{rX}from"./chunk-pdgrsqyx.js";import{ys}from"./chunk-n8wmnt6j.js";import{Vt}from"./chunk-mzagynaj.js";import{join as I}from"path";var y=Vt("./loopAutonomousPreamble-07qcyhv4.md.embedded.txt");var b=Vt("./loopAutonomousPreamblePersistent-3zqtkrvg.md.embedded.txt");function c(){if(r.CLAUDE_CODE_LOOP_PERSISTENT)return!0;return S("tengu_kairos_loop_persistent",!1)}function YJl(){let e=c()?b:y,t=Fxn({forCloudSession:Boolean(r.CLAUDE_CODE_REMOTE)});return t?`${e.trimEnd()}

${t}
`:e}function XJl(){l("tengu_kairos_loop_persistent_activated",{variant:c()})}function a(e=!1){if(!uDe())return"";let o=!e&&c()?"newly blocked on a decision you won't make alone, you're ending the loop":"newly blocked on a decision you won't make alone, third straight tick with nothing to do, you're ending the loop";return`

Use ${tL} when the loop can't move further without the user, or when something landed that they'd want to act on now: ${o}, or a major update arrived (CI went red, a review changes the plan). Progress you made yourself isn't a trigger \u2014 the transcript covers that. One ping per state, not per tick.`}function L(){return`# Autonomous loop tick

Run the autonomous check using the loop instructions established earlier in this conversation. If you cannot find them, treat this as a no-op tick. The recurring cron will fire the next tick automatically \u2014 do not call ${Da} from this tick.${a()}`}function d(){let e=gt(),t=rX(yt(e),e),o=Xv(),n=o?`send a brief status update for this tick via ${Ic}`:"write a brief status update for this tick",i=t?`Immediately before re-arming, ${n}.`:`After re-arming, ${n}.`;return`

If a ${ys} is armed (check ${FA}), keep \`delaySeconds\` at 1200\u20131800s \u2014 the ${ys} is the wake signal and this is only the fallback heartbeat. If you were woken by a \`<task-notification>\`, handle the event before deciding whether to re-arm. ${i} ${iDt({preArmStatus:t,briefMode:o})} To stop the loop, call ${Da} with \`stop: true\` and ${pa} the monitor (use ${FA} to find its task ID if no longer in context).`}function R(){return`# Autonomous loop tick (dynamic pacing)

Run the autonomous check using the loop instructions established earlier in this conversation. If you cannot find them, treat this as a no-op tick.

You scheduled this tick via the ${Da} tool (not a recurring cron). To keep the loop alive, call ${Da} again this turn with \`prompt\` set to the literal sentinel \`${sDt}\` and \`noop\` set to \`true\` if this tick changed nothing (or \`false\` if it did) \u2014 otherwise the loop ends after this tick.${d()}${a()}`}function g(e){return e===yyn||e===sDt}function P(e,t){if(!g(t))return null;XJl();let o=t===sDt?R():L();if(e.autonomousPreambleDelivered||e.lastLoopFileDelivered!==null)return o;return e.autonomousPreambleDelivered=!0,`${YJl()}

---

${o}`}var w="__autonomous_preamble__",tSc="<<loop.md>>",Jqs="<<loop.md-dynamic>>";function C(){return`# /loop tick \u2014 loop.md tasks

Work the tasks from the loop.md contents established earlier in this conversation. If you cannot find them, treat this as a no-op tick. The recurring cron will fire the next tick automatically \u2014 do not call ${Da} from this tick.${a(!0)}`}function x(){return`# /loop tick \u2014 loop.md tasks (dynamic pacing)

Work the tasks from the loop.md contents established earlier in this conversation. If you cannot find them, treat this as a no-op tick.

You scheduled this tick via the ${Da} tool (not a recurring cron). To keep the loop alive, call ${Da} again this turn with \`prompt\` set to the literal sentinel \`${Jqs}\` and \`noop\` set to \`true\` if this tick changed nothing (or \`false\` if it did) \u2014 otherwise the loop ends after this tick.${d()}${a(!0)}`}function M(){return`# /loop tick \u2014 loop.md absent (dynamic pacing)

loop.md is not currently present. Run the autonomous check using the loop instructions established earlier in this conversation.

You scheduled this tick via the ${Da} tool (not a recurring cron). To keep the loop alive \u2014 and to pick up loop.md if it is recreated \u2014 call ${Da} again this turn with \`prompt\` set to the literal sentinel \`${Jqs}\` and \`noop\` set to \`true\` if this tick changed nothing (or \`false\` if it did) \u2014 otherwise the loop ends after this tick.${d()}${a()}`}var s=25000,m=(s+1)*3;function N(e,t){if(e.length<=s&&!t)return e;let o=e.lastIndexOf(`
`,s);return`${e.slice(0,o>0?o:s)}

> WARNING: loop.md was truncated to ${s} bytes. Keep the task list concise.`}function D(){return v(_())??v(T())}function _(){return I(gr()??pr(),".claude","loop.md")}function T(){return I(rt(),"loop.md")}function v(e){let t;try{let o=ne();t=kil(o,e,Number.POSITIVE_INFINITY).verdict==="read"?o.readSync(e,{length:m}).buffer.toString("utf8"):null}catch(o){return A(o)}return t===null?null:f(e,t)}async function u(e){let t;try{let o=ne(),{verdict:n}=await s7e(o,e,Number.POSITIVE_INFINITY);t=n==="read"?(await o.readFileBytes(e,m)).toString("utf8"):null}catch(o){return A(o)}return t===null?null:f(e,t)}function A(e){if(yn(e)||k(e)==="EISDIR")return null;throw e}function f(e,t){let o=t.trim();if(o.length===0)return null;let n=Buffer.byteLength(t)>=m;return{path:e,content:N(o,n)}}async function nSc(e){let t=await u(_());if(t)return t;let o=T();if(!e)return u(o);let n=await e.read([ft.state("loop-file")]);if(!n.ok)return u(o);let i=n.value.items[0];if(!i.found)return null;return f(o,Buffer.from(i.value.buffer,i.value.byteOffset,i.value.byteLength).toString("utf-8"))}function h(e){return e===tSc||e===Jqs}function q(e,t){if(!h(t))return null;return O(e,t,D())}async function j(e,t,o){if(!h(t))return null;return O(e,t,await nSc(o))}function O(e,t,o){let n=t===Jqs;if(o){let p=n?x():C();if(e.lastLoopFileDelivered===o.content)return p;return e.lastLoopFileDelivered=o.content,`# /loop tick \u2014 tasks from ${o.path}

The user configured a loop-tasks file. Work through the tasks defined below; these are the instructions for this tick and every subsequent tick (the reminder on later fires refers back to this message).

---

${o.content}

---

${p}`}XJl();let i=n?M():L();if(e.lastLoopFileDelivered===w||e.autonomousPreambleDelivered)return i;return e.lastLoopFileDelivered=w,e.autonomousPreambleDelivered=!0,`${YJl()}

---

${i}`}function oSc(e){return g(e)||h(e)}function zIc(e){return oSc(e)?"for_model":"as_scheduled"}function g6o(e){if(h(e))return"/loop (loop.md)";return g(e)?"/loop":Bse(e)}function VIc(e,t){return P(e,t)??q(e,t)??t}async function KIc(e,t,o){return P(e,t)??await j(e,t,o)??t}
export{YJl,XJl,tSc,Jqs,nSc,oSc,zIc,g6o,VIc,KIc};
