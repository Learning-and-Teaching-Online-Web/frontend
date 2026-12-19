import { describe, expect, it } from 'vitest';
import {
  canAdminReassignApplication,
  canStudentSubmitEscrowPayment,
  classifyStudentOfflineSubTab,
  countStudentOfflineSubTabs,
  evaluateTutorOfflineCardFlags,
  findTutorApplications,
  getApplicationStatusDisplay,
  getRefundRequesterInfo,
  isActiveApplicationStatus,
  isEscrowDeadlineExpired,
  isReassignableApplicationStatus,
  isRefundProtectionExpired,
  matchesStudentClassSearch,
  pickDefaultStudentOfflineSubTab,
  resolveCurrentTutorEscrowState,
  sortStudentOfflineClasses,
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

  it('determines refund protection expiration accurately (hiding button after 7 days)', () => {
    const now = Date.parse('2026-12-20T10:00:00.000Z');
    expect(isRefundProtectionExpired('2026-12-21T10:00:00.000Z', now)).toBe(false);
    expect(isRefundProtectionExpired('2026-12-20T10:00:00.000Z', now)).toBe(false);
    expect(isRefundProtectionExpired('2026-12-20T09:59:59.000Z', now)).toBe(true);
    expect(isRefundProtectionExpired(null, now)).toBe(true);
    expect(isRefundProtectionExpired('invalid-date', now)).toBe(true);
  });

  it('resolves refund requester role, full name, and reason consistently', () => {
    const tutorReq = getRefundRequesterInfo({
      reason: 'Học viên thay đổi lịch liên tục',
      requester: {
        role: 'tutor',
        email: 'gs@example.com',
        tutor_profile: { full_name: 'Nguyễn Văn Gia Sư', tutor_code: 'GS7650' },
      },
    });
    expect(tutorReq.role).toBe('tutor');
    expect(tutorReq.roleLabel).toBe('Gia sư');
    expect(tutorReq.displayName).toBe('Nguyễn Văn Gia Sư (GS7650)');
    expect(tutorReq.reason).toBe('Học viên thay đổi lịch liên tục');

    const studentReq = getRefundRequesterInfo({
      reason: 'Gia sư không đến buổi đầu',
      requester: {
        role: 'student',
        email: 'hv@example.com',
        student_profile: { full_name: 'Trần Thị Học Viên' },
      },
    });
    expect(studentReq.role).toBe('student');
    expect(studentReq.roleLabel).toBe('Học viên');
    expect(studentReq.displayName).toBe('Trần Thị Học Viên');
  });

  it('matches student class search by class code (with/without MS:), subject, address, or tutor', () => {
    const item = {
      code: '89513',
      subject_name: 'Toán học',
      address_detail: '123 Lê Lợi',
      district: 'Quận 1',
      province: 'Hồ Chí Minh',
      tutor_name: 'Nguyễn Minh Quân',
    };
    expect(matchesStudentClassSearch(item, '')).toBe(true);
    expect(matchesStudentClassSearch(item, '89513')).toBe(true);
    expect(matchesStudentClassSearch(item, 'MS: 89513')).toBe(true);
    expect(matchesStudentClassSearch(item, 'ms:895')).toBe(true);
    expect(matchesStudentClassSearch(item, 'toán')).toBe(true);
    expect(matchesStudentClassSearch(item, 'Quận 1')).toBe(true);
    expect(matchesStudentClassSearch(item, 'Minh Quân')).toBe(true);
    expect(matchesStudentClassSearch(item, '99999')).toBe(false);
  });

  it('classifies student offline classes into 4 mutually-exclusive tabs with zero overlap', () => {
    const items = [
      { id: '1', status: 'WAITING_PAYMENT', is_active_offline_class: false },
      { id: '2', status: 'ACTIVE', is_active_offline_class: true, has_pending_refund: true },
      { id: '3', status: 'ACTIVE', is_active_offline_class: true },
      { id: '4', status: 'WAITING_TUTOR_CONFIRM', is_active_offline_class: false },
      { id: '5', status: 'OPEN', is_active_offline_class: false },
      { id: '6', status: 'PENDING_ADMIN', is_active_offline_class: false },
      { id: '7', status: 'CANCELLED', is_active_offline_class: true },
      { id: '8', status: 'EXPIRED', is_active_offline_class: false },
      { id: '9', status: 'REJECTED', is_active_offline_class: false },
    ];

    expect(classifyStudentOfflineSubTab(items[0])).toBe('WAITING_PAYMENT');
    expect(classifyStudentOfflineSubTab(items[1])).toBe('ASSIGNED');
    expect(classifyStudentOfflineSubTab(items[3])).toBe('OPEN');
    expect(classifyStudentOfflineSubTab(items[6])).toBe('CANCELLED');

    const counts = countStudentOfflineSubTabs(items);
    expect(counts).toEqual({
      WAITING_PAYMENT: 1,
      ASSIGNED: 2,
      OPEN: 3,
      CANCELLED: 3,
    });
    expect(counts.WAITING_PAYMENT + counts.ASSIGNED + counts.OPEN + counts.CANCELLED).toBe(items.length);
  });

  it('picks smart default tab and sorts items by urgency inside each tab', () => {
    expect(
      pickDefaultStudentOfflineSubTab({ WAITING_PAYMENT: 1, ASSIGNED: 2, OPEN: 1, CANCELLED: 3 }),
    ).toBe('WAITING_PAYMENT');
    expect(
      pickDefaultStudentOfflineSubTab({ WAITING_PAYMENT: 0, ASSIGNED: 2, OPEN: 1, CANCELLED: 3 }),
    ).toBe('ASSIGNED');
    expect(
      pickDefaultStudentOfflineSubTab({ WAITING_PAYMENT: 0, ASSIGNED: 0, OPEN: 1, CANCELLED: 3 }),
    ).toBe('OPEN');
    expect(
      pickDefaultStudentOfflineSubTab({ WAITING_PAYMENT: 0, ASSIGNED: 0, OPEN: 0, CANCELLED: 3 }),
    ).toBe('CANCELLED');

    // WAITING_PAYMENT sorted by earliest deadline first
    const waitingSorted = sortStudentOfflineClasses(
      [
        { id: 'later', status: 'WAITING_PAYMENT', payment_deadline: '2026-12-22T10:00:00Z', created_at: '2026-12-19T10:00:00Z' },
        { id: 'sooner', status: 'WAITING_PAYMENT', payment_deadline: '2026-12-20T10:00:00Z', created_at: '2026-12-18T10:00:00Z' },
      ],
      'WAITING_PAYMENT',
    );
    expect(waitingSorted.map((x) => x.id)).toEqual(['sooner', 'later']);

    // ASSIGNED puts pending refund first, then newest
    const assignedSorted = sortStudentOfflineClasses(
      [
        { id: 'normal-new', status: 'ACTIVE', is_active_offline_class: true, created_at: '2026-12-19T10:00:00Z' },
        { id: 'pending-ref', status: 'ACTIVE', is_active_offline_class: true, has_pending_refund: true, created_at: '2026-12-15T10:00:00Z' },
      ],
      'ASSIGNED',
    );
    expect(assignedSorted.map((x) => x.id)).toEqual(['pending-ref', 'normal-new']);

    // CANCELLED puts REJECTED first so student can edit & resubmit
    const cancelledSorted = sortStudentOfflineClasses(
      [
        { id: 'cancelled-new', status: 'CANCELLED', created_at: '2026-12-19T10:00:00Z' },
        { id: 'rejected-old', status: 'REJECTED', created_at: '2026-12-10T10:00:00Z' },
      ],
      'CANCELLED',
    );
    expect(cancelledSorted.map((x) => x.id)).toEqual(['rejected-old', 'cancelled-new']);
  });
});

