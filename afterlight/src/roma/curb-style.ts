import type {CarStyle} from '../actors/car-styles.ts'
/** The body a kerbside record wears. */
export const curbStyle=(kind:string,style:number):CarStyle=>kind==='van'?'mpv':style?'hatch':'saloon'
