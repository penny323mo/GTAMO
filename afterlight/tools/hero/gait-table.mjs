import {readFile,writeFile} from 'node:fs/promises'

// One leg per row. Projected distances are CSS pixels. Empty cells have no valid sample.
export async function table(dir){
 const out=['action,hz,frame,seconds,leg,phase,planted,flags,toeInMm,ankleInMm,toeOutDeg,kneeFlexDeg,reachSlackMm,pelvisMm,kneeZmm,kneeStepDeltaMm,lockedDriftMm,rearPx,rearLateralPx,obliquePx,obliqueLateralPx,frontPx,frontLateralPx']
 for(const hz of [30,60,120])for(const action of ['walk','run']){
   const rows=JSON.parse(await readFile(dir+'/'+action+'-'+hz+'.json'))
   for(const row of rows)for(const side of ['L','R']){
     const x=row[side]
     const px=['rear','oblique','front'].flatMap(v=>[x.projection[v].rawPx,x.projection[v].lateralPx])
     out.push([action,hz,row.i,row.time,side,x.phase,x.planted,x.flags.join('|'),x.toeInMm,x.ankleInMm,x.toeOutDeg,x.kneeFlexDeg,
       x.reachSlackMm,row.sourcePelvisMm,x.mm.knee[2],x.kneeStepDeltaMm,x.driftMm,...px].join(','))
   }
 }
 await writeFile(dir+'/frames.csv',out.join('\n')+'\n')
}
