// Original arcade sound palette, with bell harmonics and soft percussion.
export class GoalAudio{
 private context:AudioContext|null=null;
 enabled=true;
 async unlock(){if(!this.enabled)return;try{this.context??=new AudioContext();if(this.context.state==="suspended")await this.context.resume();}catch{}}
 private tone(freq:number,end:number,time:number,duration:number,volume:number,type:OscillatorType="sine"){
  const c=this.context;if(!c||!this.enabled||c.state!=="running")return;
  const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(freq,time);o.frequency.exponentialRampToValueAtTime(end,time+duration);
  g.gain.setValueAtTime(.0001,time);g.gain.linearRampToValueAtTime(volume,time+.008);g.gain.exponentialRampToValueAtTime(.0001,time+duration);
  o.connect(g);g.connect(c.destination);o.start(time);o.stop(time+duration+.01);o.onended=()=>{o.disconnect();g.disconnect();};
 }
 play(kind:"click"|"fall"|"land"|"burst"|"mark"|"bonus"|"win"){
  const c=this.context;if(!c||!this.enabled||c.state!=="running")return;const t=c.currentTime;
  if(kind==="bonus"||kind==="win"){
   [392,494,587,784].forEach((f,i)=>{this.tone(f,f,t+i*.105,.38,.023,"triangle");this.tone(f*2,f*2,t+i*.105,.24,.009);});return;
  }
  if(kind==="fall"){[0,1,2,3].forEach(i=>this.tone(540-i*90,220-i*30,t+i*.047,.09,.014,"triangle"));return;}
  if(kind==="land"){this.tone(180,95,t,.085,.035);this.tone(660,440,t,.045,.012);return;}
  if(kind==="burst"){this.tone(780,210,t,.12,.03,"triangle");this.tone(1250,470,t+.012,.10,.017);return;}
  if(kind==="mark"){this.tone(740,740,t,.13,.027);this.tone(988,988,t+.065,.16,.022,"triangle");return;}
  this.tone(600,420,t,.045,.02);
 }
}
