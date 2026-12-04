import { Link } from 'react-router-dom';
import { BookOpen, GraduationCap, Star, UserRound } from 'lucide-react';
import type {
  AdvisorActionCard,
  AdvisorCard,
  AdvisorCourseCard,
  AdvisorTutorCard
} from '../../types/advisor.types';
import { courseTypeLabel, coursePriceLabel, formatRating, isCourseFull, safeInternalPath } from '../advisorChat.helpers';

function RatingBadge({ rating }: { rating: number | null }) {
  const text = formatRating(rating);
  if (!text) return <span className="advisor-card-muted">Chưa có đánh giá</span>;
  return (
    <span className="advisor-card-rating">
      <Star size={13} aria-hidden="true" /> {text}
    </span>
  );
}

export function CourseCardView({ card }: { card: AdvisorCourseCard }) {
  const full = isCourseFull(card);
  return (
    <article className="advisor-card advisor-card-course">
      <div className="advisor-card-head">
        <BookOpen size={16} aria-hidden="true" />
        <span className="advisor-card-type">{courseTypeLabel(card.course_type)}</span>
        {full && <span className="advisor-card-full">Hết chỗ</span>}
      </div>
      <h4 className="advisor-card-title">{card.title}</h4>
      <div className="advisor-card-meta">
        <span>{card.tutor_name}</span>
        <RatingBadge rating={card.rating} />
      </div>
      <div className="advisor-card-price">{coursePriceLabel(card)}</div>
      <Link className="advisor-card-button" to={safeInternalPath(card.url)}>
        Xem khóa học
      </Link>
    </article>
  );
}

export function TutorCardView({ card }: { card: AdvisorTutorCard }) {
  const detail = [card.university, card.major].filter(Boolean).join(' · ');
  return (
    <article className="advisor-card advisor-card-tutor">
      <div className="advisor-card-head">
        <UserRound size={16} aria-hidden="true" />
        <span className="advisor-card-type">Gia sư</span>
      </div>
      <h4 className="advisor-card-title">{card.full_name}</h4>
      <div className="advisor-card-meta">
        {detail && <span>{detail}</span>}
        <RatingBadge rating={card.rating} />
      </div>
      <Link className="advisor-card-button" to={safeInternalPath(card.url)}>
        Xem gia sư
      </Link>
    </article>
  );
}

export function ActionCardView({ card }: { card: AdvisorActionCard }) {
  return (
    <article className="advisor-card advisor-card-action">
      <div className="advisor-card-head">
        <GraduationCap size={16} aria-hidden="true" />
      </div>
      <Link className="advisor-card-button advisor-card-button-primary" to={safeInternalPath(card.url)}>
        {card.label}
      </Link>
    </article>
  );
}

export default function AdvisorCards({ cards }: { cards: readonly AdvisorCard[] }) {
  if (cards.length === 0) return null;
  return (
    <div className="advisor-cards">
      {cards.map((card, index) => {
        if (card.kind === 'course') return <CourseCardView key={`c-${card.course_id}`} card={card} />;
        if (card.kind === 'tutor') return <TutorCardView key={`t-${card.tutor_id}`} card={card} />;
        return <ActionCardView key={`a-${card.action}-${index}`} card={card} />;
      })}
    </div>
  );
}
