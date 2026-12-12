import React from 'react';

export interface StudentCodeBadgeProps {
  studentCode?: string | null;
  studentId?: string;
}

export const StudentCodeBadge: React.FC<StudentCodeBadgeProps> = ({
  studentCode,
  studentId
}) => {
  const hasCode = Boolean(studentCode && studentCode.trim());

  return (
    <span
      data-testid={studentId ? `student-code-badge-${studentId}` : 'student-code-badge'}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '2px 8px',
        borderRadius: '6px',
        fontSize: '11px',
        fontWeight: 700,
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
        letterSpacing: '0.3px',
        backgroundColor: hasCode ? '#eef2ff' : '#f1f5f9',
        color: hasCode ? '#3730a3' : '#64748b',
        border: hasCode ? '1px solid #c7d2fe' : '1px solid #cbd5e1',
        whiteSpace: 'nowrap'
      }}
    >
      {hasCode ? studentCode : 'Chưa cấp mã'}
    </span>
  );
};

export default StudentCodeBadge;

