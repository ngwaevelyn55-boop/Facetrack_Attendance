import api from "./client";
import type {
  User, Faculty, Department, Level, Course,
  CourseRegistration, AttendanceSession, AttendanceRecord,
  Notification, LiveSession, AuditLog, TimetableSlot
} from "@/types";

// Auth
export const login = (data: { username: string; password: string }) =>
  api.post<{ access: string; refresh: string }>("/auth/token/", data);

export const getMe = () => api.get<User>("/auth/users/me/");

export const registerStudent = (data: object) =>
  api.post("/auth/register/student/", data);

// Institution
export const getFaculties = () => api.get<{ results: Faculty[] } | Faculty[]>("/institution/faculties/");
export const getDepartments = (facultyId?: number) =>
  api.get<{ results: Department[] } | Department[]>("/institution/departments/", {
    params: facultyId ? { faculty: facultyId } : {},
  });
export const getLevels = (departmentId?: number) =>
  api.get<{ results: Level[] } | Level[]>("/institution/levels/", {
    params: departmentId ? { department: departmentId } : {},
  });
export const getCourses = () => api.get<{ results: Course[] } | Course[]>("/institution/courses/");

// Users (admin)
export const getUsers = (params?: object) => api.get<{ results: User[] }>("/auth/users/", { params });
export const approveUser = (id: number) => api.post(`/auth/users/${id}/approve/`);
export const toggleTimetableEdit = (id: number) =>
  api.post(`/auth/users/${id}/toggle_timetable_edit/`);
export const createLecturer = (data: object) => api.post("/auth/register/lecturer/", data);
export const promoteToLecturer = (id: number, data: { staff_id: string; faculty_id: number }) =>
  api.post(`/auth/users/${id}/promote_to_lecturer/`, data);

// Course registrations
export const getMyRegistrations = () =>
  api.get<{ results: CourseRegistration[] }>("/courses/registrations/");
export const getAvailableCourses = () =>
  api.get<any[]>("/courses/registrations/available/");
export const registerCourse = (course_id: number) =>
  api.post("/courses/registrations/", { course: course_id });
export const dropCourse = (id: number) =>
  api.post(`/courses/registrations/${id}/drop/`);
export const restoreCourse = (id: number) =>
  api.post(`/courses/registrations/${id}/restore/`);

// Attendance
export const getSessions = () =>
  api.get<{ results: AttendanceSession[] }>("/attendance/sessions/");
export const createSession = (data: { course: number }) =>
  api.post<AttendanceSession>("/attendance/sessions/", data);
export const lockSession = (id: number) =>
  api.post(`/attendance/sessions/${id}/lock/`);
export const getRecords = (sessionId?: number) =>
  api.get<{ results: AttendanceRecord[] }>("/attendance/records/", {
    params: sessionId ? { session: sessionId } : {},
  });
export const getAttendanceByCourse = (params?: { period?: string; course?: number }) =>
  api.get<any[]>("/attendance/records/by_course/", { params });
export const overrideRecord = (id: number, data: { mark: string; reason: string }) =>
  api.post(`/attendance/records/${id}/override/`, data);

// Timetable
export const getTimetable = (params?: { level?: number; department?: number; course?: number }) =>
  api.get<{ results: TimetableSlot[] }>("/timetable/slots/", { params });
export const createTimetableSlot = (data: object) => api.post("/timetable/slots/", data);
export const deleteTimetableSlot = (id: number) => api.delete(`/timetable/slots/${id}/`);
export const updateTimetableSlot = (id: number, data: object) => api.patch(`/timetable/slots/${id}/`, data);
export const getTimetableLecturers = () => api.get<any[]>("/timetable/slots/lecturers/");

// Notifications
export const getNotifications = () =>
  api.get<{ results: Notification[] }>("/notifications/");
export const markRead = (id: number) =>
  api.post(`/notifications/${id}/mark_read/`);
export const markAllRead = () => api.post("/notifications/mark_all_read/");

// Live sessions
export const getLiveSessions = () =>
  api.get<{ results: LiveSession[] }>("/live-sessions/");
export const createLiveSession = (data: { course: number; title: string }) =>
  api.post<LiveSession>("/live-sessions/", data);
export const joinLiveSession = (id: number) =>
  api.post(`/live-sessions/${id}/join/`);
export const endLiveSession = (id: number) =>
  api.post(`/live-sessions/${id}/end/`);

// Audit
export const getAuditLogs = (params?: object) =>
  api.get<{ results: AuditLog[] }>("/audit/logs/", { params });

// Face training images (used during registration with student ID)
export const uploadFaceImageForStudent = (studentUserId: number, file: File) => {
  const fd = new FormData();
  fd.append("image", file);
  fd.append("student_user_id", String(studentUserId));
  return api.post("/attendance/face-images/", fd, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};
export const attendanceExcelUrl = (sessionId: number) =>
  `/api/attendance/sessions/${sessionId}/export_excel/`;
export const attendancePdfUrl = (sessionId: number) =>
  `/api/attendance/sessions/${sessionId}/export_pdf/`;

// Course auto-start toggle
export const setCourseAutoStart = (courseId: number, value: boolean) =>
  api.patch(`/institution/courses/${courseId}/`, { auto_start_attendance: value });

// Course eligibility
export const getCourseEligibility = (courseId: number) =>
  api.get(`/institution/courses/${courseId}/eligibility/`);

// Course enrolled students (for face training)
export const getCourseEnrolledStudents = (courseId: number) =>
  api.get(`/institution/courses/${courseId}/enrolled_students/`);

// Institution mutations
export const createFaculty = (data: object) => api.post("/institution/faculties/", data);
export const updateFaculty = (id: number, data: object) => api.patch(`/institution/faculties/${id}/`, data);
export const deleteFaculty = (id: number) => api.delete(`/institution/faculties/${id}/`);

export const createDepartment = (data: object) => api.post("/institution/departments/", data);
export const updateDepartment = (id: number, data: object) => api.patch(`/institution/departments/${id}/`, data);
export const deleteDepartment = (id: number) => api.delete(`/institution/departments/${id}/`);

export const createLevel = (data: object) => api.post("/institution/levels/", data);
export const updateLevel = (id: number, data: object) => api.patch(`/institution/levels/${id}/`, data);
export const deleteLevel = (id: number) => api.delete(`/institution/levels/${id}/`);

export const createCourse = (data: object) => api.post("/institution/courses/", data);
export const updateCourse = (id: number, data: object) => api.patch(`/institution/courses/${id}/`, data);
export const deleteCourse = (id: number) => api.delete(`/institution/courses/${id}/`);
