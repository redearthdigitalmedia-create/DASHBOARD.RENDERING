import { storage } from './storage';
import { runCsvExport } from './scheduler';
import { EmailService } from './email-service';

const LAST_BACKUP_KEY = 'last_backup_date';

let inFlight = false;
let lastConfirmedDate: string | null = null;

/**
 * Returns today's date (YYYY-MM-DD) in US Eastern time,
 * so "first open of the day" matches the studio's business day.
 */
function todayEastern(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
}

/**
 * Called on app open (first data load). If no backup has been sent today,
 * emails a CSV backup of all project data to the studio inbox.
 * Fire-and-forget: never blocks or fails the request that triggered it.
 */
export async function triggerDailyBackupIfNeeded(): Promise<void> {
  const today = todayEastern();

  // Fast path: already confirmed done today, or a backup is being sent right now
  if (inFlight || lastConfirmedDate === today) return;

  inFlight = true;
  try {
    const lastBackupDate = await storage.getAppSetting(LAST_BACKUP_KEY);
    if (lastBackupDate === today) {
      lastConfirmedDate = today;
      return;
    }

    console.log(`Daily backup: first app open of ${today} — generating backup...`);
    const csv = await runCsvExport();
    const emailService = new EmailService();
    await emailService.sendDataBackup(csv, today);

    await storage.setAppSetting(LAST_BACKUP_KEY, today);
    lastConfirmedDate = today;
    console.log(`Daily backup: completed for ${today}`);
  } catch (error) {
    // Do not mark today as done — next app open will retry
    console.error('Daily backup failed (will retry on next app open):', error);
  } finally {
    inFlight = false;
  }
}
