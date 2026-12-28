declare module 'fastnoise-lite' {
  export default class FastNoiseLite {
    constructor(seed:number)
    SetFrequency(value:number):void
    GetNoise(x:number,y:number):number
  }
}
