// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Tt,I,y,W}from"./chunk-xmqx6azt.js";W();function Fu(e,t){let[s,S]=y(()=>({value:o(e)?e():e,sets:0})),l=I(null);l.current??=new r(s.value,S);let u=l.current,i=t?t(s.value):s.value;if(!Object.is(i,s.value))S({...s,value:i});return Tt(()=>{if(s.sets===u.sets)u.value=i}),[i,u.set,u.get]}class r{value;publish;sets=0;constructor(e,t){this.value=e;this.publish=t}set=(e)=>{let t=n(e)?e(this.value):e;if(Object.is(t,this.value))return;this.value=t,this.sets++,this.publish({value:t,sets:this.sets})};get=()=>this.value}function o(e){return typeof e==="function"}function n(e){return typeof e==="function"}
export{Fu};
