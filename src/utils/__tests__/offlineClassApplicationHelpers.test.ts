import { describe, expect, it } from 'vitest';
import {
  canAdminReassignApplication,
  findTutorApplications,
  getApplicationStatusDisplay,
  isActiveApplicationStatus,
  isReassignableApplicationStatus,
  resolveCurrentTutorEscrowState,
  type ClassApplicationLike,
} from '../offlineClassApplicationHelpers';

describe('offlineClassApplicationHelpers', () => {
  it('unlocks re-apply form when prior application of GS7536 is EXPIRED or CANCELLED', () => {
    const apps: ClassApplicationLike[] = [
      {
        application_id: 'app-gs7536-expired',
        applicant_phone: '0909123456',
        status: 'EXPIRED',
        tutor: { tutor_id: 'tutor-gs7536', full_name: 'Gia sư GS7536' },
      },
    ];

    const lookup = findTutorApplications(apps, 'tutor-gs7536', '0909123456');
    expect(lookup.activeApplication).toBeNull();
    expect(lookup.previousInactiveApplication?.application_id).toBe('app-gs7536-expired');
  });

  it('locks apply form when tutor has an active PENDING or APPROVED application', () => {
    const apps: ClassApplicationLike[] = [
      {
        application_id: 'app-gs7536-pending',
        applicant_phone: '0909123456',
        status: 'PENDING',
        tutor: { tutor_id: 'tutor-gs7536', full_name: 'Gia sư GS7536' },
      },
    ];

    const lookup = findTutorApplications(apps, 'tutor-gs7536', '0909123456');
    expect(lookup.activeApplication?.application_id).toBe('app-gs7536-pending');
    expect(lookup.previousInactiveApplication).toBeNull();
  });

  it('allows admin reassignment on OPEN classes for EXPIRED, CANCELLED, and REJECTED applications', () => {
    expect(isActiveApplicationStatus('PENDING')).toBe(true);
    expect(isActiveApplicationStatus('EXPIRED')).toBe(false);
    expect(isReassignableApplicationStatus('EXPIRED')).toBe(true);
    expect(isReassignableApplicationStatus('CANCELLED')).toBe(true);
    expect(isReassignableApplicationStatus('REJECTED')).toBe(true);

    expect(canAdminReassignApplication('OPEN', 'EXPIRED')).toBe(true);
    expect(canAdminReassignApplication('OPEN', 'CANCELLED')).toBe(true);
    expect(canAdminReassignApplication('OPEN', 'REJECTED')).toBe(true);
    expect(canAdminReassignApplication('WAITING_PAYMENT', 'EXPIRED')).toBe(false);
    expect(canAdminReassignApplication('OPEN', 'PENDING')).toBe(false);
  });

  it('maps application status badges accurately including EXPIRED and CANCELLED', () => {
    expect(getApplicationStatusDisplay('PENDING').label).toBe('CHỜ DUYỆT');
    expect(getApplicationStatusDisplay('APPROVED').label).toBe('ĐÃ CHỌN');
    expect(getApplicationStatusDisplay('EXPIRED').label).toBe('HẾT HẠN ĐÓNG PHÍ');
    expect(getApplicationStatusDisplay('CANCELLED').label).toBe('ĐÃ HỦY NHẬN LỚP');
    expect(getApplicationStatusDisplay('REJECTED').label).toBe('TỪ CHỐI');
  });

  it('keeps WAITING_PAYMENT round 2 payable even if historical payments contain REFUNDED/EXPIRED rows', () => {
    const state = resolveCurrentTutorEscrowState('WAITING_PAYMENT', 'PENDING', [
      { type: 'TUTOR_PLACEMENT_FEE', status: 'REFUNDED' },
      { type: 'TUTOR_PLACEMENT_FEE', status: 'PENDING' },
    ]);

    expect(state.isTutorPaid).toBe(false);
    expect(state.isTutorRefunded).toBe(false);
  });
});

