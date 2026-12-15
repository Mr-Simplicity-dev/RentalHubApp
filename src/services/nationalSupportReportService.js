import api from './api';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { buildReportCsv, getReportRequest } from '../utils/nationalSupportReports.cjs';

export async function shareNationalSupportReport(options) {
  const report = getReportRequest(options);
  if (!(await Sharing.isAvailableAsync())) throw Error('Saving or sharing files is unavailable on this device.');

  const { data } = await api.get(report.path, { params: report.params });
  if (data?.success !== true || !Array.isArray(data.data)) throw Error('The report could not be loaded.');

  const { rowCount, csv } = buildReportCsv(data.data, report);
  if (!rowCount) return { rowCount };

  const folder = new Directory(Paths.cache, 'support-report-' + Date.now() + '-' + Math.random().toString(36).slice(2));
  folder.create();
  try {
    const file = new File(folder, report.filename);
    file.create({ overwrite: false });
    file.write('\uFEFF' + csv);
    await Sharing.shareAsync(file.uri, {
      mimeType: 'text/csv',
      UTI: 'public.comma-separated-values-text',
      dialogTitle: report.label,
    });
    return { rowCount };
  } finally {
    if (folder.exists) folder.delete();
  }
}
