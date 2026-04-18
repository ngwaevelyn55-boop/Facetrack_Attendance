export type Role = "super_admin" | "lecturer" | "student";

export interface User {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role: Role;
  is_approved: boolean;
  phone: string;
  profile_photo: string | null;
}

export interface Faculty {
  id: number;
  name: string;
  code: string;
}

export interface Department {
  id: number;
  faculty: number;
  name: string;
  code: string;
  allow_interdepartmental_courses: boolean;
}

export interface Level {
  id: number;
  department: number;
  name: string;
  max_credit_load: number;
}

export interface Course {
  id: number;
  department: number;
  level: number;
  title: string;
  code: string;
  credit_units: number;
  is_compulsory: boolean;
  lecturer: number | null;
}

export interface CourseRegistration {
  id: number;
  course: number;
  course_detail: Course;
  status: "offered" | "dropped";
  is_cross_department: boolean;
  registered_at: string;
}

export interface AttendanceSession {
  id: number;
  course: number;
  lecturer: number;
  started_at: string;
  ended_at: string | null;
  status: "active" | "locked";
}

export interface AttendanceRecord {
  id: number;
  session: number;
  student: number;
  mark: "present" | "late" | "absent";
  marked_at: string;
  is_override: boolean;
}

export interface Notification {
  id: number;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
}

export interface LiveSession {
  id: number;
  course: number;
  lecturer: number;
  title: string;
  status: "active" | "ended";
  started_at: string;
  participant_count: number;
}

export interface AuditLog {
  id: number;
  user: number;
  user_name: string;
  action: string;
  resource: string;
  resource_id: string;
  detail: string;
  ip_address: string;
  timestamp: string;
}

export interface TimetableSlot {
  id: number;
  course: number;
  day: string;
  start_time: string;
  end_time: string;
  venue: string;
}
