import React from 'react';
import { Routes, Route } from 'react-router-dom';
import HomePage from '../pages/HomePage';
import CourseList from '../pages/CourseList';
import CourseDetail from '../pages/CourseDetail';
import BlogList from '../pages/BlogList';
import BlogDetail from '../pages/BlogDetail';
import AuthPage from '../pages/AuthPage';
import VerifyEmailPage from '../pages/VerifyEmailPage';
import ResetPasswordPage from '../pages/ResetPasswordPage';
import FaqPage from '../pages/FaqPage';
import PoliciesPage from '../pages/PoliciesPage';
import ContactPage from '../pages/ContactPage';
import StudentDashboard from '../pages/StudentDashboard';
import InstructorList from '../pages/InstructorList';
import InstructorDetail from '../pages/InstructorDetail';
import TeacherDashboard from '../components/TeacherDashboard';
import NotFoundPage from '../pages/NotFoundPage';
import ProtectedRoute from '../components/ProtectedRoute';

// Admin pages
import AdminLogin from '../pages/admin/AdminLogin';
import AdminDashboard from '../pages/admin/AdminDashboard';
import UserManagement from '../pages/admin/UserManagement';
import StudentManagement from '../pages/admin/StudentManagement';
import TutorVerification from '../pages/admin/TutorVerification';
import CourseModeration from '../pages/admin/CourseModeration';
import TransactionHistory from '../pages/admin/TransactionHistory';
import ArticleManagement from '../pages/admin/ArticleManagement';
import PolicyManagement from '../pages/admin/PolicyManagement';
import RequestTutorPage from '../pages/RequestTutorPage';
import OpenClassesPage from '../pages/OpenClassesPage';
import ClassDetailPage from '../pages/ClassDetailPage';
import AdminClassRequests from '../pages/admin/AdminClassRequests';
import ClassroomPage from '../pages/ClassroomPage';
import PaymentResultPage from '../pages/PaymentResultPage';

const AppRoutes: React.FC = () => {
  return (
    <Routes>
      {/* Public routes */}
      <Route path="/" element={<HomePage />} />
      <Route path="/tim-gia-su" element={<RequestTutorPage />} />
      <Route path="/lop-hoc-moi" element={<OpenClassesPage />} />
      <Route path="/lop-hoc-moi/:id" element={<ClassDetailPage />} />
      <Route path="/courses" element={<CourseList />} />
      <Route path="/courses/:courseId" element={<CourseDetail />} />
      <Route path="/blog" element={<BlogList />} />
      <Route path="/blog/:articleId" element={<BlogDetail />} />
      <Route path="/auth" element={<AuthPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/faq" element={<FaqPage />} />
      <Route path="/terms" element={<PoliciesPage activeCategory="terms" />} />
      <Route path="/privacy" element={<PoliciesPage activeCategory="privacy" />} />
      <Route path="/policies" element={<PoliciesPage activeCategory="policies" />} />

      <Route path="/contact" element={<ContactPage />} />
      <Route path="/instructors" element={<InstructorList />} />
      <Route path="/instructors/:tutorId" element={<InstructorDetail />} />
      <Route path="/admin/login" element={<AdminLogin />} />

      {/* Protected Student routes */}
      <Route element={<ProtectedRoute allowedRoles={['student', 'admin', 'tutor']} redirectPath="/auth" />}>
        <Route path="/classroom/:scheduleId" element={<ClassroomPage />} />
        <Route path="/payment/zalopay-return" element={<PaymentResultPage />} />
      </Route>
      <Route element={<ProtectedRoute allowedRoles={['student', 'admin']} redirectPath="/auth" />}>
        <Route path="/student/dashboard" element={<StudentDashboard />} />
      </Route>

      {/* Protected Tutor routes */}
      <Route element={<ProtectedRoute allowedRoles={['tutor', 'admin']} redirectPath="/auth" />}>
        <Route path="/teacher/dashboard" element={<TeacherDashboard />} />
      </Route>

      {/* Protected Admin Panel routes */}
      <Route element={<ProtectedRoute allowedRoles={['admin']} redirectPath="/admin/login" />}>
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/admin/users" element={<UserManagement />} />
        <Route path="/admin/students" element={<StudentManagement />} />
        <Route path="/admin/tutors" element={<TutorVerification />} />
        <Route path="/admin/courses" element={<CourseModeration />} />
        <Route path="/admin/articles" element={<ArticleManagement />} />
        <Route path="/admin/payouts" element={<TransactionHistory />} />
        <Route path="/admin/policies" element={<PolicyManagement />} />
        <Route path="/admin/class-requests" element={<AdminClassRequests />} />
      </Route>


      {/* Catch-all 404 Route */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
};

export default AppRoutes;
