import {test} from 'node:test'
import {baseHeight} from './height-fixture.mjs'
import {pivot,verify} from './pivot-sample.mjs'

test('an immediate full-stick reversal takes a short supporting step on the skinned trainers',()=>{
 verify(pivot({speed:2.2,degrees:180}))
})

for(const speed of [1.4,2.2])for(const angle of [45,90,135,180]){
 test('rolling into either '+angle+' degree turn keeps a real support at '+speed+' m/s',()=>{
  for(const seconds of [1,1.1,1.2,1.3,1.4,1.5])for(const degrees of [-angle,angle]){
   verify(pivot({speed,degrees,seconds}))
  }
 })
}

for(const hz of [30,60,120])for(const height of [1.55,baseHeight,1.98]){
 test('the replacement and subsequent toe-off preserve the support patch at '+height+' m and '+hz+' Hz',()=>{
  for(const speed of [1.4,2.2])for(const degrees of [-45,-90,-135,-180,45,90,135,180]){
   verify(pivot({speed,degrees,height,hz,seconds:1.3}))
  }
 })
}

test('a low-speed tick midway through a walking reversal cannot drag the trailing instep through the pivot',()=>{
 for(const [height,seconds,degrees] of [[baseHeight,1.06,-180],[1.98,1.16,-180],[1.98,.72,180]]){
  verify(pivot({height,speed:1.8,seconds,degrees}))
 }
})

test('a new direction after the first step can pivot without waiting for a full gait cycle',()=>{
 for(const seconds of [.26,.34,.44,.52,.59])for(const speed of [1.4,2.2])for(const degrees of [-90,90,-180,180]){
  verify(pivot({speed,degrees,seconds}))
 }
})

for(const speed of [3.6,5.4])test('rapid turns at '+speed+' m/s retain flight and a stationary landing on the next stride',()=>{
 for(const degrees of [-90,90,-180,180]){
  verify(pivot({speed,degrees}))
 }
})

test('short runners clear the inward knee and tall runners reset before the next long flight',()=>{
 for(const [height,speed,seconds,degrees] of [[1.55,3.6,.85,-180],[1.55,3.6,1.06,180],[1.98,5.4,1.37,-180]]){
  verify(pivot({height,speed,seconds,degrees}))
 }
})

test('braking into a reversal lands in time when an upright sprint would still be flying',()=>{
 for(const [seconds,hz] of [[.72,60],[1.4,30]]){
  verify(pivot({height:1.98,speed:5.4,seconds,hz,degrees:-180}))
 }
})

test('the last toe contact stays in place at 120 Hz before and after sprint corners',()=>{
 for(const height of [1.55,baseHeight,1.98])for(const seconds of [1,1.4])for(const degrees of [-45,0,45]){
  verify(pivot({height,speed:5.4,seconds,hz:120,degrees}))
 }
})

test('a sprint that speeds up while pivoting completes the replacement contact before toe-off',()=>{
 verify(pivot({height:1.98,speed:5.4,seconds:1.2,hz:60,degrees:-90}))
})

test('a loaded sprint step finishes even when the heading settles during the swing',()=>{
 verify(pivot({height:1.98,speed:5.4,seconds:1.4,hz:120,degrees:135}))
})
