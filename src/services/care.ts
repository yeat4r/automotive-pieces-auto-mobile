import type { Translate } from '@/i18n/translate';
import { reminderMoments, showDate, type VehicleCare } from '@/lib/care';
import type { SavedVehicle } from '@/store/garage';
import { useVehicleCare } from '@/store/vehicle-care';

import { track } from './analytics';
import { cancelReminders, mayNotify, remindersAvailable, scheduleReminder } from './notifications';

/**
 * The owner's numbers for one car, kept on this phone, and its reminders put
 * to match them: the old ones out, the new dates in. Leave to notify is asked
 * for here, when the owner has just said yes to being reminded.
 *
 * The numbers are kept first: whatever becomes of the reminders, what was
 * typed is not lost. `denied`: they are, and the phone will not remind
 * anybody.
 */
export async function keepCare(vehicle: SavedVehicle, patch: Partial<VehicleCare>, t: Translate): Promise<'kept' | 'reminding' | 'denied'> {
  const engine = vehicle.engineId;
  const { byEngine, set } = useVehicleCare.getState();
  const next: VehicleCare = { ...byEngine[engine], ...patch };
  set(engine, patch);
  await cancelReminders(next.reminderIds ?? []);
  let ids: string[] = [];
  let denied = false;
  const moments = next.remind && remindersAvailable ? reminderMoments(next) : [];
  if (moments.length) {
    if (await mayNotify({ ask: true })) {
      const car = `${vehicle.makeName} ${vehicle.modelName}`;
      const made = await Promise.all(moments.map((m) => scheduleReminder(m.at, t(`car.remind.${m.kind}.${m.when}`), t(`car.remind.body.${m.kind}`, { car, date: showDate(m.date) }), { engine })));
      ids = made.filter((id): id is string => id !== null);
    } else denied = true;
  }
  set(engine, { reminderIds: ids });
  track('maintenance_saved', {
    engineId: engine,
    fields: [next.mileageKm, next.oilChangeKm, next.oilIntervalKm, next.inspectionDue, next.insuranceDue].filter((v) => v !== undefined && v !== null).length,
    remind: Boolean(next.remind),
  });
  return denied ? 'denied' : ids.length ? 'reminding' : 'kept';
}
