import { describe, expect, it } from 'vitest';
import {
  canAdminReassignApplication,
  canStudentSubmitEscrowPayment,
  evaluateTutorOfflineCardFlags,
  findTutorApplications,
  getApplicationStatusDisplay,
  isActiveApplicationStatus,
  isEscrowDeadlineExpired,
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

  it('disables student escrow payment button immediately once deadline expires', () => {
    const expired = isEscrowDeadlineExpired(
      '2026-12-16T10:00:00.000Z',
      new Date('2026-12-16T10:00:01.000Z').getTime(),
    );
    expect(expired).toBe(true);
    expect(
      canStudentSubmitEscrowPayment({
        classStatus: 'WAITING_PAYMENT',
        isStudentPaid: false,
        isDeadlineExpired: expired,
      }),
    ).toBe(false);
  });

  it('does not falsely label unassigned Tutor B as fee-expired when Student times out with Tutor A', () => {
    // Tutor B applied (PENDING), was never assigned (isAssignedToMe = false), class became EXPIRED because student did not pay
    const tutorBFlags = evaluateTutorOfflineCardFlags({
      classStatus: 'EXPIRED',
      isActiveOfflineClass: false,
      isAssignedToMe: false,
      myApplicationStatus: 'PENDING',
      isTutorPaid: false,
      isTutorRefunded: false,
      isDeadlineExpired: true,
    });

    expect(tutorBFlags.isAssignedSubTabMatch).toBe(false);
    expect(tutorBFlags.isOwnApplicationExpired).toBe(false);
    expect(tutorBFlags.isClassClosedUnselected).toBe(true);
    expect(tutorBFlags.isWaitingFee).toBe(false);

    // Also while class is WAITING_PAYMENT with Tutor A, Tutor B must NOT appear in "Lớp đã giao" or fee-expired
    const tutorBDuringWaiting = evaluateTutorOfflineCardFlags({
      classStatus: 'WAITING_PAYMENT',
      isActiveOfflineClass: false,
      isAssignedToMe: false,
      myApplicationStatus: 'PENDING',
      isTutorPaid: false,
      isTutorRefunded: false,
      isDeadlineExpired: true,
    });
    expect(tutorBDuringWaiting.isAssignedSubTabMatch).toBe(false);
    expect(tutorBDuringWaiting.isOwnApplicationExpired).toBe(false);
    expect(tutorBDuringWaiting.isWaitingFee).toBe(false);
  });

  it('correctly marks assigned Tutor A as fee-expired only when Tutor A actually failed to pay', () => {
    const tutorATimedOut = evaluateTutorOfflineCardFlags({
      classStatus: 'OPEN',
      isActiveOfflineClass: false,
      isAssignedToMe: false,
      myApplicationStatus: 'EXPIRED',
      isTutorPaid: false,
      isTutorRefunded: false,
      isDeadlineExpired: false,
    });

    expect(tutorATimedOut.isOwnApplicationExpired).toBe(true);
    expect(tutorATimedOut.isClassClosedUnselected).toBe(false);

    // Whereas if Tutor A PAID and got REFUNDED because Student timed out, Tutor A is NOT marked fee-expired
    const tutorARefunded = evaluateTutorOfflineCardFlags({
      classStatus: 'EXPIRED',
      isActiveOfflineClass: false,
      isAssignedToMe: false,
      myApplicationStatus: 'EXPIRED',
      isTutorPaid: false,
      isTutorRefunded: true,
      isDeadlineExpired: true,
    });
    expect(tutorARefunded.isOwnApplicationExpired).toBe(false);
    expect(tutorARefunded.isClassClosedUnselected).toBe(false);
  });
});

