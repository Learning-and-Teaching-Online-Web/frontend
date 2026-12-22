import React, { useEffect, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import TutorRefundPanel from '../../components/admin/TutorRefundPanel';
import { adminApi } from '../../services/adminApi';
import { isDuplicateRequestError } from '../../services/axiosClient';
import { useActionLock } from '../../hooks/useActionLock';
import { Eye, Check, X, FileText, Clock } from 'lucide-react';
import { toast } from 'react-toastify';
import { formatMoneyString } from '../../utils/formatters';

interface TutorItem {
  tutor_id: string;
  user_id: string;
  tutor_code?: string | null;
  full_name?: string | null;
  phone?: string | null;
  avatar_url?: string | null;
  date_of_birth?: string | null;
  gender?: string | null;
  hometown?: string | null;
  current_address?: string | null;
  id_card_front_url?: string | null;
  university?: string | null;
  major?: string | null;
  graduation_year?: number | null;
  current_role?: string | null;
  min_salary_requirement?: string | null;
  experience_years?: number | null;
  rating?: number | null;
  review_count?: number | null;
  teaching_mode?: string | null;
  verified_status: 'pending' | 'approved' | 'rejected';
  admin_note?: string | null;
  created_at?: string;
  bio?: string | null;
  user: {
    full_name: string;
    email: string;
    avatar_url: string | null;
    phone: string | null;
  };
}

interface Certificate {
  cert_id: string;
  title: string;
  file_url: string;
  status: 'pending' | 'approved' | 'rejected';
  admin_note: string | null;
}

const TutorVerification: React.FC = () => {
  const [tutors, setTutors] = useState<TutorItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [verifiedStatus, setVerifiedStatus] = useState('');
  const [pendingCount, setPendingCount] = useState<number>(0);
  
  // Detail selection
  const [selectedTutor, setSelectedTutor] = useState<TutorItem | null>(null);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [certsLoading, setCertsLoading] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [certNotes, setCertNotes] = useState<Record<string, string>>({});
  const [previewCert, setPreviewCert] = useState<Certificate | null>(null);
  const { isLocked, runWithLock } = useActionLock();

  // File type helpers
  const isImageFile = (url: string) => {
    if (!url) return false;
    if (url.startsWith('data:image/')) return true;
    return /\.(jpeg|jpg|png|gif|webp|svg)(\?.*)?$/i.test(url);
  };

  const isPdfFile = (url: string) => {
    if (!url) return false;
    if (url.startsWith('data:application/pdf')) return true;
    return /\.pdf(\?.*)?$/i.test(url);
  };

  const getSafeFileUrl = (url: string) => {
    if (!url) return '';
    if (url.startsWith('data:')) return url;
    return url;
  };

  const handleOpenCertFile = (fileUrl: string) => {
    if (!fileUrl) return;
    if (fileUrl.startsWith('data:')) {
      try {
        const arr = fileUrl.split(',');
        const mimeMatch = arr[0].match(/:(.*?);/);
        const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
        const bstr = atob(arr[1]);
        let n = bstr.length;
        const u8arr = new Uint8Array(n);
        while (n--) {
          u8arr[n] = bstr.charCodeAt(n);
        }
        const blob = new Blob([u8arr], { type: mime });
        const blobUrl = URL.createObjectURL(blob);
        window.open(blobUrl, '_blank');
      } catch (e) {
        console.error('Error opening base64 file:', e);
        toast.error('Không thể tải file này.');
      }
    } else {
      window.open(fileUrl, '_blank');
    }
  };

  const fetchPendingCount = async () => {
    try {
      const response = await adminApi.getTutors({ verifiedStatus: 'pending', page: 1, limit: 1 });
      if (response.success) {
        setPendingCount(response.total);
      }
    } catch (e) {
      // Ignore error
    }
  };

  const fetchTutors = async () => {
    setLoading(true);
    try {
      const response = await adminApi.getTutors({
        verifiedStatus: verifiedStatus || undefined,
        page,
        limit: 10
      });
      if (response.success) {
        setTutors(response.tutors);
        setTotal(response.total);
      } else {
        toast.error(response.error || 'Lấy danh sách gia sư thất bại.');
      }
    } catch (error) {
      toast.error('Lỗi kết nối máy chủ.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTutors();
    fetchPendingCount();
    setSelectedTutor(null);
    setCertificates([]);
  }, [page, verifiedStatus]);

  const handleSelectTutor = async (tutor: TutorItem) => {
    setSelectedTutor(tutor);
    setCertificates([]);
    setCertsLoading(true);
    setRejectReason(tutor.admin_note || '');
    setCertNotes({});
    try {
      const response = await adminApi.getTutorCertificates(tutor.tutor_id);
      if (response.success) {
        setCertificates(response.data);
      } else {
        toast.error('Không thể tải chứng chỉ của gia sư này.');
      }
    } catch (error) {
      toast.error('Lỗi khi kết nối tải chứng chỉ.');
    } finally {
      setCertsLoading(false);
    }
  };

  const handleVerifyTutor = async (tutorId: string, status: 'approved' | 'rejected', adminNote?: string) => {
    if (status === 'rejected' && !adminNote?.trim()) {
      toast.error('Vui lòng nhập lý do từ chối hồ sơ.');
      return;
    }
    await runWithLock(`verify-tutor-${tutorId}`, async () => {
      try {
        const response = await adminApi.updateTutorVerification(tutorId, status, adminNote?.trim());
        if (response.success) {
          toast.success(`Đã cập nhật trạng thái gia sư thành: ${status === 'approved' ? 'Đã duyệt' : 'Từ chối'}`);
          if (status === 'approved') {
            setRejectReason('');
          }
          fetchTutors();
          fetchPendingCount();
          if (selectedTutor?.tutor_id === tutorId) {
            const updatedTutor = { 
              ...selectedTutor, 
              verified_status: status, 
              admin_note: status === 'rejected' ? (adminNote?.trim() || null) : null 
            };
            setSelectedTutor(updatedTutor);
            await handleSelectTutor(updatedTutor);
          }
        } else {
          toast.error(response.error || 'Lỗi cập nhật hồ sơ.');
        }
      } catch (error) {
        if (isDuplicateRequestError(error)) return;
        toast.error('Lỗi hệ thống.');
      }
    });
  };

  const handleVerifyCertificate = async (certId: string, status: 'approved' | 'rejected', adminNote?: string) => {
    if (status === 'rejected' && !adminNote?.trim()) {
      toast.error('Vui lòng nhập lý do từ chối chứng chỉ.');
      return;
    }
    await runWithLock(`verify-cert-${certId}`, async () => {
      try {
        const response = await adminApi.updateCertificateStatus(certId, status, adminNote?.trim() || undefined);
        if (response.success) {
          toast.success(`Duyệt chứng chỉ thành công!`);
          if (selectedTutor) {
            await handleSelectTutor(selectedTutor);
          }
        } else {
          toast.error(response.error || 'Lỗi duyệt chứng chỉ.');
        }
      } catch (error) {
        if (isDuplicateRequestError(error)) return;
        toast.error('Lỗi hệ thống.');
      }
    });
  };

  const totalPages = Math.ceil(total / 10);

  return (
    <AdminLayout title="Quản lý & Duyệt hồ sơ Gia sư">
      <div style={{ display: 'grid', gridTemplateColumns: selectedTutor ? 'minmax(0, 1fr) minmax(0, 1fr)' : 'minmax(0, 1fr)', gap: '24px', alignItems: 'start' }}>
        
        {/* Tutor list block */}
        <div className="admin-card">
          <div className="admin-filters-bar" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <select
              className="admin-select-filter"
              value={verifiedStatus}
              onChange={(e) => { setVerifiedStatus(e.target.value); setPage(1); }}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="pending">Chờ duyệt</option>
              <option value="approved">Đã phê duyệt</option>
              <option value="rejected">Bị từ chối</option>
            </select>

            <div
              onClick={() => { setVerifiedStatus('pending'); setPage(1); }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                backgroundColor: pendingCount > 0 ? 'rgba(245, 158, 11, 0.15)' : 'rgba(255, 255, 255, 0.04)',
                border: `1px solid ${pendingCount > 0 ? 'rgba(245, 158, 11, 0.35)' : 'var(--admin-border)'}`,
                color: pendingCount > 0 ? '#fbbf24' : 'var(--admin-text-muted)',
                padding: '8px 14px',
                borderRadius: '10px',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                userSelect: 'none'
              }}
              title="Nhấp để xem danh sách hồ sơ Chờ duyệt"
            >
              <Clock size={16} />
              <span>Chờ duyệt: <strong>{pendingCount}</strong></span>
            </div>
          </div>

          {loading ? (
            <div style={{ color: 'var(--admin-text-muted)' }}>Đang tải danh sách hồ sơ...</div>
          ) : (
            <div className="admin-table-container">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Họ và tên</th>
                    <th>Email</th>
                    <th>Trạng thái</th>
                    <th style={{ textAlign: 'right' }}>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {tutors && tutors.length > 0 ? (
                    tutors.map((t) => (
                      <tr key={t.tutor_id} className={selectedTutor?.tutor_id === t.tutor_id ? 'active-row' : ''} style={{ backgroundColor: selectedTutor?.tutor_id === t.tutor_id ? 'rgba(99, 102, 241, 0.05)' : '' }}>
                        <td style={{ fontWeight: 600 }}>{t.user?.full_name || t.user?.email?.split('@')[0] || 'Gia sư'}</td>
                        <td>{t.user?.email}</td>
                        <td>
                          <span className={`admin-badge ${t.verified_status === 'approved' ? 'success' : t.verified_status === 'rejected' ? 'danger' : 'warning'}`}>
                            {t.verified_status === 'approved' ? 'Đã duyệt' : t.verified_status === 'rejected' ? 'Từ chối' : 'Chờ duyệt'}
                          </span>
                        </td>
                        <td>
                          <div className="admin-actions-cell" style={{ justifyContent: 'flex-end' }}>
                            <button onClick={() => handleSelectTutor(t)} className="admin-btn sm secondary">
                              <Eye size={14} />
                              <span>Xem</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4} style={{ textAlign: 'center', color: 'var(--admin-text-muted)', padding: '30px' }}>
                        Không có hồ sơ gia sư nào.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {totalPages > 1 && (
            <div className="admin-pagination">
              <button disabled={page === 1} onClick={() => setPage(p => Math.max(p - 1, 1))} className="admin-page-btn">
                Trang trước
              </button>
              <button disabled={page === totalPages} onClick={() => setPage(p => Math.min(p + 1, totalPages))} className="admin-page-btn">
                Trang sau
              </button>
            </div>
          )}
        </div>

        {/* Selected Tutor profile detail and certificate gallery */}
        {selectedTutor && (
          <div className="admin-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid var(--admin-border)', paddingBottom: '12px' }}>
              <div>
                <h2 style={{ fontSize: '18px', fontWeight: 600, margin: 0 }}>Hồ sơ Gia sư Chi tiết</h2>
                {selectedTutor.tutor_code && (
                  <span style={{ fontSize: '12px', color: '#6366f1', fontWeight: 700 }}>Mã số: {selectedTutor.tutor_code}</span>
                )}
              </div>
              <button onClick={() => setSelectedTutor(null)} className="admin-btn sm secondary">Đóng</button>
            </div>

            {/* Profile Header Row */}
            <div style={{ display: 'flex', gap: '16px', marginBottom: '20px', alignItems: 'center', background: 'rgba(255, 255, 255, 0.03)', padding: '14px', borderRadius: '10px', border: '1px solid var(--admin-border)' }}>
              <img 
                src={selectedTutor.avatar_url || selectedTutor.user?.avatar_url || 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=100&q=80'} 
                alt="Avatar"
                style={{ width: '64px', height: '64px', borderRadius: '50%', objectFit: 'cover', border: '2px solid #6366f1' }}
              />
              <div style={{ flex: 1 }}>
                <h3 style={{ fontSize: '17px', fontWeight: 700, margin: '0 0 4px 0', color: 'var(--admin-text-main)' }}>
                  {selectedTutor.full_name || selectedTutor.user?.full_name || selectedTutor.user?.email?.split('@')[0] || 'Gia sư'}
                </h3>
                <div style={{ fontSize: '13px', color: 'var(--admin-text-muted)', display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
                  <span>📧 Email: <strong style={{ color: 'var(--admin-text-main)' }}>{selectedTutor.user?.email}</strong></span>
                  <span>📞 SĐT: <strong style={{ color: 'var(--admin-text-main)' }}>{selectedTutor.phone || selectedTutor.user?.phone || 'Chưa cập nhật'}</strong></span>
                </div>
              </div>
            </div>

            {/* Comprehensive Tutor Attributes Grid */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '24px' }}>
              
              {/* Group 1: Chuyên môn & Học vấn */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
                <div>
                  <span style={{ fontSize: '11px', color: 'var(--admin-text-muted)', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Hiện là</span>
                  <div style={{ fontSize: '13px', background: 'rgba(255,255,255,0.02)', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--admin-border)', fontWeight: 600, color: '#818cf8' }}>
                    {selectedTutor.current_role || 'Chưa cập nhật'}
                  </div>
                </div>

                <div>
                  <span style={{ fontSize: '11px', color: 'var(--admin-text-muted)', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Trường Đại học / Cao đẳng</span>
                  <div style={{ fontSize: '13px', background: 'rgba(255,255,255,0.02)', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--admin-border)' }}>
                    {selectedTutor.university || 'Chưa cập nhật'}
                  </div>
                </div>

                <div>
                  <span style={{ fontSize: '11px', color: 'var(--admin-text-muted)', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Chuyên ngành</span>
                  <div style={{ fontSize: '13px', background: 'rgba(255,255,255,0.02)', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--admin-border)' }}>
                    {selectedTutor.major || 'Chưa cập nhật'}
                  </div>
                </div>

                <div>
                  <span style={{ fontSize: '11px', color: 'var(--admin-text-muted)', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Năm tốt nghiệp</span>
                  <div style={{ fontSize: '13px', background: 'rgba(255,255,255,0.02)', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--admin-border)' }}>
                    {selectedTutor.graduation_year || 'Chưa cập nhật'}
                  </div>
                </div>
              </div>

              {/* Group 2: Cá nhân & Địa điểm */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
                <div>
                  <span style={{ fontSize: '11px', color: 'var(--admin-text-muted)', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Ngày sinh & Giới tính</span>
                  <div style={{ fontSize: '13px', background: 'rgba(255,255,255,0.02)', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--admin-border)' }}>
                    {selectedTutor.date_of_birth ? new Date(selectedTutor.date_of_birth).toLocaleDateString('vi-VN') : 'Chưa cập nhật'} 
                    {' • '}
                    {selectedTutor.gender === 'male' ? 'Nam' : selectedTutor.gender === 'female' ? 'Nữ' : 'Khác'}
                  </div>
                </div>

                <div>
                  <span style={{ fontSize: '11px', color: 'var(--admin-text-muted)', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Nguyên quán</span>
                  <div style={{ fontSize: '13px', background: 'rgba(255,255,255,0.02)', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--admin-border)' }}>
                    {selectedTutor.hometown || 'Chưa cập nhật'}
                  </div>
                </div>

                <div>
                  <span style={{ fontSize: '11px', color: 'var(--admin-text-muted)', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Địa chỉ hiện tại / Khu vực dạy</span>
                  <div style={{ fontSize: '13px', background: 'rgba(255,255,255,0.02)', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--admin-border)' }}>
                    {selectedTutor.current_address || 'Chưa cập nhật'}
                  </div>
                </div>

                <div>
                  <span style={{ fontSize: '11px', color: 'var(--admin-text-muted)', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Số năm kinh nghiệm</span>
                  <div style={{ fontSize: '13px', background: 'rgba(255,255,255,0.02)', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--admin-border)', fontWeight: 600, color: '#34d399' }}>
                    {selectedTutor.experience_years ? `${selectedTutor.experience_years} năm kinh nghiệm` : 'Chưa cập nhật'}
                  </div>
                </div>
              </div>

              {/* Group 3: Hình thức & Lương yêu cầu */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
                <div>
                  <span style={{ fontSize: '11px', color: 'var(--admin-text-muted)', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Yêu cầu lương tối thiểu</span>
                  <div style={{ fontSize: '13px', background: 'rgba(255,255,255,0.02)', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--admin-border)', fontWeight: 700, color: '#f59e0b' }}>
                    {formatMoneyString(selectedTutor.min_salary_requirement)}
                  </div>
                </div>

                <div>
                  <span style={{ fontSize: '11px', color: 'var(--admin-text-muted)', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Hình thức giảng dạy</span>
                  <div style={{ fontSize: '13px', background: 'rgba(255,255,255,0.02)', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--admin-border)' }}>
                    {selectedTutor.teaching_mode === 'online' ? 'Chỉ dạy Trực tuyến (Online)' : selectedTutor.teaching_mode === 'offline' ? 'Chỉ dạy Trực tiếp (Offline)' : 'Linh hoạt (Online & Offline)'}
                  </div>
                </div>

                <div>
                  <span style={{ fontSize: '11px', color: 'var(--admin-text-muted)', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Đánh giá hệ thống</span>
                  <div style={{ fontSize: '13px', background: 'rgba(255,255,255,0.02)', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--admin-border)' }}>
                    ⭐ {selectedTutor.rating ? Number(selectedTutor.rating).toFixed(1) : '5.0'} ({selectedTutor.review_count || 0} đánh giá)
                  </div>
                </div>
              </div>



              {/* Group 5: Ảnh CCCD Mặt trước */}
              <div>
                <span style={{ fontSize: '11px', color: 'var(--admin-text-muted)', display: 'block', textTransform: 'uppercase', fontWeight: 600, marginBottom: '4px' }}>Ảnh CCCD / CMND Mặt trước</span>
                {selectedTutor.id_card_front_url ? (
                  <div style={{ background: 'rgba(255,255,255,0.02)', padding: '10px', borderRadius: '8px', border: '1px solid var(--admin-border)', display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <img 
                      src={selectedTutor.id_card_front_url} 
                      alt="CCCD Mặt trước"
                      style={{ width: '130px', height: '80px', objectFit: 'cover', borderRadius: '6px', border: '1px solid var(--admin-border)', cursor: 'pointer' }}
                      onClick={() => handleOpenCertFile(selectedTutor.id_card_front_url!)}
                      title="Nhấp để phóng to / xem ảnh gốc"
                    />
                    <div>
                      <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--admin-text-main)', display: 'block' }}>Ảnh xác thực định danh (CCCD)</span>
                      <button 
                        onClick={() => handleOpenCertFile(selectedTutor.id_card_front_url!)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '12px', color: 'var(--admin-primary)', textDecoration: 'underline', padding: 0, marginTop: '4px' }}
                      >
                        Xem/Mở ảnh gốc ↗
                      </button>
                    </div>
                  </div>
                ) : (
                  <div style={{ fontSize: '13px', color: 'var(--admin-text-muted)', background: 'rgba(255,255,255,0.02)', padding: '10px 14px', borderRadius: '6px', border: '1px solid var(--admin-border)', fontStyle: 'italic' }}>
                    Chưa tải lên ảnh CCCD mặt trước.
                  </div>
                )}
              </div>
            </div>

            {/* Verification decision for tutor profile */}
            <div style={{ background: 'rgba(99, 102, 241, 0.05)', padding: '16px', borderRadius: '12px', border: '1px solid rgba(99, 102, 241, 0.15)', marginBottom: '24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <span style={{ fontSize: '14px', fontWeight: 600 }}>Quyết định duyệt hồ sơ gia sư:</span>
                <span className={`admin-badge ${selectedTutor.verified_status === 'approved' ? 'success' : selectedTutor.verified_status === 'rejected' ? 'danger' : 'warning'}`}>
                  {selectedTutor.verified_status === 'approved' ? 'Đã duyệt tài khoản' : selectedTutor.verified_status === 'rejected' ? 'Đã từ chối tài khoản' : 'Đang chờ duyệt'}
                </span>
              </div>

              {selectedTutor.admin_note && (
                <div style={{ fontSize: '12px', background: 'rgba(239, 68, 68, 0.1)', color: '#f87171', padding: '8px 12px', borderRadius: '6px', border: '1px solid rgba(239, 68, 68, 0.2)', marginBottom: '12px' }}>
                  <strong>Lý do từ chối hiện tại:</strong> {selectedTutor.admin_note}
                </div>
              )}

              <div style={{ marginBottom: '12px' }}>
                <label style={{ fontSize: '12px', color: 'var(--admin-text-muted)', display: 'block', marginBottom: '4px', fontWeight: 500 }}>
                  Lý do từ chối hồ sơ (bắt buộc khi bấm Từ chối):
                </label>
                <textarea
                  rows={2}
                  placeholder="Nhập lý do chi tiết từ chối hồ sơ gia sư (ví dụ: Cần bổ sung ảnh CCCD rõ nét, cập nhật lại tiểu sử...)"
                  className="admin-search-input"
                  style={{ width: '100%', fontSize: '13px', padding: '8px 10px', resize: 'vertical' }}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  disabled={isLocked(`verify-tutor-${selectedTutor.tutor_id}`)}
                  onClick={() => handleVerifyTutor(selectedTutor.tutor_id, 'approved')}
                  className={`admin-btn ${selectedTutor.verified_status === 'approved' ? 'success' : 'secondary'} sm`}
                  style={{ flexGrow: 1, opacity: selectedTutor.verified_status === 'approved' ? 1 : 0.8 }}
                >
                  <Check size={16} />
                  <span>{isLocked(`verify-tutor-${selectedTutor.tutor_id}`) ? 'Đang xử lý...' : 'Duyệt hồ sơ (Đồng bộ bằng cấp)'}</span>
                </button>
                <button
                  type="button"
                  disabled={isLocked(`verify-tutor-${selectedTutor.tutor_id}`)}
                  onClick={() => handleVerifyTutor(selectedTutor.tutor_id, 'rejected', rejectReason)}
                  className={`admin-btn ${selectedTutor.verified_status === 'rejected' ? 'danger' : 'secondary'} sm`}
                  style={{ flexGrow: 1, opacity: selectedTutor.verified_status === 'rejected' ? 1 : 0.8 }}
                >
                  <X size={16} />
                  <span>{isLocked(`verify-tutor-${selectedTutor.tutor_id}`) ? 'Đang xử lý...' : 'Từ chối hồ sơ'}</span>
                </button>
              </div>
            </div>

            {/* Certificates section */}
            <h4 style={{ fontSize: '15px', fontWeight: 600, borderTop: '1px solid var(--admin-border)', paddingTop: '16px', marginBottom: '12px' }}>
              Bằng cấp / Chứng chỉ đính kèm
            </h4>

            {certsLoading ? (
              <div style={{ color: 'var(--admin-text-muted)' }}>Đang tải danh sách bằng cấp...</div>
            ) : certificates.length > 0 ? (
              <div className="cert-gallery">
                {certificates.map((cert) => (
                  <div key={cert.cert_id} className="cert-card">
                    <div className="cert-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>{cert.title}</span>
                      <button
                        onClick={() => setPreviewCert(cert)}
                        className="admin-btn sm secondary"
                        style={{ padding: '4px 8px', fontSize: '11px' }}
                        title="Xem trực tiếp trong Modal"
                      >
                        <Eye size={12} /> Xem
                      </button>
                    </div>
                    
                    {/* View Cert doc */}
                    <div 
                      className="cert-img-wrapper" 
                      onClick={() => setPreviewCert(cert)}
                      style={{ cursor: 'pointer', position: 'relative' }}
                      title="Nhấp để xem trước trực tiếp"
                    >
                      {isImageFile(cert.file_url) ? (
                        <img src={getSafeFileUrl(cert.file_url)} alt="Certificate Doc" className="cert-img" />
                      ) : isPdfFile(cert.file_url) ? (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: '8px', color: '#818cf8', background: 'rgba(99, 102, 241, 0.08)' }}>
                          <FileText size={42} />
                          <span style={{ fontSize: '12px', fontWeight: 600 }}>Tệp PDF (Nhấp để xem)</span>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: '8px', color: 'var(--admin-text-muted)' }}>
                          <FileText size={40} color="var(--admin-primary)" />
                          <span style={{ fontSize: '11px' }}>Tệp tài liệu minh chứng</span>
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
                      <span className={`admin-badge ${cert.status === 'approved' ? 'success' : cert.status === 'rejected' ? 'danger' : 'warning'}`}>
                        {cert.status === 'approved' ? 'Đã duyệt' : cert.status === 'rejected' ? 'Từ chối' : 'Chờ duyệt'}
                      </span>
                      <button 
                        onClick={() => handleOpenCertFile(cert.file_url)} 
                        style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '12px', color: 'var(--admin-primary)', textDecoration: 'underline', padding: 0 }}
                      >
                        Tải/Mở file gốc ↗
                      </button>
                    </div>

                    {cert.admin_note && (
                      <div style={{ fontSize: '12px', background: 'rgba(255,255,255,0.02)', padding: '6px 10px', borderRadius: '6px', border: '1px solid var(--admin-border)', color: 'var(--admin-text-muted)' }}>
                        Note: {cert.admin_note}
                      </div>
                    )}

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '12px' }}>
                      <input 
                        type="text" 
                        placeholder="Lý do từ chối/ghi chú..." 
                        className="admin-search-input"
                        style={{ minWidth: '100%', padding: '6px 10px', fontSize: '12px' }}
                        value={certNotes[cert.cert_id] || ''}
                        onChange={(e) => setCertNotes(prev => ({ ...prev, [cert.cert_id]: e.target.value }))}
                      />
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button type="button" disabled={isLocked(`verify-cert-${cert.cert_id}`)} onClick={() => handleVerifyCertificate(cert.cert_id, 'approved', certNotes[cert.cert_id])} className={`admin-btn ${cert.status === 'approved' ? 'success' : 'secondary'} sm`} style={{ flexGrow: 1, padding: '4px' }}>{isLocked(`verify-cert-${cert.cert_id}`) ? 'Đang xử lý...' : 'Duyệt'}</button>
                        <button type="button" disabled={isLocked(`verify-cert-${cert.cert_id}`)} onClick={() => handleVerifyCertificate(cert.cert_id, 'rejected', certNotes[cert.cert_id])} className={`admin-btn ${cert.status === 'rejected' ? 'danger' : 'secondary'} sm`} style={{ flexGrow: 1, padding: '4px' }}>Bỏ</button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ color: 'var(--admin-text-muted)', fontSize: '13px' }}>Gia sư này chưa đính kèm chứng chỉ nào.</div>
            )}

            <TutorRefundPanel tutorId={selectedTutor.tutor_id} />
          </div>
        )}
      </div>

      {/* PREVIEW CERTIFICATE LIGHTBOX MODAL */}
      {previewCert && (
        <div 
          className="modal-overlay" 
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.85)',
            backdropFilter: 'blur(8px)',
            zIndex: 99999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
          }}
          onClick={() => setPreviewCert(null)}
        >
          <div 
            className="modal-card" 
            style={{
              backgroundColor: '#111827',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              color: '#f3f4f6',
              borderRadius: '16px',
              width: '95vw',
              maxWidth: '1200px',
              height: '88vh',
              maxHeight: '92vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.8)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 24px', borderBottom: '1px solid rgba(255,255,255,0.1)', background: 'rgba(17, 24, 39, 0.9)', flexShrink: 0 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 600, color: '#a5b4fc', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <FileText size={20} />
                  <span>{previewCert.title}</span>
                </h3>
                <span style={{ fontSize: '12px', color: '#9ca3af' }}>Gia sư: {selectedTutor?.user?.full_name || selectedTutor?.user?.email?.split('@')[0] || 'Gia sư'}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span className={`admin-badge ${previewCert.status === 'approved' ? 'success' : previewCert.status === 'rejected' ? 'danger' : 'warning'}`}>
                  {previewCert.status === 'approved' ? 'Đã duyệt' : previewCert.status === 'rejected' ? 'Từ chối' : 'Chờ duyệt'}
                </span>
                <button 
                  onClick={() => setPreviewCert(null)}
                  style={{ background: 'rgba(255,255,255,0.1)', border: 'none', color: '#9ca3af', width: '32px', height: '32px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Content Preview */}
            <div style={{ flex: '1 1 0%', minHeight: 0, padding: '12px', display: 'flex', justifyContent: 'center', alignItems: 'center', background: '#0b0f19', overflow: 'hidden' }}>
              {isImageFile(previewCert.file_url) ? (
                <img 
                  src={getSafeFileUrl(previewCert.file_url)} 
                  alt={previewCert.title} 
                  style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: '8px', boxShadow: '0 10px 25px rgba(0,0,0,0.5)' }} 
                />
              ) : (
                <iframe 
                  src={getSafeFileUrl(previewCert.file_url)} 
                  style={{ width: '100%', height: '100%', border: 'none', borderRadius: '8px', background: '#ffffff' }} 
                  title={previewCert.title} 
                />
              )}
            </div>

            {/* Actions */}
            <div style={{ padding: '16px 24px', borderTop: '1px solid rgba(255,255,255,0.1)', background: 'rgba(17, 24, 39, 0.9)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
              <button 
                onClick={() => handleOpenCertFile(previewCert.file_url)} 
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#818cf8', fontSize: '13px', textDecoration: 'underline', fontWeight: 500 }}
              >
                ↗ Mở tab mới / Tải tệp gốc
              </button>
              <div style={{ display: 'flex', gap: '12px' }}>
                <button 
                  type="button"
                  disabled={isLocked(`verify-cert-${previewCert.cert_id}`)}
                  onClick={() => { handleVerifyCertificate(previewCert.cert_id, 'approved', certNotes[previewCert.cert_id]); setPreviewCert(null); }} 
                  className="admin-btn success sm"
                >
                  <Check size={14} /> Duyệt chứng chỉ
                </button>
                <button 
                  type="button"
                  disabled={isLocked(`verify-cert-${previewCert.cert_id}`)}
                  onClick={() => {
                    const note = certNotes[previewCert.cert_id];
                    if (!note?.trim()) {
                      toast.error('Vui lòng nhập lý do từ chối chứng chỉ.');
                      return;
                    }
                    handleVerifyCertificate(previewCert.cert_id, 'rejected', note);
                    setPreviewCert(null);
                  }} 
                  className="admin-btn danger sm"
                >
                  <X size={14} /> Từ chối chứng chỉ
                </button>
                <button onClick={() => setPreviewCert(null)} className="admin-btn secondary sm">Đóng</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default TutorVerification;
