import {WhatsAppCallsPanel,WhatsAppAttachment} from '../../components/common/WhatsAppMedia';
import {PremiumScreen,PremiumHero,PremiumCard,PremiumSectionTitle,StatusPill,EmptyPanel} from '../../components/common/PremiumLayout';
import ChoiceChips from '../../components/common/ChoiceChips';
import SelectField from '../../components/common/SelectField';
import OptionPickerModal from '../../components/common/OptionPickerModal';
import {colors,typography,typeScale} from '../../theme';
import SupportCustomerCard from '../../components/common/SupportCustomerCard';
import React,{useCallback,useContext,useEffect,useRef,useState} from 'react';
import {AppState,View,Switch,StyleSheet,TouchableOpacity} from 'react-native';
import {AuthContext} from '../../context/AuthContext';
import api from '../../services/api';
import AppText from '../../components/common/AppText';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
const STAFF=['super_admin','super_support_admin','state_support_admin','lga_support_admin','zonal_support_admin'];
function mergeMessages(older,newer){
  const messages=new Map([...older,...newer].map(message=>[String(message.id),message]));
  return Array.from(messages.values()).sort((a,b)=>Number(a.id)-Number(b.id));
}
export default function WhatsAppSupportScreen(){
 const {user}=useContext(AuthContext),[loadedFor,setLoadedFor]=useState(user?.id),[items,setItems]=useState([]),[active,setActive]=useState(null),[text,setText]=useState(''),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[filter,setFilter]=useState(''),[statusFilter,setStatusFilter]=useState(''),[mine,setMine]=useState(false),[agents,setAgents]=useState([]),[older,setOlder]=useState(null);
 const [assignPicker,setAssignPicker]=useState(false);
 const [saving,setSaving]=useState(false);
 const [statusNotice,setStatusNotice]=useState('');
 const savingRef=useRef(false),historyRequest=useRef(0);
 const [replyTo,setReplyTo]=useState(null);
 const scroll=useRef(null),positions=useRef({}),jump=useRef(null),composer=useRef(0);
 const lastSignal=useRef({});
 const selected=useRef(null),key=useRef(null),identity=useRef(user?.id);identity.current=user?.id;
 const senior=['super_admin','super_support_admin'].includes(user?.user_type),allowed=STAFF.includes(user?.user_type);
 const load=useCallback(async()=>{const who=identity.current;try{const r=await api.get('/whatsapp-support',{params:{q:filter,status:statusFilter,assigned:mine?'me':''}});if(who===identity.current)setItems(r.data.data||[]);}catch(e){if(who===identity.current)setError(e.response?.data?.message||'Could not load support. Check connection and retry.');}},[filter,statusFilter,mine]);
 const open=useCallback(async(id,keep=false)=>{const who=identity.current;selected.current=id;const request=++historyRequest.current;try{const r=await api.get('/whatsapp-support/'+id);if(who!==identity.current||id!==selected.current||historyRequest.current!==request)return;const incoming=r.data.data;setActive(current=>keep&&current?.ticket.id===id?{...incoming,messages:mergeMessages(current.messages,incoming.messages)}:incoming);if(!keep){setStatusNotice('');setOlder(incoming.older_cursor);setText('');setReplyTo(null);setConfirmed(false);key.current=null;positions.current={};jump.current=null;}}catch(e){if(who===identity.current)setError(e.response?.data?.message||'Could not load conversation. Retry.');}},[]);
 useEffect(()=>{setLoadedFor(user?.id);setActive(null);setItems([]);selected.current=null;setText('');setReplyTo(null);setConfirmed(false);key.current=null;if(allowed){load();if(senior)api.get('/whatsapp-support/agents').then(r=>setAgents(r.data.data||[])).catch(()=>{});}},[user?.id,allowed,senior,load]);
 useEffect(()=>{if(!allowed)return;const refresh=()=>{load();if(selected.current)open(selected.current,true);};const sub=AppState.addEventListener('change',state=>{if(state==='active')refresh();});const timer=setInterval(()=>{if(AppState.currentState==='active')refresh();},10000);return()=>{sub.remove();clearInterval(timer);};},[allowed,load,open]);
 const update=async body=>{
  if(savingRef.current||!active)return;
  const id=active.ticket.id,who=identity.current;
  savingRef.current=true;setSaving(true);setError('');setStatusNotice('');
  try{
   const result=await api.patch('/whatsapp-support/'+id,body,{timeout:12000});
   if(who!==identity.current||selected.current!==id)return;
   const ticket=result.data?.data;
   if(ticket){
    ++historyRequest.current;
    setActive(current=>current?.ticket.id===id?{...current,ticket}:current);
   }else await open(id,true);
   if(body.status)setStatusNotice(body.status==='resolved'?'Conversation resolved.':body.status==='open'?'Conversation reopened.':'Conversation status updated.');
   void load();
  }catch(e){if(who===identity.current&&selected.current===id)setError(e.response?.data?.message||'Could not save the change. Please try again.');}
  finally{savingRef.current=false;setSaving(false);}
 };
 const send=async()=>{if(busy||!confirmed||!text.trim())return;setBusy(true);try{if(!key.current)key.current=(await api.get('/whatsapp-support/send-key')).data.data.request_id;const r=await api.post('/whatsapp-support/'+active.ticket.id+'/reply',{request_id:key.current,message:text,human_confirmed:true,purpose:'support',...(replyTo?{reply_to_id:replyTo.id}:{})});if(!r.data.success)throw Error(r.data.message);key.current=null;setText('');setReplyTo(null);setConfirmed(false);setError('');}catch(e){setError(e.response?.data?.message||e.message||'Send failed. Check history. Retry keeps the same identifier.');}finally{await open(active.ticket.id,true);setBusy(false);}};
 const signalTyping=value=>{
  const ticket=active?.ticket;
  if(!value.trim()||!ticket?.window_open||ticket.whatsapp_mode!=='human')return;
  const now=Date.now(),id=user?.id+':'+ticket.id;
  if(lastSignal.current.id===id&&now-lastSignal.current.at<23000)return;
  lastSignal.current={id,at:now};
  api.post('/whatsapp-support/'+ticket.id+'/typing').catch(()=>{});
 };
 const moveTo=y=>scroll.current?.scrollTo({y:Math.max(0,y-12),animated:true});
 const showMessage=(id,y)=>{
  positions.current[id]=y;
  if(jump.current===String(id)){jump.current=null;moveTo(y);}
 };
 const openOriginal=async messageId=>{
  const id=active.ticket.id,who=identity.current;
  if(active.messages.some(message=>String(message.id)===String(messageId))&&positions.current[messageId]!==undefined){moveTo(positions.current[messageId]);return;}
  jump.current=String(messageId);
  if(active.messages.some(message=>String(message.id)===String(messageId)))return;
  try{
   const r=await api.get('/whatsapp-support/'+id+'/messages/'+messageId);
   if(selected.current!==id||identity.current!==who)return;
   setActive(current=>({...current,messages:mergeMessages([r.data.data],current.messages)}));
  }catch{if(selected.current===id&&identity.current===who){jump.current=null;setError('The original WhatsApp message is unavailable.');}}
 };
 const selectReply=message=>{
  if(busy||key.current)return;
  setReplyTo(message);
  moveTo(composer.current);
 };
 if(!allowed)return <AppText>Support staff access required.</AppText>;
 if(loadedFor!==user?.id)return <AppText>Loading support…</AppText>;
 return <><PremiumScreen contentStyle={styles.page} scrollRef={scroll}><PremiumHero variant="account" icon="logo-whatsapp" eyebrow="Support operations" title="WhatsApp human support" subtitle="Staff write the replies. AI is paused. Marketing stays separate." right={<Button title="Refresh / retry" variant="gold" size="sm" style={{ maxWidth: '72%' }} onPress={()=>{load();if(selected.current)open(selected.current,true);}}/>}/>{error?<AppText accessibilityRole="alert" style={styles.notice}>{error}</AppText>:null}
 <WhatsAppCallsPanel key={user?.id}/>
 {!active?<><PremiumCard style={styles.card}><Input label="Search subject or ticket number" value={filter} onChangeText={setFilter}/><View style={styles.switchRow}><Switch value={mine} onValueChange={setMine} accessibilityLabel="Assigned to me"/><AppText style={styles.body}>Assigned to me</AppText></View><AppText style={styles.label}>Status</AppText><ChoiceChips accessibilityLabel="Filter conversations by status" value={statusFilter} onChange={setStatusFilter} options={[{value:'',label:'All statuses'},...['open','in_progress','pending','resolved','closed'].map(value=>({value,label:value.replace(/_/g,' ')}))]}/></PremiumCard>{!items.length?<EmptyPanel title="No matching conversations" message="Try another search or status. New support requests will appear here."/>:null}{items.map(t=><TouchableOpacity key={t.id} accessibilityRole="button" onPress={()=>open(t.id)} activeOpacity={0.85}><PremiumCard style={styles.card}><AppText style={styles.heading}>#{t.id} · {t.phone_hint}</AppText><View style={styles.row}><StatusPill label={t.status.replace(/_/g,' ')} color={t.status==='open'?colors.warning:colors.muted}/><AppText style={styles.meta}>{t.agent_name||'Unassigned'}</AppText></View>{t.last_message?<AppText style={styles.body} numberOfLines={2}>{t.last_message}</AppText>:null}</PremiumCard></TouchableOpacity>)}</>:<><Button title="Back to inbox" variant="secondary" size="sm" onPress={()=>{setActive(null);selected.current=null;load();}}/><PremiumCard style={styles.card}><AppText style={styles.heading}>Conversation #{active.ticket.id}</AppText><AppText style={styles.body}>{active.ticket.identity}</AppText><StatusPill label={active.ticket.status.replace(/_/g,' ')} color={colors.muted}/><AppText style={[styles.notice,{backgroundColor:active.ticket.window_open?colors.surfaceBlue:'#FFF8E6'}]}>{active.ticket.window_open?'24-hour reply window open':'Reply window closed. Customer must message again.'}</AppText><AppText style={styles.label}>Conversation status</AppText><ChoiceChips accessibilityLabel="Conversation status" value={active.ticket.status} onChange={status=>update({status})} disabled={saving} options={['open','in_progress','pending','resolved','closed']}/><Button title={['resolved','closed'].includes(active.ticket.status)?'Reopen conversation':'Resolve conversation'} variant="secondary" loading={saving} disabled={saving} onPress={()=>update({status:['resolved','closed'].includes(active.ticket.status)?'open':'resolved'})}/>{statusNotice?<AppText accessibilityLiveRegion="polite" style={styles.body}>{statusNotice}</AppText>:null}{senior?<SelectField label="Assigned support agent" value={agents.find(a=>Number(a.id)===Number(active.ticket.assigned_to))?.full_name||'Unassigned'} onPress={()=>!saving&&setAssignPicker(true)}/>:null}</PremiumCard>
 <SupportCustomerCard ticketId={active.ticket.id} whatsapp/>
 <PremiumSectionTitle title="Conversation history"/>{older?<Button title="Load older messages" variant="secondary" size="sm" onPress={async()=>{try{const r=await api.get('/whatsapp-support/'+active.ticket.id,{params:{before:older}});setActive(a=>a&&a.ticket.id===active.ticket.id?{...a,messages:mergeMessages(r.data.data.messages,a.messages)}:a);setOlder(r.data.data.older_cursor);}catch{setError('Could not load older messages. Retry.');}}}/>:null}
 {active.messages.map(m=><View key={m.id} onLayout={event=>showMessage(m.id,event.nativeEvent.layout.y)} style={[styles.message,{backgroundColor:m.is_admin?colors.surfaceBlue:colors.white}]}><AppText style={styles.messageLabel}>{m.is_admin?(m.author_name||'Amana RentalHub NG support'):'WhatsApp customer'}</AppText>{m.quoted_message?(m.quoted_message.id?<TouchableOpacity accessibilityRole="button" onPress={()=>openOriginal(m.quoted_message.id)} style={styles.quote}><AppText style={styles.messageLabel}>{m.quoted_message.author_name||'Original message'}</AppText><AppText numberOfLines={2}>{m.quoted_message.preview}</AppText></TouchableOpacity>:<AppText style={styles.meta}>Original message unavailable</AppText>):null}<AppText style={styles.body}>{m.message}</AppText>{m.media_kind?<WhatsAppAttachment ticketId={active.ticket.id} message={m}/>:null}<AppText style={styles.meta}>{new Date(m.created_at).toLocaleString()} · {m.whatsapp_delivery||'recorded'}</AppText>{m.can_quote&&active.ticket.window_open&&active.ticket.whatsapp_mode==='human'?<Button title="Reply" variant="secondary" size="sm" disabled={busy||Boolean(key.current)} onPress={()=>selectReply(m)}/>:null}</View>)}
 <View onLayout={event=>{composer.current=event.nativeEvent.layout.y;}}><PremiumCard style={styles.card}><PremiumSectionTitle title="Your reply" subtitle="Keep replies about the customer's support request."/>{replyTo?<View style={styles.quote}><AppText style={styles.messageLabel}>Replying to {replyTo.author_name||'message'}</AppText><AppText numberOfLines={2}>{replyTo.message}</AppText><Button title="Remove quote" variant="secondary" size="sm" disabled={busy||Boolean(key.current)} onPress={()=>setReplyTo(null)}/></View>:null}<Input label="Manual support reply" value={text} onChangeText={value=>{if(key.current){setError('Check the attempted send in history before composing another reply.');return;}setText(value);signalTyping(value);}} multiline maxLength={3000}/><View style={styles.switchRow}><Switch value={confirmed} onValueChange={setConfirmed} accessibilityLabel="I wrote this support reply myself"/><AppText style={[styles.body,{flex:1}]}>I wrote this support reply myself. No marketing or promotion.</AppText></View><Button title={key.current?'Check / retry same send':'Send human reply'} loading={busy} disabled={!confirmed||!text.trim()||!active.ticket.window_open||active.ticket.whatsapp_mode!=='human'} onPress={send}/>{key.current&&!busy?<Button title="Start another reply after checking history" variant="secondary" onPress={()=>{key.current=null;setText('');setReplyTo(null);setConfirmed(false);}}/>:null}</PremiumCard></View></>}
 </PremiumScreen><OptionPickerModal visible={assignPicker} title="Assign support agent" searchable options={agents.map(a=>({value:a.id,label:a.full_name+' · '+String(a.user_type||'Support agent').replace(/_/g,' ')}))} selectedValue={active?.ticket.assigned_to} onClose={()=>setAssignPicker(false)} onSelect={option=>{setAssignPicker(false);update({assigned_to:option.value});}}/></>;
}
const styles=StyleSheet.create({quote:{gap:4,padding:10,borderLeftWidth:3,borderColor:colors.blue,backgroundColor:colors.surfaceBlue,borderRadius:8},page:{gap:14},card:{gap:12,marginBottom:0},heading:{color:colors.ink,fontFamily:typography.semibold,fontSize:typeScale.base,lineHeight:24},label:{color:colors.ink,fontFamily:typography.medium,fontSize:typeScale.sm,lineHeight:21},body:{color:colors.text,fontSize:typeScale.reading,lineHeight:23},meta:{color:colors.muted,fontSize:typeScale.compact,lineHeight:19},notice:{color:colors.navySoft,backgroundColor:colors.surfaceBlue,padding:12,borderRadius:12,fontSize:typeScale.reading,lineHeight:23},row:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8},switchRow:{flexDirection:'row',alignItems:'center',gap:10},message:{gap:8,padding:14,borderRadius:16,borderWidth:1,borderColor:colors.border},messageLabel:{color:colors.muted,fontFamily:typography.semibold,fontSize:typeScale.compact,lineHeight:19}});
