// Downsample the native microphone rate to 16 kHz in 40 ms frames.
class SpeechFrames extends AudioWorkletProcessor{
  constructor(){super();this.pos=0;this.total=0;this.count=0;this.buf=new Float32Array(640);this.i=0}
  process(inputs){
    const samples=inputs[0]?.[0];
    if(!samples)return true;
    for(const n of samples){
      this.total+=n;this.count++;this.pos+=16000;
      if(this.pos>=sampleRate){
        this.pos-=sampleRate;this.buf[this.i++]=this.total/this.count;this.total=this.count=0;
        if(this.i===640){
          this.port.postMessage(this.buf,[this.buf.buffer]);this.buf=new Float32Array(640);this.i=0;
        }
      }
    }
    return true;
  }
}
registerProcessor('speech-frames',SpeechFrames);
