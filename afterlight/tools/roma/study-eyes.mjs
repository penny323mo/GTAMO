// Camera locations are projected from EXIF where available. A view models
// an approximate lens. Height and pitch are estimates, not survey control.
export const studyEyes=[
 ['garden-july',[-930.33,1.65,-364.31],[-901.21,6.8,-255.04],27],
 ['lisboa-march',[-925.61,1.65,-328.22],[-825.88,12.78,-335.54],35],
 ['lisboa-wide',[-905.96,1.65,-338.53],[-808.74,21.01,-315.12],19],
 ['garden-path',[-920.27,1.65,-321.32],[-906,3.98,-275.2],27],
 ['garden-outer',[-872.3,1.62,-319.78],[-885.1,3.94,-292.5],27],
 ['garden-vent',[-902.6,1.65,-316.41],[-911.85,4.56,-306.32],24],
]
export function lens35(mm){
 return 360*Math.atan(.3*Math.hypot(36,24)/mm)/Math.PI
}
