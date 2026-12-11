import { convertToParamMap } from '@angular/router';
import {
  EMPTY_APPOINTMENT_QUERY,
  readAppointmentQuery,
  writeAppointmentQuery,
} from './appointment-query';
import {
  APPOINTMENT_STATUSES,
  AppointmentStatus,
  allowedTransitions,
  availableActions,
  canReschedule,
  isAppointmentStatus,
} from './appointment.model';

const START = '2030-01-07T09:00:00+00:00';
const BEFORE = Date.parse(START) - 1;
const AFTER = Date.parse(START) + 1;

describe('appointment status rules', () => {
  it('recognizes only the API statuses', () => {
    expect(APPOINTMENT_STATUSES.every((status) => isAppointmentStatus(status))).toBe(true);
    expect(isAppointmentStatus('pending')).toBe(false);
    expect(isAppointmentStatus(null)).toBe(false);
  });

  it('mirrors the transitions the API allows', () => {
    expect(allowedTransitions('scheduled')).toEqual(['confirmed', 'cancelled']);
    expect(allowedTransitions('confirmed')).toEqual(['completed', 'cancelled', 'no_show']);
    for (const final of ['completed', 'cancelled', 'no_show'] as const) {
      expect(allowedTransitions(final)).toEqual([]);
    }
  });

  it('lets only appointments that hold a slot be rescheduled', () => {
    expect(canReschedule('scheduled')).toBe(true);
    expect(canReschedule('confirmed')).toBe(true);
    expect(canReschedule('completed')).toBe(false);
    expect(canReschedule('cancelled')).toBe(false);
    expect(canReschedule('no_show')).toBe(false);
  });
});

describe('availableActions', () => {
  const actions = (status: AppointmentStatus, now: number, isAdmin = false): readonly string[] =>
    availableActions({ status, starts_at: START }, isAdmin, now);

  it('offers confirming, cancelling and moving a scheduled appointment', () => {
    expect(actions('scheduled', BEFORE)).toEqual(['confirm', 'cancel', 'reschedule']);
  });

  it('holds back outcomes until the appointment has started', () => {
    expect(actions('confirmed', BEFORE, true)).toEqual(['cancel', 'reschedule']);
    expect(actions('confirmed', AFTER)).toEqual(['complete', 'cancel', 'reschedule']);
  });

  it('offers a no-show to administrators only', () => {
    expect(actions('confirmed', AFTER, true)).toEqual([
      'complete',
      'no_show',
      'cancel',
      'reschedule',
    ]);
    expect(actions('confirmed', AFTER, false)).not.toContain('no_show');
  });

  it('offers nothing for a finished appointment', () => {
    for (const status of ['completed', 'cancelled', 'no_show'] as const) {
      expect(actions(status, AFTER, true)).toEqual([]);
    }
  });
});

describe('appointment list query', () => {
  const read = (query: string) => readAppointmentQuery(convertToParamMap(parse(query)));

  function parse(query: string): Record<string, string> {
    return Object.fromEntries(new URLSearchParams(query));
  }

  it('reads valid filters', () => {
    expect(read('page=2&date=2030-01-07&provider_id=3&client_id=5&status=confirmed')).toEqual({
      page: 2,
      date: '2030-01-07',
      providerId: 3,
      clientId: 5,
      status: 'confirmed',
    });
  });

  it('ignores anything malformed', () => {
    expect(read('page=0&date=tomorrow&provider_id=x&client_id=-1&status=pending')).toEqual(
      EMPTY_APPOINTMENT_QUERY,
    );
  });

  it('leaves defaults out of the URL', () => {
    expect(writeAppointmentQuery(EMPTY_APPOINTMENT_QUERY)).toEqual({
      page: null,
      date: null,
      provider_id: null,
      client_id: null,
      status: null,
    });
    expect(
      writeAppointmentQuery({ ...EMPTY_APPOINTMENT_QUERY, page: 3, status: 'cancelled' }),
    ).toMatchObject({ page: 3, status: 'cancelled' });
  });
});
