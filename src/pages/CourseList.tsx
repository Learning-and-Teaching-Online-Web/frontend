import React, { useState, useMemo, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Grid, List, ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { courseApi, mapBackendCourseToFrontend } from '../services/courseApi';
import SidebarFilters from '../components/SidebarFilters';
import type { FilterState } from '../components/SidebarFilters';
import CourseCard from '../components/CourseCard';
import { SEARCH_DEBOUNCE_MS, useDebouncedValue } from '../hooks/useDebouncedValue';
import { normalizeCourseFilterType } from '../utils/courseType';
import { matchesCourseCategories, matchesCourseRatings } from '../utils/courseFilters';
import '../styles/CourseList.css';

const CourseList: React.FC = () => {
  const [layout, setLayout] = useState<'grid' | 'list'>('grid');
  const [sortBy, setSortBy] = useState<string>('default');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [courses, setCourses] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [filters, setFilters] = useState<FilterState>({
    search: '',
    courseTypes: [],
    categories: [],
    instructors: [],
    priceTypes: [],
    ratings: [],
    levels: []
  });

  const debouncedSearch = useDebouncedValue(filters.search, SEARCH_DEBOUNCE_MS);

  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch]);

  useEffect(() => {
    const fetchCourses = async () => {
      try {
        setIsLoading(true);
        const res = await courseApi.getAll({ limit: 200 });
        if (res && res.success && Array.isArray(res.data)) {
          const mapped = res.data.map(mapBackendCourseToFrontend);
          setCourses(mapped);
        } else {
          setCourses([]);
        }
      } catch (err) {
        console.error('Error fetching courses from backend:', err);
        setCourses([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchCourses();
  }, []);

  const handleFilterChange = (newFilters: FilterState) => {
    setFilters(newFilters);
    setCurrentPage(1); // Reset to page 1 on filter
  };

  // 1. Filter courses
  const filteredCourses = useMemo(() => {
    const query = debouncedSearch.trim().toLowerCase();
    return courses.filter(course => {
      // Search text (debounced)
      if (query) {
        const matchesTitle = course.title.toLowerCase().includes(query);
        const matchesDesc = course.description.toLowerCase().includes(query);
        if (!matchesTitle && !matchesDesc) return false;
      }

      // Course Type (Online Live / Video tự học)
      if (filters.courseTypes && filters.courseTypes.length > 0) {
        const courseType = normalizeCourseFilterType(course.type);
        if (!filters.courseTypes.includes(courseType)) return false;
      }

      // Categories (OR logic: match subject or any tag in selected categories)
      if (!matchesCourseCategories(course, filters.categories)) return false;

      // Instructors
      if (filters.instructors.length > 0) {
        if (!filters.instructors.includes(course.instructor)) return false;
      }

      // Price type
      if (filters.priceTypes.length > 0) {
        const isFreeMatch = filters.priceTypes.includes('free') && course.isFree;
        const isPaidMatch = filters.priceTypes.includes('paid') && !course.isFree;
        if (!isFreeMatch && !isPaidMatch) return false;
      }

      // Ratings
      if (!matchesCourseRatings(course, filters.ratings)) return false;

      // Levels
      if (filters.levels.length > 0) {
        if (!filters.levels.includes(course.level)) return false;
      }

      return true;
    });
  }, [courses, filters, debouncedSearch]);


  // 2. Sort courses
  const sortedCourses = useMemo(() => {
    const list = [...filteredCourses];
    if (sortBy === 'price-asc') {
      return list.sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price-desc') {
      return list.sort((a, b) => b.price - a.price);
    } else if (sortBy === 'rating') {
      return list.sort((a, b) => b.rating - a.rating);
    } else if (sortBy === 'students') {
      return list.sort((a, b) => b.studentsCount - a.studentsCount);
    }
    return list; // Default sorting (insertion order)
  }, [filteredCourses, sortBy]);

  // 3. Paginate courses
  const itemsPerPage = 4; // Mock items per page
  const totalPages = Math.ceil(sortedCourses.length / itemsPerPage) || 1;

  const paginatedCourses = useMemo(() => {
    const from = (currentPage - 1) * itemsPerPage;
    const to = from + itemsPerPage;
    return sortedCourses.slice(from, to);
  }, [sortedCourses, currentPage]);

  return (
    <main className="main-content">
      {/* Breadcrumbs Header */}
      <div className="breadcrumbs">
        <div className="container breadcrumbs-container">
          <Link to="/">Trang chủ</Link>
          <span className="breadcrumbs-separator">/</span>
          <span className="breadcrumbs-current">Khóa học Online</span>
        </div>
      </div>

      <div className="container">
        {/* Title */}
        <div className="listing-title-section">
          <h1 className="listing-title">Tất cả khóa học Online</h1>
        </div>

        {/* Layout Bipartite Split */}
        <div className="layout-wrapper">

          {/* Left Column (Filters) */}
          <SidebarFilters
            filters={filters}
            onFilterChange={handleFilterChange}
            courses={courses}
          />

          {/* Right Column (Courses + Control) */}
          <div className="listing-content">

            {/* Control Bar */}
            <div className="control-bar">
              <span className="results-count">
                Hiển thị {sortedCourses.length > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0}-
                {Math.min(currentPage * itemsPerPage, sortedCourses.length)} trong tổng số {sortedCourses.length} kết quả
              </span>

              <div className="control-bar-right">
                <div className="control-search-box">
                  <Search className="control-search-icon" size={16} aria-hidden="true" />
                  <input
                    type="text"
                    placeholder="Tìm kiếm khóa học..."
                    className="control-search-input"
                    value={filters.search}
                    onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
                  />
                  {filters.search && (
                    <button
                      type="button"
                      className="control-search-clear"
                      onClick={() => handleFilterChange({ ...filters, search: '' })}
                      aria-label="Xóa từ khóa tìm kiếm"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
                {/* Sort */}
                <select
                  className="sort-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                >
                  <option value="default">Mặc định</option>
                  <option value="price-asc">Giá (Thấp đến cao)</option>
                  <option value="price-desc">Giá (Cao đến thấp)</option>
                  <option value="rating">Đánh giá tốt nhất</option>
                  <option value="students">Nhiều học viên nhất</option>
                </select>

                {/* Grid / List switches */}
                <div className="layout-toggle-buttons">
                  <button
                    className={`layout-btn ${layout === 'grid' ? 'active' : ''}`}
                    onClick={() => setLayout('grid')}
                    aria-label="Giao diện dạng lưới"
                  >
                    <Grid size={18} />
                  </button>
                  <button
                    className={`layout-btn ${layout === 'list' ? 'active' : ''}`}
                    onClick={() => setLayout('list')}
                    aria-label="Giao diện dạng danh sách"
                  >
                    <List size={18} />
                  </button>
                </div>
              </div>
            </div>

            {/* Course Cards Grid */}
            {isLoading ? (
              <div style={{ padding: '80px 0', textAlign: 'center', color: 'var(--primary)', fontWeight: 600 }}>
                Đang tải danh sách khóa học từ hệ thống...
              </div>
            ) : paginatedCourses.length > 0 ? (
              <div className={`course-grid ${layout === 'list' ? 'list-view' : ''}`}>
                {paginatedCourses.map(course => (
                  <CourseCard
                    key={course.course_id}
                    course={course}
                    layout={layout}
                  />
                ))}
              </div>
            ) : (
              <div style={{ padding: '60px 0', textAlign: 'center', color: 'var(--text-muted)' }}>
                Không tìm thấy khóa học nào phù hợp với bộ lọc đã chọn.
              </div>
            )}

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="pagination">
                <button
                  className="pagination-btn"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  aria-label="Trang trước"
                >
                  <ChevronLeft size={16} />
                </button>

                {[...Array(totalPages)].map((_, i) => (
                  <button
                    key={i}
                    className={`pagination-btn ${currentPage === i + 1 ? 'active' : ''}`}
                    onClick={() => setCurrentPage(i + 1)}
                  >
                    {i + 1}
                  </button>
                ))}

                <button
                  className="pagination-btn"
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                  aria-label="Trang tiếp"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            )}

          </div>

        </div>
      </div>
    </main>
  );
};

export default CourseList;
