/** Does work that can be spread over several pictures in one go. */
export function atOnce<T>(work:Generator<unknown,T>):T{for(;;){const s=work.next();if(s.done)return s.value}}
