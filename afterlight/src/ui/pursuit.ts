/** What a glance has to tell: who knows, and what to do about it. */
export function pursuit(n:{lost:boolean;found?:boolean;grip:number;held?:boolean}):{state:'called'|'seen'|'lost'|'held';words:string}{
  if(n.held)return {state:'held',words:'你俾警察拉咗'}
  if(n.grip>.02)return {state:'seen',words:'就嚟俾人拉，快啲走！'}
  if(n.found===false&&n.lost)return {state:'called',words:'有人報咗警，警察趕緊嚟'}
  return n.lost?{state:'lost',words:'警察搵緊你，唔好俾佢哋見到'}:{state:'seen',words:'警察追緊你'}
}
