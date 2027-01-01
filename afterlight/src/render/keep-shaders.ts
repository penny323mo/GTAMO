/** What a material's shadow is cut from, where several share it. Left to itself the
 * engine works out a set for every material, colours and all, and builds each one. */
export const shadowCut=new WeakMap<object,object>()
type Cache={delete(key:unknown):boolean}
type Inner={_getShadowNodes?:(m:object)=>object;_pipelines?:{caches?:Map<unknown,unknown>;_releasePipeline?:(p:unknown)=>void;_releaseProgram?:(p:unknown)=>void}|null;_nodes?:{nodeBuilderCache?:Cache}|null}

/** The renderer throws a compiled shader away with the last thing that used it,
 * and a street is full of things that come and go: the only bus turns a corner,
 * the last taxi leaves, and the next one stops the picture to compile the same
 * program again. Keep them. There are some two hundred kinds in the whole city.
 * Returns whether this renderer could be told to. */
export function keepShaders(renderer:object,most=900){
  const {_pipelines:lines,_nodes:nodes}=renderer as Inner
  if(!lines?._releasePipeline||!lines._releaseProgram||!lines.caches||!nodes?.nodeBuilderCache)return false
  const full=()=>lines.caches!.size>most
  const pipeline=lines._releasePipeline.bind(lines),program=lines._releaseProgram.bind(lines)
  lines._releasePipeline=p=>{if(full())pipeline(p)}
  lines._releaseProgram=p=>{if(full())program(p)}
  const built=nodes.nodeBuilderCache,drop=built.delete.bind(built)
  built.delete=key=>full()&&drop(key)
  const inner=renderer as Inner,own=inner._getShadowNodes?.bind(renderer)
  if(own)inner._getShadowNodes=m=>{const colorNode=shadowCut.get(m);return colorNode?{version:0,colorNode,depthNode:null,positionNode:null}:own(m)}
  return true
}
