import React,{useState} from 'react';
import {StyleSheet, View} from 'react-native';
import api from '../../services/api';
import { getErrorMessage } from '../../utils/http';
import { colors, radius } from '../../theme';
import AppText from '../common/AppText';
import AppTextInput from '../common/AppTextInput';
import { PremiumButton, PremiumCard } from '../common/PremiumLayout';

const base='/legal/internal/lawyer-transfers';
export default function LawyerTransfers(){
 const [open,setOpen]=useState(false),[data,setData]=useState(null),[id,setId]=useState('');
 const [candidate,setCandidate]=useState(null),[lawyer,setLawyer]=useState(null),[reason,setReason]=useState('');
 const [notes,setNotes]=useState({}),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const run=async fn=>{setBusy(true);setNotice('');try{await fn();}catch(error){setNotice(getErrorMessage(error,'Could not save the assignment request.'));}finally{setBusy(false);}};
 const load=async()=>setData((await api.get(base)).data);
 const find=()=>{setCandidate(null);setLawyer(null);void run(async()=>setCandidate((await api.get(base+'/candidates/'+Number(id))).data.data));};
 const submit=()=>void run(async()=>{await api.post(base,{client_id:candidate.customer.id,lawyer_id:lawyer,reason:reason.trim()});setCandidate(null);setId('');setReason('');await load();setNotice('Sent to Super Admin for approval.');});
 const review=(row,decision)=>void run(async()=>{await api.patch(base+'/'+row.id,{decision,note:notes[row.id]?.trim()});await load();setNotice(decision==='approved'?'Assignment approved. The lawyers were notified.':'Assignment request rejected.');});
 return <PremiumCard>
  <PremiumButton title="Internal lawyer assignments" variant="secondary" disabled={busy} onPress={()=>{setOpen(!open);if(!open)void run(load);}}/>
  {open&&<View style={styles.group}>
   <AppText>Send assignments and transfers to Super Admin. Existing case assignments remain with their case teams.</AppText>
   {notice&&<AppText accessibilityLiveRegion="polite">{notice}</AppText>}
   <AppTextInput accessibilityLabel="Customer ID" placeholder="Customer ID" style={styles.input} keyboardType="number-pad" value={id} onChangeText={text=>{setId(text);setCandidate(null);}}/>
   <PremiumButton title="Find customer" variant="secondary" disabled={busy||!/^\d+$/.test(id)} onPress={find}/>
   {candidate&&<View style={styles.group}>
    <AppText>{candidate.customer.full_name} · {candidate.customer.state||'Area not saved'}</AppText><AppText>Current platform lawyer {candidate.assigned?.full_name||'Unassigned'}</AppText>
    {candidate.lawyers.map(l=><PremiumButton key={l.id} title={l.full_name} variant={lawyer===l.id?'primary':'secondary'} onPress={()=>setLawyer(l.id)} disabled={busy}/>)}
    {!candidate.lawyers.length&&<AppText>No other eligible lawyers for this customer.</AppText>}
    <AppTextInput accessibilityLabel="Reason" placeholder="Reason" style={styles.input} value={reason} onChangeText={setReason} maxLength={1000}/>
    <PremiumButton title="Request approval" disabled={busy||!lawyer||!reason.trim()} onPress={submit}/>
   </View>}
   {data?.data.map(row=><View key={row.id} style={styles.record}>
    <AppText>{row.client_name} · {row.status}</AppText><AppText>{row.previous_lawyer||'Unassigned'} → {row.proposed_lawyer}</AppText><AppText>{row.reason}</AppText>
    {row.decision_note&&<AppText>Review note {row.decision_note}</AppText>}
    {data.can_review&&row.status==='pending'&&<>
     <AppTextInput accessibilityLabel="Review note" placeholder="Review note" style={styles.input} maxLength={1000} value={notes[row.id]||''} onChangeText={value=>setNotes(p=>({...p,[row.id]:value}))}/>
     <PremiumButton title="Approve" disabled={busy||!notes[row.id]?.trim()} onPress={()=>review(row,'approved')}/>
     <PremiumButton title="Reject" variant="secondary" disabled={busy||!notes[row.id]?.trim()} onPress={()=>review(row,'rejected')}/>
    </>}
   </View>)}
  </View>}
 </PremiumCard>;
}

const styles=StyleSheet.create({
 group:{gap:9,marginTop:10},
 record:{gap:7,borderRadius:radius.md,backgroundColor:colors.surface,padding:10},
 input:{borderRadius:radius.md,borderColor:colors.border,borderWidth:1,paddingHorizontal:10},
});
