import{D as r,E as l,H as e,aQ as D,bj as I,bk as K,I as g,d as Q,K as j,a as n,a0 as F,M as a,N as O,o as W,e as q,Q as A,R as G,S as J,bm as U}from"./index-2790f63b.js";var X=r([l("table",`
 font-size: var(--n-font-size);
 font-variant-numeric: tabular-nums;
 line-height: var(--n-line-height);
 width: 100%;
 border-radius: var(--n-border-radius) var(--n-border-radius) 0 0;
 text-align: left;
 border-collapse: separate;
 border-spacing: 0;
 overflow: hidden;
 background-color: var(--n-td-color);
 border-color: var(--n-merged-border-color);
 transition:
 background-color .3s var(--n-bezier),
 border-color .3s var(--n-bezier),
 color .3s var(--n-bezier);
 --n-merged-border-color: var(--n-border-color);
 `,[r("th",`
 white-space: nowrap;
 transition:
 background-color .3s var(--n-bezier),
 border-color .3s var(--n-bezier),
 color .3s var(--n-bezier);
 text-align: inherit;
 padding: var(--n-th-padding);
 vertical-align: inherit;
 text-transform: none;
 border: 0px solid var(--n-merged-border-color);
 font-weight: var(--n-th-font-weight);
 color: var(--n-th-text-color);
 background-color: var(--n-th-color);
 border-bottom: 1px solid var(--n-merged-border-color);
 border-right: 1px solid var(--n-merged-border-color);
 `,[r("&:last-child",`
 border-right: 0px solid var(--n-merged-border-color);
 `)]),r("td",`
 transition:
 background-color .3s var(--n-bezier),
 border-color .3s var(--n-bezier),
 color .3s var(--n-bezier);
 padding: var(--n-td-padding);
 color: var(--n-td-text-color);
 background-color: var(--n-td-color);
 border: 0px solid var(--n-merged-border-color);
 border-right: 1px solid var(--n-merged-border-color);
 border-bottom: 1px solid var(--n-merged-border-color);
 `,[r("&:last-child",`
 border-right: 0px solid var(--n-merged-border-color);
 `)]),e("bordered",`
 border: 1px solid var(--n-merged-border-color);
 border-radius: var(--n-border-radius);
 `,[r("tr",[r("&:last-child",[r("td",`
 border-bottom: 0 solid var(--n-merged-border-color);
 `)])])]),e("single-line",[r("th",`
 border-right: 0px solid var(--n-merged-border-color);
 `),r("td",`
 border-right: 0px solid var(--n-merged-border-color);
 `)]),e("single-column",[r("tr",[r("&:not(:last-child)",[r("td",`
 border-bottom: 0px solid var(--n-merged-border-color);
 `)])])]),e("striped",[r("tr:nth-of-type(even)",[r("td","background-color: var(--n-td-color-striped)")])]),D("bottom-bordered",[r("tr",[r("&:last-child",[r("td",`
 border-bottom: 0px solid var(--n-merged-border-color);
 `)])])])]),I(l("table",`
 background-color: var(--n-td-color-modal);
 --n-merged-border-color: var(--n-border-color-modal);
 `,[r("th",`
 background-color: var(--n-th-color-modal);
 `),r("td",`
 background-color: var(--n-td-color-modal);
 `)])),K(l("table",`
 background-color: var(--n-td-color-popover);
 --n-merged-border-color: var(--n-border-color-popover);
 `,[r("th",`
 background-color: var(--n-th-color-popover);
 `),r("td",`
 background-color: var(--n-td-color-popover);
 `)]))]);const Y={...g.props,bordered:{type:Boolean,default:!0},bottomBordered:{type:Boolean,default:!0},singleLine:{type:Boolean,default:!0},striped:Boolean,singleColumn:Boolean,size:String};var rr=Q({name:"Table",props:Y,setup(o){const{mergedClsPrefixRef:d,inlineThemeDisabled:i,mergedRtlRef:v,mergedComponentPropsRef:h}=j(o),s=n(()=>o.size||h?.value?.Table?.size||"medium"),m=g("Table","-table",X,U,o,d),p=F("Table",v,d),b=n(()=>{const t=s.value,{self:{borderColor:u,tdColor:f,tdColorModal:C,tdColorPopover:x,thColor:z,thColorModal:k,thColorPopover:P,thTextColor:R,tdTextColor:B,borderRadius:T,thFontWeight:S,lineHeight:$,borderColorModal:M,borderColorPopover:w,tdColorStriped:y,tdColorStripedModal:E,tdColorStripedPopover:V,[a("fontSize",t)]:H,[a("tdPadding",t)]:L,[a("thPadding",t)]:N},common:{cubicBezierEaseInOut:_}}=m.value;return{"--n-bezier":_,"--n-td-color":f,"--n-td-color-modal":C,"--n-td-color-popover":x,"--n-td-text-color":B,"--n-border-color":u,"--n-border-color-modal":M,"--n-border-color-popover":w,"--n-border-radius":T,"--n-font-size":H,"--n-th-color":z,"--n-th-color-modal":k,"--n-th-color-popover":P,"--n-th-font-weight":S,"--n-th-text-color":R,"--n-line-height":$,"--n-td-padding":L,"--n-th-padding":N,"--n-td-color-striped":y,"--n-td-color-striped-modal":E,"--n-td-color-striped-popover":V}}),c=i?O("table",n(()=>s.value[0]),b,o):void 0;return{rtlEnabled:p,mergedClsPrefix:d,cssVars:i?void 0:b,themeClass:c?.themeClass,onRender:c?.onRender}},render(){const{mergedClsPrefix:o}=this;return this.onRender?.(),W(),q("table",{class:G([`${o}-table`,this.themeClass,{[`${o}-table--rtl`]:this.rtlEnabled,[`${o}-table--bottom-bordered`]:this.bottomBordered,[`${o}-table--bordered`]:this.bordered,[`${o}-table--single-line`]:this.singleLine,[`${o}-table--single-column`]:this.singleColumn,[`${o}-table--striped`]:this.striped}]),style:J(this.cssVars)},[A(()=>this.$slots.default?.())],6)}});export{rr as T};
