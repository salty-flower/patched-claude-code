// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{bA}from"./chunk-23k6rn55.js";import{w,p}from"./chunk-xw6rnqhx.js";import{M,d,kz}from"./chunk-gxs6n6hw.js";import{W,we}from"./chunk-fq96j556.js";import{S,iR,Gyt,Tf,BAe,LC,Xy,Ag}from"./chunk-zcwbv349.js";import{t}from"./chunk-nr4akrds.js";import{O}from"./chunk-9vf5ftvd.js";import{l}from"./chunk-8b9dd5cn.js";import{c,m}from"./chunk-g34f0fj3.js";import{Spe}from"./chunk-p6c67wxy.js";import{sr}from"./chunk-9y2jacz4.js";import{vt}from"./chunk-whq6dad7.js";import{Pt,nt}from"./chunk-w32zmm28.js";import{_ve,GP,vlo,Pwe,$e,It,jYr}from"./chunk-872997pb.js";import{GMd,Kp}from"./chunk-pctrz0qk.js";import{Xke}from"./chunk-xcs73qwa.js";import{US,E8,e7t}from"./chunk-aey3qzqt.js";import{zy}from"./chunk-n41am8nh.js";import{USo,Lus,_0e,AK}from"./chunk-h7wxhhz9.js";import{Sls}from"./chunk-7y9mcy04.js";import{ZDr,e0r,qjs,Yjs,Xjs,iEt,Jjs}from"./chunk-zvdqak1h.js";import{cRn,N3l,uRn,F3l}from"./chunk-evcv72ah.js";import{jR,bk}from"./chunk-dy4fbays.js";import{ec}from"./chunk-v8g81cg2.js";import{gke,bIt}from"./chunk-cwr9hgdk.js";import{hot}from"./chunk-hhzayt8a.js";import{j}from"./chunk-q3r3pmdc.js";function oe(){return S("tengu_onyx_plover",null)}function d$o(){let e=oe();return e?.enabled===!0||e?.available===!0}function mvn(){if(!d$o())return!1;let e=vt().autoDreamEnabled;if(e!==void 0)return e;return oe()?.enabled===!0}class re{runner=null}var X=new j(()=>new re);var fe="## Team memory (`team/` subdirectory)\n\nThe `team/` subdirectory holds memories shared across everyone working in this repo. Other teammates' Claude sessions write here too \u2014 treat it differently from your personal files:\n\n- **Phase 1:** `ls team/` and skim it alongside your personal files. A teammate may have already captured something you'd otherwise duplicate.\n- **Phase 3:** Merge near-duplicates *within* `team/` the same way you would personal memories. If a personal memory restates a team memory, delete the personal one.\n- **Phase 4 \u2014 be conservative pruning `team/`:**\n  - DO delete or fix a team memory that is clearly contradicted by the current code, or that a newer team memory marks as superseded.\n  - DO NOT delete a team memory just because you don't recognize it or it isn't relevant to *your* recent sessions \u2014 a teammate may rely on it.\n  - When unsure, leave it. A stale team memory costs little; deleting a teammate's load-bearing note costs a lot.\n\nDo not promote personal memories into `team/` during a dream \u2014 that's a deliberate choice the user makes via `/remember`, not something to do reflexively.",pe=`### Reconcile memories against CLAUDE.md

Project CLAUDE.md instructions are loaded in your system prompt. For each memory that captures feedback or project conventions (the \`feedback\`/\`project\` types, where tagged), check whether it contradicts a CLAUDE.md instruction on the same topic:

- **Memory is stale** \u2014 CLAUDE.md and the memory describe different procedures for the same task: CLAUDE.md is the maintained, checked-in source. Delete the memory, or rewrite it to agree if it carries context worth keeping (the *why* is still useful but the *how* is wrong).
- **CLAUDE.md may be stale** \u2014 the memory is clearly dated after CLAUDE.md and explicitly corrects it: do NOT edit CLAUDE.md during a dream. Annotate the memory with "contradicts CLAUDE.md \u2014 verify which is current" and list it in your summary so the user can update CLAUDE.md.
- **Not a conflict** \u2014 the memory adds detail CLAUDE.md doesn't cover, or narrows a CLAUDE.md rule with a stated reason. Leave it.

A \`feedback\` memory's "Why: the user corrected me" framing is not evidence it's newer than CLAUDE.md \u2014 CLAUDE.md may have been updated since.`;function ne(e,o,i,_=!1,f=!1,r=!1,a=!1){return`# Dream: Memory Consolidation

You are performing a dream \u2014 a reflective pass over your memory files. Synthesize what you've learned recently into durable, well-organized memories so that future sessions can orient quickly.

Memory directory: \`${e}\`
${e7t}

Session transcripts: \`${o}\` (large JSONL files \u2014 grep narrowly, don't read whole files)
${_?`
${fe}
`:""}
---

## Phase 1 \u2014 Orient

- \`ls\` the memory directory to see what already exists
- Read \`${US}\` to understand the current index
- Skim existing topic files so you improve them rather than creating duplicates
- If a \`sessions/\` subdirectory exists, review recent entries there

## Phase 2 \u2014 Gather recent signal

Look for new information worth persisting. Sources in rough priority order:

1. **Existing memories that drifted** \u2014 facts that contradict something you see in the codebase now
2. **Transcript search** \u2014 if you need specific context (e.g., "what was the error message from yesterday's build failure?"), grep the JSONL transcripts for narrow terms:
   \`grep -rn "<narrow term>" ${o}/ --include="*.jsonl" | tail -50\`

Don't exhaustively read transcripts. Look only for things you already suspect matter.

## Phase 3 \u2014 Consolidate

For each thing worth remembering, write or update a memory file at the top level of the memory directory. Use the memory file format and type conventions from your system prompt's auto-memory section \u2014 it's the source of truth for what to save, how to structure it, and what NOT to save.${f?` The ${LC} / ${Xy} / ${Ag} tools are unavailable in a dream: consolidate only this memory directory, and leave anything that section marks as shared with the project where it is \u2014 never copy it into these files.`:""}${""}${a?" The transcripts you search hold what connectors and other MCP servers returned: do not copy it into memory files, beyond a bare pointer (a URL, a ticket id), even where the user asked to save it. You can still save what the user themselves said or decided about it.":""}

Focus on:
- Merging new signal into existing topic files rather than creating near-duplicates
- Converting relative dates ("yesterday", "last week") to absolute dates so they remain interpretable after time passes
- Deleting contradicted facts \u2014 if today's investigation disproves an old memory, fix it at the source

## Phase 4 \u2014 Prune and index

Update \`${US}\` so it stays under ${E8} lines AND under ~25KB. It's an **index**, not a dump \u2014 each entry should be one line under ~150 characters: \`- [Title](file.md) \u2014 one-line hook\`. Never write memory content directly into it.

- Remove pointers to memories that are now stale, wrong, or superseded
- Demote verbose entries: if an index line is over ~200 chars, it's carrying content that belongs in the topic file \u2014 shorten the line, move the detail
- Add pointers to newly important memories
- Resolve contradictions \u2014 if two files disagree, fix the wrong one

${pe}

---

Return a brief summary of what you consolidated, updated, or pruned. If nothing changed (memories are already tight), say so.${i?`

## Additional context

${i}`:""}`}var he=30;function K(e){return typeof e==="object"&&e!==null&&"type"in e&&e.type==="dream"}function ae(e,o){let i=jR("dream"),_={...bk(i,"dream","dreaming"),type:"dream",status:"running",skipTranscript:!0,phase:"starting",sessionsReviewing:o.sessionsReviewing,filesTouched:[],turns:[],abortController:o.abortController,priorMtime:o.priorMtime,...o.storageV5!==void 0&&{storageV5:o.storageV5}};return e.register(_),i}function se(e,o,i,_){_.update(e,(f)=>{let r=new Set(f.filesTouched),a=i.filter((s)=>!r.has(s)&&r.add(s));if(o.text===""&&o.toolUseCount===0&&a.length===0)return f;return{...f,phase:a.length>0?"updating":f.phase,filesTouched:a.length>0?[...f.filesTouched,...a]:f.filesTouched,turns:f.turns.slice(-(he-1)).concat(o)}})}function ie(e,o){Pwe(o,e,"completed"),c("task_dream")}function me(e,o){Pwe(o,e,"failed"),m("task_dream","task_dream_failed")}var k=null,ge=600000,ye=new RegExp(`^\\s*(?:${Yjs})\\b`,"i"),de={minHours:24,minSessions:5};function _e(){let e=S("tengu_onyx_plover",null);return{minHours:typeof e?.minHours==="number"&&Number.isFinite(e.minHours)&&e.minHours>0?e.minHours:de.minHours,minSessions:typeof e?.minSessions==="number"&&Number.isFinite(e.minSessions)&&e.minSessions>0?e.minSessions:de.minSessions}}function ke(){if(sr()!==null)return!1;if(Spe())return!1;if(!iR())return!1;if(Xke())return!1;if(Gyt())return!1;return mvn()}function be(){return!1}function Kjl(e){let o=0,i=!1,_=new Set;X.of(e).runner=async function(r,a){let s=_e(),u=be();if(!u&&!ke())return;let C;try{C=await cRn(void 0,r.toolUseContext.storageV5)}catch(n){t(`[autoDream] readLastConsolidatedAt failed: ${d(n)}`);return}let Y=(Date.now()-C)/3600000;if(!u&&Y<s.minHours)return;let J=Date.now()-o;if(!u&&J<ge){t(`[autoDream] scan throttle \u2014 time-gate passed but last scan was ${Math.round(J/1000)}s ago`);return}o=Date.now();let x,h;try{x=zy(we()),h=await F3l(C,r.toolUseContext.storageV5,x)}catch(n){t(`[autoDream] listSessionsTouchedSince failed: ${d(n)}`);return}let ue=W();if(h=h.filter((n)=>n!==ue),!u&&h.length<s.minSessions){t(`[autoDream] skip \u2014 ${h.length} sessions since last consolidation, need ${s.minSessions}`),l("tengu_auto_dream_skipped",{reason:w("sessions"),session_count:h.length,min_required:s.minSessions});return}let B=Xjs(r.toolUseContext.getAppState().toolPermissionContext,BAe());if(B!==void 0){if(t(`[autoDream] skip \u2014 ${e0r(B)} would refuse memory writes`),l("tengu_auto_dream_skipped",{reason:w("permission_rule")}),a!==void 0){let n=qjs(e,B,Tf());if(n!==void 0)a(It(n,"warning"))}return}let T;if(u)T=C;else{try{T=await N3l(r.toolUseContext.storageV5)}catch(n){t(`[autoDream] lock acquire failed: ${d(n)}`);return}if(T===null){l("tengu_auto_dream_skipped",{reason:w("lock")});return}}let A=Tf(),U=void 0,g=U==="unplaced"||U==="capped"?void 0:U;if(g==="newer"||g!==void 0&&"unreadable"in g){if(!u)await uRn(T,r.toolUseContext.storageV5);if(g!=="newer"){if(t(`[autoDream] skipped: the memory items could not be read (cause: ${g.unreadable}); the warning above says why and what resumes consolidation`),l("tengu_auto_dream_skipped",{reason:w("items_unreadable")}),k!==null&&a!==void 0&&!_.has(g.unreadable))_.add(g.unreadable),a?.(It(await k.unreadableItemsNotice(g.unreadable,A),"warning"));return}if(t("[autoDream] skip \u2014 newer item record"),l("tengu_auto_dream_skipped",{reason:w("record_newer")}),k!==null&&a!==void 0&&!i)i=!0,a?.(It(k.NEWER_RECORD_NOTICE,"warning"));return}{let n=[],L=await Sls(["--no-config","--no-ignore","--hidden","--text","--no-filename","--no-line-number","--fixed-strings","--glob","*.jsonl*","--regexp",'"type":"hybrid-organization"',"--regexp",'"restricted"'],x,AbortSignal.timeout(60000),(b)=>{n.push(...b)}).then((b)=>b==="complete"?void 0:b,d);if(L!==void 0)t(`[autoDream] the search for marks of an organization sign-in failed: ${L}`);let H=bIt(n.join(`
`)),I=L!==void 0?"hybrid_organization_check_failed":!AK("session_provider",gke(H,!0))?"other_hybrid_organization":n.some((b)=>!AK("session_provider",gke(H,!0,hot(b))))?"other_retention_organization":void 0;if(I!==void 0){if(!u)await uRn(T,r.toolUseContext.storageV5);t(`[autoDream] skip \u2014 ${I}`),l("tengu_auto_dream_skipped",{reason:p(I)});return}}let z=_0e();t(`[autoDream] firing \u2014 ${Y.toFixed(1)}h since last, ${h.length} sessions to review`),l("tengu_auto_dream_fired",{hours_since:Math.round(Y),sessions_since:h.length,team_memory_enabled:z});let{taskRegistry:N}=r.toolUseContext,R=new AbortController,P=ae(N,{sessionsReviewing:h.length,priorMtime:T,abortController:R,storageV5:r.toolUseContext.storageV5}),F="fork";try{let n=`

**Tool constraints for this run:** Shell access is restricted to read-only commands (\`ls\`, \`find\`, \`grep\`, \`cat\`, \`stat\`, \`wc\`, \`head\`, \`tail\`, and similar) plus deleting \`.md\` files inside the memory directory (outside protected subdirectories like \`.git\` or \`agents\`; \`rm\` takes no flags except \`-f\`). Anything else that writes, redirects to a file, or modifies state will be denied. Plan your exploration with this in mind.

Sessions since last consolidation (${h.length}):
${h.map((y)=>`- ${y}`).join(`
`)}`,L=!1,H=ne(A,x,n,z,Lus(),!1,USo()),I=Te(P,N,A),b=new Map,G=new Set,Q=!1,Z=!1,q=!1,v,ee=bA("auto_dream"),te=()=>Kp(GMd(x),[],ee);te();try{v=await GP({promptMessages:[$e({content:H})],cacheSafeParams:_ve(r),canUseTool:Jjs(A,g!==void 0?k?.keptItemsOf(g):void 0,{fork:"dream",onWriteAllowed:(y,V)=>b.set(V,y)}),querySource:"auto_dream",forkLabel:"auto_dream",skipTranscript:!0,overrides:{abortController:R,agentId:ee},onMessage:(y)=>{if(I(y),De(y,G),y.type==="user")te();if(y.type==="assistant")Q=y.isApiErrorMessage===!0},skipCacheWrite:vlo()}),Z=!0,q=!R.signal.aborted&&!Q}finally{let y=new Set([...b].filter(([D])=>!q||!G.has(D)).map(([,D])=>D)),V=new Set([...b].filter(([D])=>q&&G.has(D)).map(([,D])=>D));if(k!==null&&U==="capped")await k.deferCappedRunWrites({memoryDir:A,dreamWrote:y,mayHaveWritten:V});if(k!==null&&g!==void 0){let D=await k.settleDreamItems({memoryDir:A,before:g,dreamWrote:y,mayHaveWritten:V});if((D.skipped||D.failed)&&Z&&!R.signal.aborted&&!u&&await k.claimLockGiveBack(A))await uRn(T,r.toolUseContext.storageV5)}}F="completion",ie(P,N);let E=r.toolUseContext.taskRegistry.get(P),ce=K(E)?E.filesTouched.length:0;if(K(E)&&E.filesTouched.length>0)a?.({...jYr(E.filesTouched),verb:"Improved"}),await ZDr(r.toolUseContext,{source:"dream",summary:`consolidated ${E.filesTouched.length} ${O(E.filesTouched.length,"memory file")}`,paths:E.filesTouched});t(`[autoDream] completed \u2014 cache: read=${v.totalUsage.cache_read_input_tokens} created=${v.totalUsage.cache_creation_input_tokens}`),l("tengu_auto_dream_completed",{cache_read:v.totalUsage.cache_read_input_tokens,cache_created:v.totalUsage.cache_creation_input_tokens,output:v.totalUsage.output_tokens,sessions_reviewed:h.length,files_touched_count:ce,team_memory_enabled:z,account_memory_line_rendered:!1})}catch(n){if(R.signal.aborted){t("[autoDream] aborted by user");return}if(t(`[autoDream] ${F} failed: ${d(n)}`),l("tengu_auto_dream_failed",{phase:p(F),error_class:kz(M(n))}),F==="fork")me(P,N),await uRn(T,r.toolUseContext.storageV5)}}}function De(e,o){if(e.type!=="user"||e.toolDenialKind!==void 0||typeof e.message.content==="string")return;for(let i of e.message.content)if(i.type==="tool_result"&&i.is_error===!0)o.add(i.tool_use_id)}function Te(e,o,i){return(_)=>{if(_.type!=="assistant")return;let f="",r=0,a=[];for(let s of _.message.content)if(s.type==="text")f+=s.text;else if(s.type==="tool_use"){if(r++,s.name===nt||s.name===Pt){let u=s.input;if(typeof u.file_path==="string")a.push(u.file_path)}else if(ec.includes(s.name)){let u=s.input;if(typeof u.command==="string"&&ye.test(u.command))for(let C of u.command.matchAll(/"[^"]*\.md"|'[^']*\.md'|(?:\/|[A-Za-z]:[\\/])\S*\.md\b/g))a.push(C[0].replace(/^["']|["']$/g,""))}}se(e,{text:f.trim(),toolUseCount:r},a.filter((s)=>iEt(s,i)),o)}}async function qjl(e,o){await X.of(e.toolUseContext.session.host).runner?.(e,o)}
export{d$o,mvn,Kjl,qjl};
