import type {Road} from './types.ts'

export function isAmaralRing(r:Road){
  return r.zh==='亞馬喇前地'&&r.junction==='roundabout'&&r.oneway&&!r.layer&&!r.bridge&&!r.tunnel
}

/** In these corridors lane counts are per one-way carriageway. The underlying
 * widths include both gutters. A single centre dash would bisect lane two. */
export function surveyedMultiLane(r:Road){
  return r.oneway&&r.layer===0&&!r.bridge&&!r.tunnel&&
    ((r.lanes===3&&r.width===10.1)||(r.lanes===4&&r.width===13.25))&&
    (isAmaralRing(r)||r.zh==='宋玉生廣場')
}
export function laneOffset(r:Road){
  if(surveyedMultiLane(r))return r.width*(.5-.5/r.lanes)
  return r.oneway&&r.width<4.6?0:Math.min(r.width*.235,1.68)
}
