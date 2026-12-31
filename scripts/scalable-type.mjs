// Scale app typography independently of geometry, artwork and PDF overlays.
// The user's browser default and app text preference both affect rem values.
export const scalableType={
  postcssPlugin:'early-bird-scalable-type',
  Once(root){
    const file=root.source?.input?.file;
    if(!file||!/[\\/]src[\\/].*\.css(?:\?|$)/.test(file))return;
    root.walkDecls(/^(?:font|font-size|line-height|--pref-label)$/i,decl=>{
      for(let parent=decl.parent;parent;parent=parent.parent){
        if(parent.type==='atrule'&&parent.name==='media'&&/\bprint\b/.test(parent.params))return;
      }
      decl.value=decl.value.replace(/(\d+(?:\.\d+)?)px\b/g,(_,px)=>Number(px)===0?'0':Number(px)/16+'rem');
    });
  },
};
