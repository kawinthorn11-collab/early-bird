import {matchRecording} from './voiceMatch';

// Only decoded samples cross this worker boundary. No network or persistent storage.
self.onmessage=({data}:{data:{model:Float32Array;take:Float32Array}})=>{
  self.postMessage(matchRecording(data.model,data.take));
};
