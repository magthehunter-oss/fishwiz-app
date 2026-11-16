import AsyncStorage from '@react-native-async-storage/async-storage';

const REPORT_COUNT_KEY = '@fishwiz_report_count';
export const FREE_REPORT_LIMIT = 3;

export async function getFreeReportsUsed(): Promise<number> {
  const val = await AsyncStorage.getItem(REPORT_COUNT_KEY);
  return val ? parseInt(val, 10) : 0;
}

export async function incrementReportCount(): Promise<void> {
  const current = await getFreeReportsUsed();
  await AsyncStorage.setItem(REPORT_COUNT_KEY, String(current + 1));
}

export async function canGenerateReport(isSubscribed: boolean): Promise<boolean> {
  if (isSubscribed) return true;
  const used = await getFreeReportsUsed();
  return used < FREE_REPORT_LIMIT;
}
