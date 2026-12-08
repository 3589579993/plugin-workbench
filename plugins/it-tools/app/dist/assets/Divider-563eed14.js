import{E as b,aQ as d,aF as t,H as i,I as g,d as C,K as $,a as _,N as w,o as c,e as v,R as s,Q as h,F as z,f as m,S as k,aY as y}from"./index-2790f63b.js";var B=b("divider",`
 position: relative;
 display: flex;
 width: 100%;
 box-sizing: border-box;
 font-size: 16px;
 color: var(--n-text-color);
 transition:
 color .3s var(--n-bezier),
 background-color .3s var(--n-bezier);
`,[d("vertical",`
 margin-top: 24px;
 margin-bottom: 24px;
 `,[d("no-title",`
 display: flex;
 align-items: center;
 `)]),t("title",`
 display: flex;
 align-items: center;
 margin-left: 12px;
 margin-right: 12px;
 white-space: nowrap;
 font-weight: var(--n-font-weight);
 `),i("title-position-left",[t("line",[i("left",{width:"28px"})])]),i("title-position-right",[t("line",[i("right",{width:"28px"})])]),i("dashed",[t("line",`
 background-color: #0000;
 height: 0px;
 width: 100%;
 border-style: dashed;
 border-width: 1px 0 0;
 `)]),i("vertical",`
 display: inline-block;
 height: 1em;
 margin: 0 8px;
 vertical-align: middle;
 width: 1px;
 `),t("line",`
 border: none;
 transition: background-color .3s var(--n-bezier), border-color .3s var(--n-bezier);
 height: 1px;
 width: 100%;
 margin: 0;
 `),d("dashed",[t("line",{backgroundColor:"var(--n-color)"})]),i("dashed",[t("line",{borderColor:"var(--n-color)"})]),i("vertical",{backgroundColor:"var(--n-color)"})]);const R={...g.props,titlePlacement:{type:String,default:"center"},dashed:Boolean,vertical:Boolean};var D=C({name:"Divider",props:R,setup(r){const{mergedClsPrefixRef:l,inlineThemeDisabled:o}=$(r),n=g("Divider","-divider",B,y,r,l),a=_(()=>{const{common:{cubicBezierEaseInOut:p},self:{color:f,textColor:u,fontWeight:x}}=n.value;return{"--n-bezier":p,"--n-color":f,"--n-text-color":u,"--n-font-weight":x}}),e=o?w("divider",void 0,a,r):void 0;return{mergedClsPrefix:l,cssVars:o?void 0:a,themeClass:e?.themeClass,onRender:e?.onRender}},render(){const{$slots:r,titlePlacement:l,vertical:o,dashed:n,cssVars:a,mergedClsPrefix:e}=this;return this.onRender?.(),c(),v("div",{role:"separator",class:s([`${e}-divider`,this.themeClass,{[`${e}-divider--vertical`]:o,[`${e}-divider--no-title`]:!r.default,[`${e}-divider--dashed`]:n,[`${e}-divider--title-position-${l}`]:r.default&&l}]),style:k(a)},[o?h(()=>null):(c(),v("div",{key:0,class:s(`${e}-divider__line ${e}-divider__line--left`)},null,2)),!o&&r.default?(c(),v(z,{key:2},[m("div",{class:s(`${e}-divider__title`)},[h(()=>this.$slots.default?.())],2),m("div",{class:s(`${e}-divider__line ${e}-divider__line--right`)},null,2)],64)):h(()=>null)],6)}});export{D};
