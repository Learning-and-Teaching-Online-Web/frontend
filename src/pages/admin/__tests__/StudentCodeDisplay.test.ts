import React from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { DashboardSidebar } from '../../../components/student/DashboardSidebar';
import { ProfileTab } from '../../../components/student/tabs/ProfileTab';
import { BookingsTab } from '../../../components/teacher/tabs/BookingsTab';
import { initialStudentProfile, type StudentProfile } from '../../../data/mockStudentData';
import { StudentManagementContent, type StudentItem } from '../StudentManagement';

const SAMPLE_STUDENTS: StudentItem[] = [
  {
    user_id: 'u-stu-1',
    email: 'an.nguyen@example.com',
    full_name: 'Nguyễn Văn An',
    phone: '0901234567',
    avatar_url: null,
    student_code: 'HV482910',
    role: 'student',
    status: 'active',
    created_at: '2026-12-01T10:00:00.000Z',
    student_profile: {
      student_code: 'HV482910',
      grade_level: 'grade_12',
    },
  },
  {
    user_id: 'u-stu-2',
    email: 'legacy@example.com',
    full_name: 'Học viên Cũ',
    phone: null,
    avatar_url: null,
    student_code: null,
    role: 'student',
    status: 'active',
    created_at: '2026-11-15T10:00:00.000Z',
    student_profile: {
      student_code: null,
      grade_level: 'grade_10',
    },
  },
];

describe('Hiển thị Mã Học Viên ở Gia sư, Hồ sơ Học viên & Admin [FE-STU-02]', () => {
  it('Test Case 1a: BookingsTab (Gia sư) hiển thị badge HVxxxxxx và fallback "Chưa cấp mã"', () => {
    const html = renderToString(
      React.createElement(BookingsTab, {
        bookings: [
          {
            booking_id: 'bk-1',
            student_id: 'st-1',
            total_amount: 500000,
            status: 'confirmed',
            student: {
              student_code: 'HV482910',
              full_name: 'Nguyễn Văn An',
              user: { email: 'an.nguyen@example.com', student_code: 'HV482910' },
            },
            course: { title: 'Toán 12 Nâng Cao' },
            schedule: { start_time: '2026-12-12T19:00:00.000Z' },
          },
          {
            booking_id: 'bk-2',
            student_id: 'st-2',
            total_amount: 300000,
            status: 'pending',
            student: {
              student_code: null,
              full_name: 'Học viên Cũ',
              user: { email: 'legacy@example.com', student_code: null },
            },
            course: { title: 'Vật Lý 10' },
            schedule: { start_time: '2026-12-13T19:00:00.000Z' },
          },
        ],
        formatVND: (n) => `${n.toLocaleString('vi-VN')}đ`,
        formatDateString: (s) => s,
        handleConfirmBooking: vi.fn(),
        handleCancelBooking: vi.fn(),
      }),
    );

    expect(html).toContain('Nguyễn Văn An');
    expect(html).toContain('HV482910');
    expect(html).toContain('Học viên Cũ');
    expect(html).toContain('Chưa cấp mã');
  });

  it('Test Case 1b: StudentManagement (Admin) hiển thị cột Mã HV, badge HVxxxxxx, fallback "Chưa cấp mã" và modal chi tiết', () => {
    const html = renderToString(
      React.createElement(StudentManagementContent, {
        students: SAMPLE_STUDENTS,
        total: SAMPLE_STUDENTS.length,
        loading: false,
        page: 1,
        limit: 10,
        search: '',
        status: '',
        selectedStudent: SAMPLE_STUDENTS[0],
        onSearchChange: vi.fn(),
        onStatusChange: vi.fn(),
        onPageChange: vi.fn(),
        onSearchSubmit: vi.fn(),
        onSelectStudent: vi.fn(),
        onToggleStatus: vi.fn(),
      }),
    );

    expect(html).toContain('Mã HV');
    expect(html).toContain('HV482910');
    expect(html).toContain('Chưa cấp mã');
    expect(html).toContain('Tìm kiếm Học viên theo Mã HV (HVxxxxxx), Tên hoặc Email...');
    expect(html).toContain('Hồ sơ chi tiết Học viên');
    expect(html).toContain('Mã học viên');
  });

  it('ProfileTab & DashboardSidebar (Học viên) hiển thị trường Mã học viên (chỉ đọc + nút sao chép) và fallback', () => {
    const studentProfile: StudentProfile = {
      ...initialStudentProfile,
      student_id: 'st-1',
      student_code: 'HV482910',
      fullName: 'Nguyễn Văn An',
      email: 'an.nguyen@example.com',
    };

    const profileHtml = renderToString(
      React.createElement(ProfileTab, {
        profile: studentProfile,
        formState: {
          formName: studentProfile.fullName,
          formPhone: '',
          formGender: 'male',
          formDateOfBirth: '',
          formGrade: 'Lớp 12',
          formAcademicLevel: 'Giỏi',
          formProvince: '',
          formDistrict: '',
          formAddressDetail: '',
        },
        formSetters: {
          setFormName: vi.fn(),
          setFormPhone: vi.fn(),
          setFormGender: vi.fn(),
          setFormDateOfBirth: vi.fn(),
          setFormGrade: vi.fn(),
          setFormAcademicLevel: vi.fn(),
          setFormProvince: vi.fn(),
          setFormDistrict: vi.fn(),
          setFormAddressDetail: vi.fn(),
        },
        handlers: { handleProfileSubmit: vi.fn() },
      }),
    );

    expect(profileHtml).toContain('Mã học viên');
    expect(profileHtml).toContain('value="HV482910"');
    expect(profileHtml).toContain('Sao chép');

    const fallbackProfileHtml = renderToString(
      React.createElement(ProfileTab, {
        profile: { ...studentProfile, student_code: null },
        formState: {
          formName: 'Học viên Cũ',
          formPhone: '',
          formGender: 'male',
          formDateOfBirth: '',
          formGrade: 'Lớp 10',
          formAcademicLevel: 'Khá',
          formProvince: '',
          formDistrict: '',
          formAddressDetail: '',
        },
        formSetters: {
          setFormName: vi.fn(),
          setFormPhone: vi.fn(),
          setFormGender: vi.fn(),
          setFormDateOfBirth: vi.fn(),
          setFormGrade: vi.fn(),
          setFormAcademicLevel: vi.fn(),
          setFormProvince: vi.fn(),
          setFormDistrict: vi.fn(),
          setFormAddressDetail: vi.fn(),
        },
        handlers: { handleProfileSubmit: vi.fn() },
      }),
    );
    expect(fallbackProfileHtml).toContain('value="Chưa cấp mã"');

    const sidebarHtml = renderToString(
      React.createElement(DashboardSidebar, {
        profile: studentProfile,
        activeTab: 'profile',
        onTabChange: vi.fn(),
        onLogout: vi.fn(),
        quizCount: 0,
        favoriteCount: 0,
      }),
    );
    expect(sidebarHtml).toContain('Mã HV: HV482910');
  });
});
