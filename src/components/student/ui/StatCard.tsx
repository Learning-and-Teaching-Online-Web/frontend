import React from 'react';

interface StatCardProps {
  icon: React.ReactNode;
  colorClass: string; // 'courses' | 'lessons' | 'quiz' | 'hours' | 'wallet'
  label: string;
  value: string;
  onClick?: () => void;
  title?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  icon,
  colorClass,
  label,
  value,
  onClick,
  title
}) => {
  if (onClick) {
    return (
      <button
        type="button"
        className="stat-card stat-card-clickable"
        onClick={onClick}
        title={title || label}
      >
        <div className={`stat-icon ${colorClass}`}>
          {icon}
        </div>
        <div className="stat-info">
          <h4>{label}</h4>
          <span>{value}</span>
        </div>
      </button>
    );
  }

  return (
    <div className="stat-card" title={title}>
      <div className={`stat-icon ${colorClass}`}>
        {icon}
      </div>
      <div className="stat-info">
        <h4>{label}</h4>
        <span>{value}</span>
      </div>
    </div>
  );
};
