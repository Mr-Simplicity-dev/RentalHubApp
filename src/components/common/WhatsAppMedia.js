import React,{useEffect,useRef,useState} from 'react';
import {AppState,Platform,View} from 'react-native';
import {useIsFocused} from '@react-navigation/native';
import {MediaStream,RTCPeerConnection,mediaDevices} from 'react-native-webrtc';
import {useAudioPlayer,useAudioPlayerStatus} from 'expo-audio';
import {useVideoPlayer,VideoView} from 'expo-video';
import {File,Paths} from 'expo-file-system';
import AppText from './AppText';
import Button from './Button';
import {PremiumCard} from './PremiumLayout';
import {useRealtime} from '../../context/RealtimeContext';
import {getAudioConstraints,loadWebRtcIceServers} from '../../config/webrtcConfig';
import {prepareVoiceAudio,restoreAudioRoute} from '../../services/nativeAudioRouteService';
import useCallSounds from '../../hooks/useCallSounds';
import useWhatsAppCall from '../../hooks/useWhatsAppCall';
import api from '../../services/api';

const engine={
  loadIceServers:loadWebRtcIceServers,
  getAudio:()=>mediaDevices.getUserMedia({audio:getAudioConstraints(Platform.OS),video:false}),
  createPeer:iceServers=>new RTCPeerConnection({iceServers}),
  streamForTrack:track=>new MediaStream([track]),
  prepare:prepareVoiceAudio,restore:restoreAudioRoute
};

export function WhatsAppCallsPanel(){
  const focused=useIsFocused();
  const [foreground,setForeground]=useState(AppState.currentState==='active');
  const {activeCall}=useRealtime();
  const {calls,current,error,accept,muted,toggleMute,end}=useWhatsAppCall({
    enabled:focused,engine,otherCall:Boolean(activeCall)
  });
  useEffect(()=>{
    const subscription=AppState.addEventListener('change',state=>setForeground(state==='active'));
    return ()=>subscription.remove();
  },[]);
  const incoming=focused&&foreground&&!current&&!activeCall?calls[0]:null;
  useCallSounds(incoming?{callId:'whatsapp:'+incoming.id,direction:'incoming',status:'ringing',expiresAt:incoming.expires_at}:null);
  return ()=>{alive=false;sound?.stop();};
  },[ring]);
  return (
    <PremiumCard style={{gap:10}}>
      <AppText>WhatsApp calls</AppText>
      {error?<AppText accessibilityRole="alert">{error}</AppText>:null}
      {current?<><AppText accessibilityLiveRegion="polite">{current.phase}</AppText>
        <Button title={muted?'Unmute':'Mute'} variant="secondary" onPress={toggleMute}/>
        <Button title="End call" variant="secondary" onPress={end}/>
      </>:null}
      {!current&&calls.length===0?<AppText>No incoming calls</AppText>:null}
      {!current&&calls.map(call=>(
        <View key={call.id} style={{gap:6}}>
          <AppText accessibilityLiveRegion="polite">Incoming WhatsApp call {call.caller_hint||''}</AppText>
          <Button title="Answer call" disabled={Boolean(activeCall)} onPress={()=>accept(call)}/>
        </View>
      ))}
    </PremiumCard>
  );
}

function AudioNote({uri}){
  const player=useAudioPlayer(uri);
  const status=useAudioPlayerStatus(player);
  return <Button title={status.playing?'Pause voice note':'Play voice note'} disabled={!status.isLoaded} onPress={()=>{
    if(status.playing)player.pause();
    else {
      if(status.didJustFinish||status.currentTime>=status.duration)void player.seekTo(0);
      player.play();
    }
  }}/>;
}
function Clip({uri}){
  const player=useVideoPlayer(uri);
  return <VideoView player={player} nativeControls allowsFullscreen style={{width:'100%',aspectRatio:16/9}}/>;
}

export function WhatsAppAttachment({ticketId,message}){
  const [source,setSource]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const fileRef=useRef(null);
  const alive=useRef(true);
  const audio=message.media_kind==='audio';
  useEffect(()=>{
    alive.current=true;
    return ()=>{alive.current=false;try{fileRef.current?.delete();}catch{}};
  },[]);
  async function open(){
    setBusy(true);setError('');
    try{
      const response=await api.get('/whatsapp-support/'+ticketId+'/messages/'+message.id+'/media',{responseType:'arraybuffer',timeout:45000});
      if(!alive.current)return;
      const extension=audio?(response.headers['content-type']==='audio/mp4'?'m4a':'mp3'):'mp4';
      const file=new File(Paths.cache,'wa-support-'+ticketId+'-'+message.id+'-'+Date.now()+'.'+extension);
      fileRef.current=file;
      file.create();
      file.write(new Uint8Array(response.data));
      setSource(file.uri);
    }catch{if(alive.current)setError('This attachment could not be opened.');}
    finally{if(alive.current)setBusy(false);}
  }
  return <View style={{gap:8}}>
    {source?(audio?<AudioNote uri={source}/>:<Clip uri={source}/>):
      <Button title={audio?'Open voice note':'Open video clip'} variant="secondary" loading={busy} disabled={busy} onPress={open}/>}
    {error?<AppText accessibilityRole="alert">{error}</AppText>:null}
  </View>;
}
