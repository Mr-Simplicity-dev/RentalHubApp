import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import AppText from '../common/AppText';
import Button from '../common/Button';
import Input from '../common/Input';
import OptionPickerModal from '../common/OptionPickerModal';
import SelectField from '../common/SelectField';
import { ActionRow, DashboardSection } from './DashboardKit';
import { shareNationalSupportReport } from '../../services/nationalSupportReportService';
import { REPORTS, QUICK_REPORTS } from '../../utils/nationalSupportReports.cjs';
import { getErrorMessage } from '../../utils/http';

const options = Object.entries(REPORTS).map(([value, report]) => ({ value, label: report.label }));

export default function NationalSupportReports({ role }) {
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [showCustom, setShowCustom] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [type, setType] = useState('tickets');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [message, setMessage] = useState('');

  const download = async (preset) => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setMessage('Preparing the CSV file…');
    try {
      const result = await shareNationalSupportReport({ role, preset, type, start, end });
      setMessage(result.rowCount ? '' : 'No matching records in the available report data.');
    } catch (error) {
      setMessage(getErrorMessage(error, 'Could not prepare the report. Please try again.'));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  return (
    <DashboardSection title="Download reports" subtitle="Choose a report to save or share as a CSV file.">
      {Object.entries(QUICK_REPORTS).map(([key, report]) => (
        <ActionRow key={key} id={`national-report-${key}`} destination={`national-report-${key}`} title={report.label} icon="download-outline" disabled={busy} onPress={() => void download(key)} />
      ))}
      <ActionRow id="national-report-custom" destination="national-report-custom" title={showCustom ? 'Hide custom report' : 'Custom report'} icon="options-outline"
        onPress={() => setShowCustom(!showCustom)} />
      {showCustom && (
        <View style={{ marginTop: 12 }}>
          <SelectField label="Report type" value={REPORTS[type].label} disabled={busy} onPress={() => setSelecting(true)} />
          <Input label="Start date (optional)" placeholder="YYYY-MM-DD" value={start} onChangeText={setStart}
            maxLength={10} editable={!busy} autoCorrect={false} />
          <Input label="End date (optional)" placeholder="YYYY-MM-DD" value={end} onChangeText={setEnd}
            maxLength={10} editable={!busy} autoCorrect={false} />
          <Button title="Download CSV" loading={busy} onPress={() => void download()} />
        </View>
      )}
      {message ? <AppText accessibilityLiveRegion="polite" style={{ marginTop: 10 }}>{message}</AppText> : null}
      {selecting && (
        <OptionPickerModal visible title="Choose report type" options={options} selectedValue={type}
          onClose={() => setSelecting(false)} onSelect={option => setType(option.value)} />
      )}
    </DashboardSection>
  );
}
