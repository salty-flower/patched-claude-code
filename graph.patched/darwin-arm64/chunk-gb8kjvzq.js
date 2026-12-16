// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{We}from"./chunk-9wjmp5tb.js";import{N}from"./chunk-fq96j556.js";import{j}from"./chunk-q3r3pmdc.js";class e{inFlightSnapshot={tasks:0,queued:0,kinds:[],items:[]};inFlightSnapshotChanged=We();pendingStructuredResult=void 0;jobRecordSeenIn=void 0;lastGoodJobRecord=void 0;relocatedCwd=void 0;ownStateWriteDepth=0;warnedUnknownDisabledSurface=!1;publishInFlightSnapshot(n){this.inFlightSnapshot=n;try{this.inFlightSnapshotChanged.emit()}catch{}}reset(){this.pendingStructuredResult=void 0,this.jobRecordSeenIn=void 0,this.lastGoodJobRecord=void 0,this.relocatedCwd=void 0,this.warnedUnknownDisabledSurface=!1,this.publishInFlightSnapshot({tasks:0,queued:0,kinds:[],items:[]})}}var t=new j(()=>new e);function W5(){return t.of(N().host)}
export{W5};
