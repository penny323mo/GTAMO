/** Runs a job made of small steps to its end at once. */
export function drain<T>(job:Generator<void,T>):T{
  for(;;){const s=job.next();if(s.done)return s.value}
}
