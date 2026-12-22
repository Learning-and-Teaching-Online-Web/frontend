import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Star, Users, Heart } from 'lucide-react';
import { toast } from 'react-toastify';
import { tutorApi } from '../services/tutorApi';
import { favoriteApi } from '../services/favoriteApi';
import { isDuplicateRequestError } from '../services/axiosClient';
import { useActionLock } from '../hooks/useActionLock';
import authStorage from '../utils/authStorage';
import '../styles/InstructorList.css';

const InstructorList: React.FC = () => {
  const [tutors, setTutors] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [favoriteTutorIds, setFavoriteTutorIds] = useState<string[]>([]);
  const { isLocked, runWithLock } = useActionLock();

  const isAuthenticated = authStorage.isAuthenticated();
  const userRole = authStorage.getUserRole();
  const isTutorOrAdmin = userRole === 'tutor' || userRole === 'admin';

  useEffect(() => {
    const fetchTutors = async () => {
      try {
        setIsLoading(true);
        const res = await tutorApi.getAll();
        if (res && res.success && res.data) {
          setTutors(res.data);
        }
      } catch (err) {
        console.error('Error fetching tutors:', err);
      } finally {
        setIsLoading(false);
      }
    };

    const fetchFavorites = async () => {
      if (!isAuthenticated || isTutorOrAdmin) return;
      try {
        const res = await favoriteApi.getMyFavorites();
        if (res && res.success && Array.isArray(res.data)) {
          const ids = res.data.map((fav: any) => fav.tutor?.tutor_id).filter(Boolean);
          setFavoriteTutorIds(ids);
        }
      } catch (err) {
        console.error('Error fetching favorite tutors:', err);
      }
    };

    fetchTutors();
    fetchFavorites();
  }, [isAuthenticated, isTutorOrAdmin]);

  const handleToggleFavorite = async (tutorId: string, tutorName: string) => {
    if (!isAuthenticated) {
      toast.warning('Bạn cần đăng nhập với tài khoản Học viên để thêm gia sư yêu thích.');
      return;
    }

    if (isTutorOrAdmin) {
      toast.error('Chỉ tài khoản Học viên mới có thể lưu gia sư yêu thích.');
      return;
    }

    await runWithLock(`fav-${tutorId}`, async () => {
      const isFav = favoriteTutorIds.includes(tutorId);
      try {
        const res = await favoriteApi.toggleFavorite(tutorId);
        if (res && res.success) {
          if (isFav) {
            setFavoriteTutorIds(prev => prev.filter(id => id !== tutorId));
            toast.info(`Đã xóa ${tutorName} khỏi danh sách yêu thích.`);
          } else {
            setFavoriteTutorIds(prev => [...prev, tutorId]);
            toast.success(`Đã thêm ${tutorName} vào danh sách gia sư yêu thích! ❤️`);
          }
        } else {
          toast.error(res?.error || 'Không thể thực hiện thao tác.');
        }
      } catch (err: any) {
        if (isDuplicateRequestError(err)) return;
        console.error('Error toggling favorite:', err);
        toast.error(err.response?.data?.error || 'Có lỗi xảy ra khi lưu gia sư yêu thích.');
      }
    });
  };

  return (
    <div className="instructor-page">
      {/* Hero Banner */}
      <div className="instructor-hero">
        <div className="container">
          <div className="instructor-hero-content">
            <span className="instructor-hero-badge">Đội ngũ gia sư</span>
            <h1 className="instructor-hero-title">Gia Sư Của Chúng Tôi</h1>
            <p className="instructor-hero-desc">
              Học cùng những gia sư hàng đầu với nhiều năm kinh nghiệm thực chiến trong ngành
            </p>
          </div>
        </div>
        <div className="instructor-hero-wave" />
      </div>

      {/* Instructors Grid */}
      <div className="container instructor-container">
        {isLoading ? (
          <div className="instructor-loading">
            <div className="instructor-loading-spinner" />
            <p>Đang tải danh sách gia sư...</p>
          </div>
        ) : tutors.length === 0 ? (
          <div className="instructor-empty">
            <BookOpen size={64} strokeWidth={1} />
            <h3>Chưa có gia sư nào</h3>
            <p>Hệ thống đang cập nhật thêm gia sư. Vui lòng quay lại sau.</p>
            <Link to="/courses" className="instructor-back-btn">Xem Khóa Học</Link>
          </div>
        ) : (
          <div className="instructor-grid">
            {tutors.map((tutor) => {
              const name = tutor.full_name || tutor.user?.full_name || tutor.user?.email?.split('@')[0] || 'Gia sư';
              const avatar = tutor.avatar_url || tutor.user?.avatar_url;
              const initials = name.charAt(0).toUpperCase();
              const isFav = favoriteTutorIds.includes(tutor.tutor_id);

              return (
                <div key={tutor.tutor_id} className="instructor-card">
                  <div className="instructor-card-top">
                    {/* Favorite Button (only show for student / guest) */}
                    {!isTutorOrAdmin && (
                      <button
                        type="button"
                        disabled={isLocked(`fav-${tutor.tutor_id}`)}
                        onClick={() => handleToggleFavorite(tutor.tutor_id, name)}
                        title={isFav ? "Bỏ yêu thích" : "Yêu thích gia sư"}
                        style={{
                          position: 'absolute',
                          top: '12px',
                          right: '12px',
                          background: 'rgba(255, 255, 255, 0.95)',
                          border: 'none',
                          borderRadius: '50%',
                          width: '36px',
                          height: '36px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: isLocked(`fav-${tutor.tutor_id}`) ? 'not-allowed' : 'pointer',
                          opacity: isLocked(`fav-${tutor.tutor_id}`) ? 0.65 : 1,
                          boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
                          transition: 'all 0.2s ease',
                          zIndex: 2
                        }}
                      >
                        <Heart
                          size={18}
                          fill={isFav ? '#ef4444' : 'none'}
                          color={isFav ? '#ef4444' : '#64748b'}
                        />
                      </button>
                    )}

                    {/* Avatar */}
                    <Link to={`/instructors/${tutor.tutor_id}`} className="instructor-avatar-wrapper" style={{ textDecoration: 'none' }}>
                      {avatar ? (
                        <img
                          src={avatar}
                          alt={name}
                          className="instructor-avatar-img"
                        />
                      ) : (
                        <div className="instructor-avatar-placeholder">
                          {initials}
                        </div>
                      )}
                    </Link>
                  </div>

                  <div className="instructor-card-body">
                    <Link to={`/instructors/${tutor.tutor_id}`} style={{ textDecoration: 'none' }}>
                      <h3 className="instructor-name">{name}</h3>
                    </Link>
                    {tutor.current_role && (
                      <p className="instructor-spec">{tutor.current_role}</p>
                    )}
                    {tutor.university && !tutor.current_role && (
                      <p className="instructor-spec">{tutor.university}</p>
                    )}
                    {tutor.bio && (
                      <p className="instructor-bio">{tutor.bio}</p>
                    )}

                    {/* Stats */}
                    <div className="instructor-stats">
                      <div className="instructor-stat">
                        <Star size={15} fill="#ffb800" color="#ffb800" />
                        <span>{tutor.rating ? Number(tutor.rating).toFixed(1) : '5.0'}</span>
                      </div>
                      <div className="instructor-stat">
                        <Users size={15} color="var(--primary)" />
                        <span>{tutor.total_students || 0} học viên</span>
                      </div>
                      <div className="instructor-stat">
                        <BookOpen size={15} color="var(--primary)" />
                        <span>{tutor.total_courses || 0} khóa học</span>
                      </div>
                    </div>

                    {/* Link to detail profile of this tutor */}
                    <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                      <Link
                        to={`/instructors/${tutor.tutor_id}`}
                        className="instructor-view-courses"
                        style={{ flex: 1, margin: 0 }}
                      >
                        Xem hồ sơ gia sư
                      </Link>
                      {tutor.total_courses > 0 && (
                        <Link
                          to={`/courses?tutor_id=${tutor.tutor_id}`}
                          className="instructor-view-courses"
                          style={{
                            flex: '0 0 auto',
                            margin: 0,
                            background: '#f1f5f9',
                            borderColor: '#cbd5e1',
                            color: '#475569',
                            fontSize: '12px',
                            padding: '10px 12px'
                          }}
                          title="Xem danh sách khóa học của gia sư"
                        >
                          Khóa học ({tutor.total_courses})
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default InstructorList;
