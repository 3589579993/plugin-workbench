import{E as r,aF as c,I as d,d as E,K as F,aX as N,a0 as T,a as w,N as B,o as s,e as l,Q as a,aJ as u,R as i,f as V,F as y,S as b}from"./index-2790f63b.js";var P=r("statistic",[c("label",`
 font-weight: var(--n-label-font-weight);
 transition: .3s color var(--n-bezier);
 font-size: var(--n-label-font-size);
 color: var(--n-label-text-color);
 `),r("statistic-value",`
 margin-top: 4px;
 font-weight: var(--n-value-font-weight);
 `,[c("prefix",`
 margin: 0 4px 0 0;
 font-size: var(--n-value-font-size);
 transition: .3s color var(--n-bezier);
 color: var(--n-value-prefix-text-color);
 `,[r("icon",{verticalAlign:"-0.125em"})]),c("content",`
 font-size: var(--n-value-font-size);
 transition: .3s color var(--n-bezier);
 color: var(--n-value-text-color);
 `),c("suffix",`
 margin: 0 0 0 4px;
 font-size: var(--n-value-font-size);
 transition: .3s color var(--n-bezier);
 color: var(--n-value-suffix-text-color);
 `,[r("icon",{verticalAlign:"-0.125em"})])])]);const k={...d.props,tabularNums:Boolean,label:String,value:[String,Number]};var A=E({name:"Statistic",props:k,slots:Object,setup(e){const{mergedClsPrefixRef:o,inlineThemeDisabled:n,mergedRtlRef:f}=F(e),v=d("Statistic","-statistic",P,N,e,o),t=T("Statistic",f,o),m=w(()=>{const{self:{labelFontWeight:h,valueFontSize:p,valueFontWeight:g,valuePrefixTextColor:z,labelTextColor:S,valueSuffixTextColor:C,valueTextColor:_,labelFontSize:R},common:{cubicBezierEaseInOut:$}}=v.value;return{"--n-bezier":$,"--n-label-font-size":R,"--n-label-font-weight":h,"--n-label-text-color":S,"--n-value-font-weight":g,"--n-value-font-size":p,"--n-value-prefix-text-color":z,"--n-value-suffix-text-color":C,"--n-value-text-color":_}}),x=n?B("statistic",void 0,m,e):void 0;return{rtlEnabled:t,mergedClsPrefix:o,cssVars:n?void 0:m,themeClass:x?.themeClass,onRender:x?.onRender}},render(){const{mergedClsPrefix:e,$slots:{default:o,label:n,prefix:f,suffix:v}}=this;return this.onRender?.(),s(),l("div",{class:i([`${e}-statistic`,this.themeClass,this.rtlEnabled&&`${e}-statistic--rtl`]),style:b(this.cssVars)},[a(()=>u(n,t=>(s(),l("div",{class:i(`${e}-statistic__label`)},[a(()=>this.label||t)],2)))),V("div",{class:i(`${e}-statistic-value`),style:b({fontVariantNumeric:this.tabularNums?"tabular-nums":""})},[a(()=>u(f,t=>t&&(s(),l("span",{class:i(`${e}-statistic-value__prefix`)},[a(()=>t)],2)))),this.value!==void 0?(s(),l("span",{key:0,class:i(`${e}-statistic-value__content`)},[a(()=>this.value)],2)):(s(),l(y,{key:1},[a(()=>u(o,t=>t&&(s(),l("span",{class:i(`${e}-statistic-value__content`)},[a(()=>t)],2))))],64)),a(()=>u(v,t=>t&&(s(),l("span",{class:i(`${e}-statistic-value__suffix`)},[a(()=>t)],2))))],6)],6)}});export{A as S};
