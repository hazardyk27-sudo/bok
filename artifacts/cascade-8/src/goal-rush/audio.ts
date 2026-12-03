// Original, locally synthesized short interface sounds. No external audio files.
export class GoalAudio {
 private context:AudioContext|null=null;
 enabled=true;
 async unlock(){if(!this.enabled)return;try{this.context??=new AudioContext();if(this.context.state==="suspended")await this.context.resume();}catch{}}
 play(kind:"click"|"fall"|"land"|"burst"|"mark"|"bonus"){
  const c=this.context;if(!this.enabled||!c||c.state!=="running")return;
  const presets={click:[460,320,.045,.035],fall:[180,85,.15,.045],land:[135,70,.085,.055],burst:[540,170,.13,.045],mark:[650,920,.12,.035],bonus:[330,440,.2,.04]} as const;
  const [from,to,duration,volume]=presets[kind];const t=c.currentTime;
  const osc=c.createOscillator(),gain=c.createGain();osc.type=kind==="fall"||kind==="land"?"sine":"triangle";
  osc.frequency.setValueAtTime(from,t);osc.frequency.exponentialRampToValueAtTime(to,t+duration);
  gain.gain.setValueAtTime(.001,t);gain.gain.linearRampToValueAtTime(volume,t+.012);gain.gain.exponentialRampToValueAtTime(.001,t+duration);
  osc.connect(gain);gain.connect(c.destination);osc.start(t);osc.stop(t+duration+.015);osc.onended=()=>{osc.disconnect();gain.disconnect();};
 }
}
