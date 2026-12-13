import React, { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import api from '../../services/api';
import { colors, radius, typography } from '../../theme';
import AppText from '../common/AppText';
import AppTextInput from '../common/AppTextInput';
import { PremiumButton, PremiumCard } from '../common/PremiumLayout';
import { getErrorMessage } from '../../utils/http';

const base='/super/analytics';
const count=value=>Number(value ?? 0).toLocaleString('en-NG');
const choices=[['suspend','Suspend'],['classify','Classify'],['restore','Restore']];

function Choice({ label, selected, onPress }) {
  return <Pressable accessibilityRole="button" accessibilityState={{selected}} style={[styles.choice, selected && styles.selected]} onPress={onPress}><AppText>{label}</AppText></Pressable>;
}


const overdueQueues = [['grace','Rent grace periods'], ['migration','State migration'], ['lawyer','Lawyer assignments']];

function formatWait(minutes) {
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours}h ${minutes % 60}m` : `${Math.floor(hours / 24)}d ${hours % 24}h`;
}

function OverdueRequests() {
  const [group, setGroup] = useState('grace');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let current = true;
    setResult(null);
    setError('');
    api.get(`${base}/overdue/${group}`, { params: { page } })
      .then(({ data }) => { if (current) setResult(data.data); })
      .catch(error => { if (current) setError(getErrorMessage(error, 'Could not load overdue requests.')); });
    return () => { current = false; };
  }, [group, page, revision]);

  return <View style={styles.block}>
    <AppText style={styles.title}>Overdue requests</AppText>
    <View style={styles.row}>
      {overdueQueues.map(([value, label]) => <Choice key={value} label={label}
        selected={group === value} onPress={() => { setGroup(value); setPage(1); }} />)}
    </View>
    {error ? <View>
      <AppText>{error}</AppText>
      <Choice label="Retry" onPress={() => setRevision(value => value + 1)} />
    </View> : !result ? <AppText>Loading overdue requests…</AppText> : <>
      <AppText style={styles.meta}>{count(result.total)} overdue · {result.overdue_hours} hours allowed for the current step</AppText>
      {result.requests.length === 0 && <AppText>{page === 1 ? 'No overdue requests.' : 'No requests on this page.'}</AppText>}
      {result.requests.map(row => <View key={row.id} style={styles.block}>
        <AppText style={styles.title}>{row.full_name || 'User'} · #{row.user_id}</AppText>
        <AppText>{row.stage}{row.from_state && row.to_state ? ` · ${row.from_state} → ${row.to_state}` : ''}</AppText>
        <AppText style={styles.meta}>Waiting {formatWait(row.waited_minutes)}</AppText>
      </View>)}
      {(page > 1 || page * result.page_size < result.total) && <View style={styles.row}>
        {page > 1 && <Choice label="Previous" onPress={() => setPage(page - 1)} />}
        <AppText>Page {page}</AppText>
        {page * result.page_size < result.total && <Choice label="Next" onPress={() => setPage(page + 1)} />}
      </View>}
    </>}
  </View>;
}

export default function OperationsAnalytics({ data }) {
  const [mode,setMode]=useState(null);
  const [team,setTeam]=useState(null);
  const [userId,setUserId]=useState('');
  const [action,setAction]=useState('suspend');
  const [category,setCategory]=useState('policy_violation');
  const [reason,setReason]=useState('');
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const [roster,setRoster]=useState({teams:[],members:[]});
  const loadRoster=async()=>{
    try { setRoster((await api.get(base+'/fumigator-roster')).data.data); }
    catch(error) { setNotice(getErrorMessage(error,'Could not load the roster.')); }
  };
  useEffect(()=>{if(mode==='roster')void loadRoster();},[mode]);
  if(!data)return null;
  const save=async(removeId)=>{
    setBusy(true);setNotice('');
    try{
      if(mode==='roster'){
        if(removeId)await api.delete(base+'/fumigator-roster/'+removeId);
        else await api.put(base+'/fumigator-roster/'+Number(userId),{team_id:team});
        await loadRoster();
        setNotice('Roster updated. Refresh Analytics to see the new total.');
      }else{
        const res=await api.patch(base+'/customer-suspension/'+Number(userId),{action,category,reason:reason.trim()});
        setNotice(res.data.message);setReason('');
      }
      setUserId('');
    }catch(error){setNotice(getErrorMessage(error,'Could not save this update.'));}
    finally{setBusy(false);}
  };
  const workforce=data.workforce || {};
  const move=data.move_ins || {};
  const client = data.client_services;
  const following = client ? [
    ['Rent grace periods', [['Applicants',client.grace.applicants],['Requests',client.grace.requests],['Granted by landlord',client.grace.granted],['Awaiting admin',client.grace.awaiting_admin],['Awaiting landlord',client.grace.awaiting_landlord]]],
    ['State migration', [['Applicants',client.state_moves.applicants],['Requests',client.state_moves.requests],['Approved',client.state_moves.approved],['Applied',client.state_moves.applied],['Pending',client.state_moves.pending]]],
    ['Platform lawyer records', [['Total',client.platform.registered],['Active',client.platform.active],['Approved applicants',client.platform.approved_applicants],['Manual entries',client.platform.manual]]],
    ['Lawyer assistance requests', [['Applicants',client.lawyer_requests.applicants],['Requests',client.lawyer_requests.requests],['Assigned requests',client.lawyer_requests.assigned_requests],['Assigned applicants',client.lawyer_requests.assigned_clients]]],
    ['Paid platform lawyer access', [['Customers with paid access',client.coverage.paid_clients],['With active platform assignment',client.coverage.assigned_clients]]],
  ] : [];

  return (
    <PremiumCard>
      <AppText style={styles.title}>Service operations and account safety</AppText>
      <AppText style={styles.meta}>Requests use Nigeria time. The selected range applies to completions, confirmed move-ins and suspension history.</AppText>
      {Object.entries({transport:'Transport',fumigation:'Fumigation',cleaning:'Cleaning'}).map(([key,label])=>{
        const v=data.services?.[key]||{};
        return <View key={key} style={styles.block}>
          <AppText style={styles.title}>{label} · {count(v.completed)} completed</AppText>
          <AppText>Requests today {count(v.today)} · Week {count(v.week)} · Month {count(v.month)}</AppText>
          {v.completed_date_unknown>0 && <AppText style={styles.meta}>{count(v.completed_date_unknown)} older completions have no saved completion date.</AppText>}
        </View>;
      })}
      <View style={styles.block}>
        <AppText style={styles.title}>Staff</AppText>
        <AppText>Registered drivers {count(workforce.drivers)} · Available {count(workforce.available_drivers)}</AppText>
        <AppText>Fumigation teams {count(workforce.fumigation_teams)} · Rostered fumigators {count(workforce.fumigators)}</AppText>
      </View>
      <View style={styles.block}><AppText style={styles.title}>Confirmed move-ins</AppText>
        <AppText>Move-ins {count(move.confirmed)} · Unique tenants {count(move.tenants)} · Landlords {count(move.landlords)}</AppText></View>
      <OverdueRequests />
      {following.map(([title,values])=><View key={title} style={styles.block}><AppText style={styles.title}>{title}</AppText>{values.map(([label,value])=><AppText key={label}>{label} {count(value)}</AppText>)}</View>)}
      {['tenant','landlord'].map(role=>{
        const v=data.suspensions?.[role]||{};
        return <View key={role} style={styles.block}>
          <AppText style={styles.title}>{role==='tenant'?'Tenant':'Landlord'} suspensions</AppText>
          <AppText>Currently suspended for violations {count(v.current_violations)}</AppText>
          <AppText>Suspended for violations in range {count(v.period_violations)} · Unclassified {count(v.unclassified)}</AppText>
        </View>;
      })}
      <View style={styles.row}>
        <Choice label="Fumigator roster" selected={mode==='roster'} onPress={()=>{setMode(mode==='roster'?null:'roster');setNotice('');}} />
        <Choice label="Customer suspensions" selected={mode==='suspension'} onPress={()=>{setMode(mode==='suspension'?null:'suspension');setNotice('');}} />
      </View>
      {mode && <View style={styles.block}>
        <AppTextInput accessibilityLabel="User ID" placeholder="User ID" style={styles.input} keyboardType="number-pad" value={userId} onChangeText={setUserId} />
        {mode==='roster' ? <View style={styles.row}>{roster.teams.map(t=><Choice key={t.id} label={t.name} selected={team===t.id} onPress={()=>setTeam(t.id)}/>)}</View> : <>
          <View style={styles.row}>{choices.map(([key,label])=><Choice key={key} label={label} selected={action===key} onPress={()=>setAction(key)}/>)}</View>
          {action!=='restore' && <View style={styles.row}>
            <Choice label="Policy violation" selected={category==='policy_violation'} onPress={()=>setCategory('policy_violation')}/>
            <Choice label="Other reason" selected={category==='other'} onPress={()=>setCategory('other')}/>
          </View>}
          <AppTextInput accessibilityLabel="Reason" placeholder="Reason" multiline maxLength={2000} style={styles.input} value={reason} onChangeText={setReason} />
        </>}
        <PremiumButton title="Save" disabled={busy||!/^\d+$/.test(userId)||(mode==='roster'?!team:!reason.trim())} onPress={()=>save(null)} />
        {notice && <AppText accessibilityLiveRegion="polite" style={styles.meta}>{notice}</AppText>}
      </View>}
      {mode==='roster' && roster.members.map(m=><View key={m.user_id} style={styles.block}>
        <AppText>{m.full_name} · #{m.user_id} · {m.team_name}</AppText>
        <PremiumButton title="Remove from roster" variant="secondary" disabled={busy} onPress={()=>Alert.alert('Remove this worker from the roster?',undefined,[{text:'Cancel',style:'cancel'},{text:'Remove',style:'destructive',onPress:()=>save(m.user_id)}])} />
      </View>)}
    </PremiumCard>
  );
}

const styles=StyleSheet.create({
  title:{color:colors.ink,fontFamily:typography.semibold},
  meta:{color:colors.muted,marginTop:4},
  block:{backgroundColor:colors.surface,borderRadius:radius.md,marginTop:8,padding:10,gap:5},
  row:{flexDirection:'row',flexWrap:'wrap',gap:7,marginTop:8},
  choice:{borderColor:colors.border,borderWidth:1,borderRadius:radius.md,padding:9,minHeight:44,justifyContent:'center'},
  selected:{backgroundColor:colors.surfaceBlue,borderColor:colors.blue},
  input:{borderColor:colors.border,borderWidth:1,borderRadius:radius.md,paddingHorizontal:10},
});
