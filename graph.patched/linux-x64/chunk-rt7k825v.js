// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{je}from"./chunk-e54b0xqx.js";import{N}from"./chunk-jrabtc4a.js";import{G}from"./chunk-8fptgj7w.js";class e{inFlightSnapshot={tasks:0,queued:0,kinds:[],items:[]};inFlightSnapshotChanged=je();pendingStructuredResult=void 0;jobRecordSeenIn=void 0;lastGoodJobRecord=void 0;relocatedCwd=void 0;ownStateWriteDepth=0;warnedUnknownDisabledSurface=!1;publishInFlightSnapshot(n){this.inFlightSnapshot=n;try{this.inFlightSnapshotChanged.emit()}catch{}}reset(){this.pendingStructuredResult=void 0,this.jobRecordSeenIn=void 0,this.lastGoodJobRecord=void 0,this.relocatedCwd=void 0,this.warnedUnknownDisabledSurface=!1,this.publishInFlightSnapshot({tasks:0,queued:0,kinds:[],items:[]})}}var t=new G(()=>new e);function MY(){return t.of(N().host)}
export{MY};
