// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{SIs,N}from"./chunk-jrabtc4a.js";function Wo(){return SIs.of(N().host)}function Z2(){return Wo().mergedSettings}function Qo(t){Wo().invalidateAll(t)}function WHt(){let t=Wo();if(t.isLoadingFromDisk)t.isLoadingFromDisk=!1,t.invalidateAll()}function YPo(){return Wo().pluginBase}function sSl(t){Wo().setPluginBase(t)}function H$i(){return Wo().userBase.attribution}function qwr(){return Wo().userBase.modelSettings}function iSl(){return Wo().pluginAgentSettingProvider}function aSl(t){Wo().pluginAgentSettingProvider=t}function Xxs(){return Wo().subagentStatusLinePluginContext}function lSl(t){Wo().subagentStatusLinePluginContext=t}function dSl(){Wo().clearPluginBase()}
export{Wo,Z2,Qo,WHt,YPo,sSl,H$i,qwr,iSl,aSl,Xxs,lSl,dSl};
