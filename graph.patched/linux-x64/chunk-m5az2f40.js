// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{n,u,Le}from"./chunk-pkcz3wzh.js";import{K,$at}from"./chunk-jrabtc4a.js";import{Dn}from"./chunk-6q7q1ef8.js";import{f}from"./chunk-m2j3hc35.js";import{vae,Lo,io}from"./chunk-v1kyay09.js";import{fn}from"./chunk-kd1t12ra.js";import{lD,tr}from"./chunk-6q7870v0.js";import{R_}from"./chunk-d9z52m8x.js";import{UR}from"./chunk-bdv2j0gp.js";import{ozo,lPn}from"./chunk-3ts67bcr.js";import{DSe}from"./chunk-vbkdkbg4.js";import{vc}from"./chunk-sseagxpg.js";import{Ck}from"./chunk-edgcs4fj.js";import{V}from"./chunk-81xagee8.js";import{Ae}from"./chunk-dp8yg2m6.js";function i(){return vae()==="default"?" (use the Agent tool instead)":""}function l(){return`## What Happens in Plan Mode

In plan mode, you'll:
1. Thoroughly explore the codebase using ${UR()&&vc()?`\`find\`/${Lo}, \`grep\`/${io}, and ${Ae}`:`${Lo}, ${io}, and ${Ae}`}
2. Understand existing patterns and architecture
3. Design an implementation approach
4. Present your plan to the user for approval
5. Use ${tr} if you need to clarify approaches
6. Exit plan mode with ${Ck} when ready to implement

`}function p(){let e=i();return`Use this tool proactively when you're about to start a non-trivial implementation task. Getting user sign-off on your approach before writing code prevents wasted effort and ensures alignment. This tool transitions you into plan mode where you can explore the codebase and design an implementation approach for user approval.

## When to Use This Tool

**Prefer using EnterPlanMode** for implementation tasks unless they're simple. Use it when ANY of these conditions apply:

1. **New Feature Implementation**: Adding meaningful new functionality
   - Example: "Add a logout button" - where should it go? What should happen on click?
   - Example: "Add form validation" - what rules? What error messages?

2. **Multiple Valid Approaches**: The task can be solved in several different ways
   - Example: "Add caching to the API" - could use Redis, in-memory, file-based, etc.
   - Example: "Improve performance" - many optimization strategies possible

3. **Code Modifications**: Changes that affect existing behavior or structure
   - Example: "Update the login flow" - what exactly should change?
   - Example: "Refactor this component" - what's the target architecture?

4. **Architectural Decisions**: The task requires choosing between patterns or technologies
   - Example: "Add real-time updates" - WebSockets vs SSE vs polling
   - Example: "Implement state management" - Redux vs Context vs custom solution

5. **Multi-File Changes**: The task will likely touch more than 2-3 files
   - Example: "Refactor the authentication system"
   - Example: "Add a new API endpoint with tests"

6. **Unclear Requirements**: You need to explore before understanding the full scope
   - Example: "Make the app faster" - need to profile and identify bottlenecks
   - Example: "Fix the bug in checkout" - need to investigate root cause

7. **User Preferences Matter**: The implementation could reasonably go multiple ways
   - If you would use ${tr} to clarify the approach, use EnterPlanMode instead
   - Plan mode lets you explore first, then present options with context

## When NOT to Use This Tool

Only skip EnterPlanMode for simple tasks:
- Single-line or few-line fixes (typos, obvious bugs, small tweaks)
- Adding a single function with clear requirements
- Tasks where the user has given very specific, detailed instructions
- Pure research/exploration tasks${e}

${l()}## Examples

### GOOD - Use EnterPlanMode:
User: "Add user authentication to the app"
- Requires architectural decisions (session vs JWT, where to store tokens, middleware structure)

User: "Optimize the database queries"
- Multiple approaches possible, need to profile first, significant impact

User: "Implement dark mode"
- Architectural decision on theme system, affects many components

User: "Add a delete button to the user profile"
- Seems simple but involves: where to place it, confirmation dialog, API call, error handling, state updates

User: "Update the error handling in the API"
- Affects multiple files, user should approve the approach

### BAD - Don't use EnterPlanMode:
User: "Fix the typo in the README"
- Straightforward, no planning needed

User: "Add a console.log to debug this function"
- Simple, obvious implementation

User: "What files handle routing?"
- Research task, not implementation planning

## Important Notes

- This tool REQUIRES user approval - they must consent to entering plan mode
- If unsure whether to use it, err on the side of planning - it's better to get alignment upfront than to redo work
- Users appreciate being consulted before significant changes are made to their codebase
`}function s(){return p()}var d=f(()=>Le({})),m=f(()=>u({message:n().describe("Confirmation that plan mode was entered")})),xNr=Dn({registryToolId:"1ebcdd8b-f962-5486-b990-a98460bb97a2",name:lD,searchHint:"switch to plan mode to design an approach before coding",backgrounding:"never",maxResultSizeChars:1e5,async description(){return"Requests permission to enter plan mode for complex tasks requiring exploration and design"},async prompt(){return s()},get inputSchema(){return d()},get outputSchema(){return m()},userFacingName(){return""},whenToUse:"When you are about to start writing code for a task that is not simple, use it and not a start on the edits, so that the user approves the approach first.",shouldDefer:!0,isEnabled(){return DSe.isEnabled()},isConcurrencySafe(){return!0},isReadOnly(){return!0},renderToolUseMessage(){return null},create(e){return{async validateInput(t){if(e.agentId)return{result:!1,message:"Only the main session can enter plan mode.",errorCode:1};return{result:!0}},async checkPermissions(t){let{mode:o}=e.permissions();return K()&&o!=="auto"&&o!=="plan"?{behavior:"ask",message:"Enter plan mode?",updatedInput:t,personOnly:!0,decisionReason:{type:"safetyCheck",reason:ozo()?"In plan mode, an automatic check may approve read-only actions that you would otherwise be asked about.":"In plan mode, you are still asked about every action that you would otherwise be asked about.",classifierApprovable:!1}}:{behavior:"allow",updatedInput:t}},async call(t){if(e.agentId)throw Error("EnterPlanMode tool cannot be used in agent contexts");let o=e.permissions().mode;return $at(o,"plan"),e.setToolPermissionContext((a)=>{if(a.mode==="plan")return a;let r=R_(lPn(a),{type:"setMode",mode:"plan",destination:"session"});if(o==="auto"&&a.mode==="auto")return{...r,planEnteredBy:"model"};return o==="bypassPermissions"&&a.mode==="bypassPermissions"?r:{...r,planEnteredBy:"model_from_other_mode"}}),{data:{message:"Entered plan mode. You should now focus on exploring the codebase and designing an implementation approach."}}}}},mapToolResultToToolResultBlockParam({message:e},t){return{type:"tool_result",content:`${e}

In plan mode, you should:
1. Thoroughly explore the codebase to understand existing patterns
2. Identify similar features and architectural approaches
3. Consider multiple approaches and their trade-offs
4. Use ${tr} if you need to clarify the approach
5. Design a concrete implementation strategy
6. When ready, use ${Ck} to present your plan for approval

Remember: DO NOT write or edit any files yet. This is a read-only exploration and planning phase.`,tool_use_id:t}}});function PNr(){return V("bot_protected_tengu_snuggly_nebula",{safe:!1})}var h="bot_protected_tengu_lovely_breeze";function gZt(e,t){return t!==void 0&&fn().isUnderRunLimit(t)&&V(h,{safe:!0})?`${e} was refused and the task list did not change. An agent working from a comment or a Slack thread can't change the list, which belongs to the main conversation. Carry on with your work without it. If someone asked for this change, say in your reply that the session's owner can make it in the main conversation.`:null}
export{xNr,PNr,gZt};
