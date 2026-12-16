// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{N}from"./chunk-jrabtc4a.js";import{i}from"./chunk-j9mjsar2.js";import{G}from"./chunk-8fptgj7w.js";class r{hooks=null;uiMounted=!1;setHooks(e){this.hooks=e}setUiMounted(e){this.uiMounted=e}}var t=new r;function sHa(e){t.setHooks(e)}function iHa(){return t.hooks}function s(e){t.setUiMounted(e)}function zes(){return t.uiMounted}class d extends Map{get everMounted(){return zes()}set everMounted(e){s(e)}set(e,n){this.everMounted=!0;let o=this.get(e);if(o&&o!==n&&!o.hasUnmounted&&o.holdsRawMode)i(Error("ink: second root created on a stream whose mounted root still holds stdin (raw mode); unmount the previous root first"));return super.set(e,n)}treeRoots=new Map;restoredAtExit;standaloneRender=null;claimForStandaloneRender(e){let n=()=>{if(this.standaloneRender===o)this.standaloneRender=null},o=e.then(n,n);this.standaloneRender=o}get pendingStandaloneRender(){return this.standaloneRender}}var u=new G(()=>new d);function nl(){return u.of(N().host)}
export{sHa,iHa,zes,nl};
