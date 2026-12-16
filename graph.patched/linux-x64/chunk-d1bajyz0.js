// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{wE}from"./chunk-8j8rfzrq.js";import{w,p}from"./chunk-rmwzrnq2.js";import{L,d,gK}from"./chunk-dw4qt6hy.js";import{j,we}from"./chunk-jrabtc4a.js";import{S,tR,vyt,vf,xEe,IT,Vy,wg}from"./chunk-v1kyay09.js";import{t}from"./chunk-6h7haswc.js";import{O}from"./chunk-s91452mx.js";import{l}from"./chunk-xct2rwx3.js";import{c,m}from"./chunk-dwtesng1.js";import{cpe}from"./chunk-rj7j1d01.js";import{sr}from"./chunk-7tbe9gpr.js";import{Ct}from"./chunk-qzxj00db.js";import{Mt,nt}from"./chunk-ztr9xbkh.js";import{rCe,BM,Eao,kwe,$e,It,a9r}from"./chunk-e7v5b1rc.js";import{ZId,Kp}from"./chunk-gmd3js4d.js";import{Hke}from"./chunk-kzzb9fk6.js";import{FS,_8,v8t}from"./chunk-vswhwzb0.js";import{jy}from"./chunk-jqtj4hqz.js";import{Dyo,zds,oHe,f6}from"./chunk-d9z52m8x.js";import{Kis}from"./chunk-vy3knytf.js";import{$Lr,ULr,wjs,bjs,kjs,BEt,Ejs}from"./chunk-5hhf8tdz.js";import{HCn,TKl,NCn,AKl}from"./chunk-rfd9ak90.js";import{FR,yk}from"./chunk-7cpx77c6.js";import{ec}from"./chunk-sseagxpg.js";import{rke,qOt}from"./chunk-53nfczjr.js";import{Vnt}from"./chunk-hjxz5aa4.js";import{G}from"./chunk-8fptgj7w.js";function oe(){return S("tengu_onyx_plover",null)}function h$o(){let e=oe();return e?.enabled===!0||e?.available===!0}function GAn(){if(!h$o())return!1;let e=Ct().autoDreamEnabled;if(e!==void 0)return e;return oe()?.enabled===!0}class re{runner=null}var X=new G(()=>new re);var fe="## Team memory (`team/` subdirectory)\n\nThe `team/` subdirectory holds memories shared across everyone working in this repo. Other teammates' Claude sessions write here too \u2014 treat it differently from your personal files:\n\n- **Phase 1:** `ls team/` and skim it alongside your personal files. A teammate may have already captured something you'd otherwise duplicate.\n- **Phase 3:** Merge near-duplicates *within* `team/` the same way you would personal memories. If a personal memory restates a team memory, delete the personal one.\n- **Phase 4 \u2014 be conservative pruning `team/`:**\n  - DO delete or fix a team memory that is clearly contradicted by the current code, or that a newer team memory marks as superseded.\n  - DO NOT delete a team memory just because you don't recognize it or it isn't relevant to *your* recent sessions \u2014 a teammate may rely on it.\n  - When unsure, leave it. A stale team memory costs little; deleting a teammate's load-bearing note costs a lot.\n\nDo not promote personal memories into `team/` during a dream \u2014 that's a deliberate choice the user makes via `/remember`, not something to do reflexively.",pe=`### Reconcile memories against CLAUDE.md

Project CLAUDE.md instructions are loaded in your system prompt. For each memory that captures feedback or project conventions (the \`feedback\`/\`project\` types, where tagged), check whether it contradicts a CLAUDE.md instruction on the same topic:

- **Memory is stale** \u2014 CLAUDE.md and the memory describe different procedures for the same task: CLAUDE.md is the maintained, checked-in source. Delete the memory, or rewrite it to agree if it carries context worth keeping (the *why* is still useful but the *how* is wrong).
- **CLAUDE.md may be stale** \u2014 the memory is clearly dated after CLAUDE.md and explicitly corrects it: do NOT edit CLAUDE.md during a dream. Annotate the memory with "contradicts CLAUDE.md \u2014 verify which is current" and list it in your summary so the user can update CLAUDE.md.
- **Not a conflict** \u2014 the memory adds detail CLAUDE.md doesn't cover, or narrows a CLAUDE.md rule with a stated reason. Leave it.

A \`feedback\` memory's "Why: the user corrected me" framing is not evidence it's newer than CLAUDE.md \u2014 CLAUDE.md may have been updated since.`;function ne(e,o,i,_=!1,f=!1,r=!1,a=!1){return`# Dream: Memory Consolidation

You are performing a dream \u2014 a reflective pass over your memory files. Synthesize what you've learned recently into durable, well-organized memories so that future sessions can orient quickly.

Memory directory: \`${e}\`
${v8t}

Session transcripts: \`${o}\` (large JSONL files \u2014 grep narrowly, don't read whole files)
${_?`
${fe}
`:""}
---

## Phase 1 \u2014 Orient

- \`ls\` the memory directory to see what already exists
- Read \`${FS}\` to understand the current index
- Skim existing topic files so you improve them rather than creating duplicates
- If a \`sessions/\` subdirectory exists, review recent entries there

## Phase 2 \u2014 Gather recent signal

Look for new information worth persisting. Sources in rough priority order:

1. **Existing memories that drifted** \u2014 facts that contradict something you see in the codebase now
2. **Transcript search** \u2014 if you need specific context (e.g., "what was the error message from yesterday's build failure?"), grep the JSONL transcripts for narrow terms:
   \`grep -rn "<narrow term>" ${o}/ --include="*.jsonl" | tail -50\`

Don't exhaustively read transcripts. Look only for things you already suspect matter.

## Phase 3 \u2014 Consolidate

For each thing worth remembering, write or update a memory file at the top level of the memory directory. Use the memory file format and type conventions from your system prompt's auto-memory section \u2014 it's the source of truth for what to save, how to structure it, and what NOT to save.${f?` The ${IT} / ${Vy} / ${wg} tools are unavailable in a dream: consolidate only this memory directory, and leave anything that section marks as shared with the project where it is \u2014 never copy it into these files.`:""}${""}${a?" The transcripts you search hold what connectors and other MCP servers returned: do not copy it into memory files, beyond a bare pointer (a URL, a ticket id), even where the user asked to save it. You can still save what the user themselves said or decided about it.":""}

Focus on:
- Merging new signal into existing topic files rather than creating near-duplicates
- Converting relative dates ("yesterday", "last week") to absolute dates so they remain interpretable after time passes
- Deleting contradicted facts \u2014 if today's investigation disproves an old memory, fix it at the source

## Phase 4 \u2014 Prune and index

Update \`${FS}\` so it stays under ${_8} lines AND under ~25KB. It's an **index**, not a dump \u2014 each entry should be one line under ~150 characters: \`- [Title](file.md) \u2014 one-line hook\`. Never write memory content directly into it.

- Remove pointers to memories that are now stale, wrong, or superseded
- Demote verbose entries: if an index line is over ~200 chars, it's carrying content that belongs in the topic file \u2014 shorten the line, move the detail
- Add pointers to newly important memories
- Resolve contradictions \u2014 if two files disagree, fix the wrong one

${pe}

---

Return a brief summary of what you consolidated, updated, or pruned. If nothing changed (memories are already tight), say so.${i?`

## Additional context

${i}`:""}`}var he=30;function K(e){return typeof e==="object"&&e!==null&&"type"in e&&e.type==="dream"}function ae(e,o){let i=FR("dream"),_={...yk(i,"dream","dreaming"),type:"dream",status:"running",skipTranscript:!0,phase:"starting",sessionsReviewing:o.sessionsReviewing,filesTouched:[],turns:[],abortController:o.abortController,priorMtime:o.priorMtime,...o.storageV5!==void 0&&{storageV5:o.storageV5}};return e.register(_),i}function se(e,o,i,_){_.update(e,(f)=>{let r=new Set(f.filesTouched),a=i.filter((s)=>!r.has(s)&&r.add(s));if(o.text===""&&o.toolUseCount===0&&a.length===0)return f;return{...f,phase:a.length>0?"updating":f.phase,filesTouched:a.length>0?[...f.filesTouched,...a]:f.filesTouched,turns:f.turns.slice(-(he-1)).concat(o)}})}function ie(e,o){kwe(o,e,"completed"),c("task_dream")}function me(e,o){kwe(o,e,"failed"),m("task_dream","task_dream_failed")}var k=null,ge=600000,ye=new RegExp(`^\\s*(?:${bjs})\\b`,"i"),de={minHours:24,minSessions:5};function _e(){let e=S("tengu_onyx_plover",null);return{minHours:typeof e?.minHours==="number"&&Number.isFinite(e.minHours)&&e.minHours>0?e.minHours:de.minHours,minSessions:typeof e?.minSessions==="number"&&Number.isFinite(e.minSessions)&&e.minSessions>0?e.minSessions:de.minSessions}}function ke(){if(sr()!==null)return!1;if(cpe())return!1;if(!tR())return!1;if(Hke())return!1;if(vyt())return!1;return GAn()}function be(){return!1}function P1l(e){let o=0,i=!1,_=new Set;X.of(e).runner=async function(r,a){let s=_e(),u=be();if(!u&&!ke())return;let C;try{C=await HCn(void 0,r.toolUseContext.storageV5)}catch(n){t(`[autoDream] readLastConsolidatedAt failed: ${d(n)}`);return}let W=(Date.now()-C)/3600000;if(!u&&W<s.minHours)return;let J=Date.now()-o;if(!u&&J<ge){t(`[autoDream] scan throttle \u2014 time-gate passed but last scan was ${Math.round(J/1000)}s ago`);return}o=Date.now();let M,h;try{M=jy(we()),h=await AKl(C,r.toolUseContext.storageV5,M)}catch(n){t(`[autoDream] listSessionsTouchedSince failed: ${d(n)}`);return}let ue=j();if(h=h.filter((n)=>n!==ue),!u&&h.length<s.minSessions){t(`[autoDream] skip \u2014 ${h.length} sessions since last consolidation, need ${s.minSessions}`),l("tengu_auto_dream_skipped",{reason:w("sessions"),session_count:h.length,min_required:s.minSessions});return}let Y=kjs(r.toolUseContext.getAppState().toolPermissionContext,xEe());if(Y!==void 0){if(t(`[autoDream] skip \u2014 ${ULr(Y)} would refuse memory writes`),l("tengu_auto_dream_skipped",{reason:w("permission_rule")}),a!==void 0){let n=wjs(e,Y,vf());if(n!==void 0)a(It(n,"warning"))}return}let T;if(u)T=C;else{try{T=await TKl(r.toolUseContext.storageV5)}catch(n){t(`[autoDream] lock acquire failed: ${d(n)}`);return}if(T===null){l("tengu_auto_dream_skipped",{reason:w("lock")});return}}let A=vf(),U=void 0,g=U==="unplaced"||U==="capped"?void 0:U;if(g==="newer"||g!==void 0&&"unreadable"in g){if(!u)await NCn(T,r.toolUseContext.storageV5);if(g!=="newer"){if(t(`[autoDream] skipped: the memory items could not be read (cause: ${g.unreadable}); the warning above says why and what resumes consolidation`),l("tengu_auto_dream_skipped",{reason:w("items_unreadable")}),k!==null&&a!==void 0&&!_.has(g.unreadable))_.add(g.unreadable),a?.(It(await k.unreadableItemsNotice(g.unreadable,A),"warning"));return}if(t("[autoDream] skip \u2014 newer item record"),l("tengu_auto_dream_skipped",{reason:w("record_newer")}),k!==null&&a!==void 0&&!i)i=!0,a?.(It(k.NEWER_RECORD_NOTICE,"warning"));return}{let n=[],R=await Kis(["--no-config","--no-ignore","--hidden","--text","--no-filename","--no-line-number","--fixed-strings","--glob","*.jsonl*","--regexp",'"type":"hybrid-organization"',"--regexp",'"restricted"'],M,AbortSignal.timeout(60000),(b)=>{n.push(...b)}).then((b)=>b==="complete"?void 0:b,d);if(R!==void 0)t(`[autoDream] the search for marks of an organization sign-in failed: ${R}`);let H=qOt(n.join(`
`)),I=R!==void 0?"hybrid_organization_check_failed":!f6("session_provider",rke(H,!0))?"other_hybrid_organization":n.some((b)=>!f6("session_provider",rke(H,!0,Vnt(b))))?"other_retention_organization":void 0;if(I!==void 0){if(!u)await NCn(T,r.toolUseContext.storageV5);t(`[autoDream] skip \u2014 ${I}`),l("tengu_auto_dream_skipped",{reason:p(I)});return}}let B=oHe();t(`[autoDream] firing \u2014 ${W.toFixed(1)}h since last, ${h.length} sessions to review`),l("tengu_auto_dream_fired",{hours_since:Math.round(W),sessions_since:h.length,team_memory_enabled:B});let{taskRegistry:N}=r.toolUseContext,x=new AbortController,P=ae(N,{sessionsReviewing:h.length,priorMtime:T,abortController:x,storageV5:r.toolUseContext.storageV5}),F="fork";try{let n=`

**Tool constraints for this run:** Shell access is restricted to read-only commands (\`ls\`, \`find\`, \`grep\`, \`cat\`, \`stat\`, \`wc\`, \`head\`, \`tail\`, and similar) plus deleting \`.md\` files inside the memory directory (outside protected subdirectories like \`.git\` or \`agents\`; \`rm\` takes no flags except \`-f\`). Anything else that writes, redirects to a file, or modifies state will be denied. Plan your exploration with this in mind.

Sessions since last consolidation (${h.length}):
${h.map((y)=>`- ${y}`).join(`
`)}`,R=!1,H=ne(A,M,n,B,zds(),!1,Dyo()),I=Te(P,N,A),b=new Map,z=new Set,Q=!1,Z=!1,q=!1,v,ee=wE("auto_dream"),te=()=>Kp(ZId(M),[],ee);te();try{v=await BM({promptMessages:[$e({content:H})],cacheSafeParams:rCe(r),canUseTool:Ejs(A,g!==void 0?k?.keptItemsOf(g):void 0,{fork:"dream",onWriteAllowed:(y,V)=>b.set(V,y)}),querySource:"auto_dream",forkLabel:"auto_dream",skipTranscript:!0,overrides:{abortController:x,agentId:ee},onMessage:(y)=>{if(I(y),De(y,z),y.type==="user")te();if(y.type==="assistant")Q=y.isApiErrorMessage===!0},skipCacheWrite:Eao()}),Z=!0,q=!x.signal.aborted&&!Q}finally{let y=new Set([...b].filter(([D])=>!q||!z.has(D)).map(([,D])=>D)),V=new Set([...b].filter(([D])=>q&&z.has(D)).map(([,D])=>D));if(k!==null&&U==="capped")await k.deferCappedRunWrites({memoryDir:A,dreamWrote:y,mayHaveWritten:V});if(k!==null&&g!==void 0){let D=await k.settleDreamItems({memoryDir:A,before:g,dreamWrote:y,mayHaveWritten:V});if((D.skipped||D.failed)&&Z&&!x.signal.aborted&&!u&&await k.claimLockGiveBack(A))await NCn(T,r.toolUseContext.storageV5)}}F="completion",ie(P,N);let E=r.toolUseContext.taskRegistry.get(P),ce=K(E)?E.filesTouched.length:0;if(K(E)&&E.filesTouched.length>0)a?.({...a9r(E.filesTouched),verb:"Improved"}),await $Lr(r.toolUseContext,{source:"dream",summary:`consolidated ${E.filesTouched.length} ${O(E.filesTouched.length,"memory file")}`,paths:E.filesTouched});t(`[autoDream] completed \u2014 cache: read=${v.totalUsage.cache_read_input_tokens} created=${v.totalUsage.cache_creation_input_tokens}`),l("tengu_auto_dream_completed",{cache_read:v.totalUsage.cache_read_input_tokens,cache_created:v.totalUsage.cache_creation_input_tokens,output:v.totalUsage.output_tokens,sessions_reviewed:h.length,files_touched_count:ce,team_memory_enabled:B,account_memory_line_rendered:!1})}catch(n){if(x.signal.aborted){t("[autoDream] aborted by user");return}if(t(`[autoDream] ${F} failed: ${d(n)}`),l("tengu_auto_dream_failed",{phase:p(F),error_class:gK(L(n))}),F==="fork")me(P,N),await NCn(T,r.toolUseContext.storageV5)}}}function De(e,o){if(e.type!=="user"||e.toolDenialKind!==void 0||typeof e.message.content==="string")return;for(let i of e.message.content)if(i.type==="tool_result"&&i.is_error===!0)o.add(i.tool_use_id)}function Te(e,o,i){return(_)=>{if(_.type!=="assistant")return;let f="",r=0,a=[];for(let s of _.message.content)if(s.type==="text")f+=s.text;else if(s.type==="tool_use"){if(r++,s.name===nt||s.name===Mt){let u=s.input;if(typeof u.file_path==="string")a.push(u.file_path)}else if(ec.includes(s.name)){let u=s.input;if(typeof u.command==="string"&&ye.test(u.command))for(let C of u.command.matchAll(/"[^"]*\.md"|'[^']*\.md'|(?:\/|[A-Za-z]:[\\/])\S*\.md\b/g))a.push(C[0].replace(/^["']|["']$/g,""))}}se(e,{text:f.trim(),toolUseCount:r},a.filter((s)=>BEt(s,i)),o)}}async function O1l(e,o){await X.of(e.toolUseContext.session.host).runner?.(e,o)}
export{h$o,GAn,P1l,O1l};
