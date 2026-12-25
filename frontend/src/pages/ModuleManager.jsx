import { useEffect, useMemo, useState } from "react";
import { ArrowDownUp, Plus, Search, Trash2, Pencil, X } from "lucide-react";
import api from "../services/api";

const modules = {
  departments: {
    title: "Departments", description: "Manage campus departments and their active status.",
    endpoint: "departments", orderingField: "name", filters: [{ name: "is_active", label: "Status", options: [["true", "Active"], ["false", "Inactive"]] }], columns: [["code", "Code"], ["name", "Department"], ["student_count", "Students"], ["is_active", "Status"]],
    fields: [
      { name: "name", label: "Department name", required: true },
      { name: "code", label: "Department code", required: true },
      { name: "head", label: "Department head", type: "select", endpoint: "faculty", optionLabel: "user_name", optionValue: "user.id", optional: true, numeric: true },
      { name: "is_active", label: "Active", type: "checkbox", defaultValue: true },
    ],
  },
  students: {
    title: "Students", description: "Create student profiles, campus accounts, and academic allocations.",
    endpoint: "students", orderingField: "student_id", filters: [{ name: "department", label: "Department", endpoint: "departments", optionLabel: "name" }, { name: "semester", label: "Semester", options: Array.from({ length: 12 }, (_, index) => [String(index + 1), `Semester ${index + 1}`]) }], columns: [["student_id", "Student ID"], ["user_name", "Student"], ["user.email", "Email"], ["department_name", "Department"], ["semester", "Semester"], ["section_name", "Section"]],
    fields: [
      { name: "user.username", label: "Account username", required: true },
      { name: "user.email", label: "Email address", type: "email", required: true },
      { name: "user.first_name", label: "First name", required: true },
      { name: "user.last_name", label: "Last name", required: true },
      { name: "user.password", label: "Initial password", type: "password", required: true, editOptional: true },
      { name: "student_id", label: "Student ID", required: true },
      { name: "department", label: "Department", type: "select", endpoint: "departments", optionLabel: "name", required: true, numeric: true },
      { name: "semester", label: "Semester number", type: "number", min: 1, max: 12, required: true },
      { name: "section", label: "Section", type: "select", endpoint: "sections", optionLabel: "semester_label", optional: true, numeric: true },
      { name: "enrolled_on", label: "Enrollment date", type: "date", required: true },
    ],
  },
  faculty: {
    title: "Faculty", description: "Manage faculty profiles and secure staff accounts.",
    endpoint: "faculty", orderingField: "employee_id", filters: [{ name: "department", label: "Department", endpoint: "departments", optionLabel: "name" }], columns: [["employee_id", "Employee ID"], ["user_name", "Faculty member"], ["user.email", "Email"], ["department_name", "Department"], ["qualification", "Qualification"], ["experience_years", "Experience"]],
    fields: [
      { name: "user.username", label: "Account username", required: true },
      { name: "user.email", label: "Email address", type: "email", required: true },
      { name: "user.first_name", label: "First name", required: true },
      { name: "user.last_name", label: "Last name", required: true },
      { name: "user.password", label: "Initial password", type: "password", required: true, editOptional: true },
      { name: "employee_id", label: "Employee ID", required: true },
      { name: "department", label: "Department", type: "select", endpoint: "departments", optionLabel: "name", required: true, numeric: true },
      { name: "qualification", label: "Qualification" },
      { name: "experience_years", label: "Experience (years)", type: "number", min: 0, required: true },
    ],
  },
  "academic-years": {
    title: "Academic years", description: "Set academic session date ranges and the current active year.",
    endpoint: "academic-years", orderingField: "starts_on", filters: [{ name: "is_active", label: "Status", options: [["true", "Active"], ["false", "Inactive"]] }], columns: [["name", "Academic year"], ["starts_on", "Starts"], ["ends_on", "Ends"], ["is_active", "Active"]],
    fields: [
      { name: "name", label: "Name", placeholder: "2026–2027", required: true },
      { name: "starts_on", label: "Start date", type: "date", required: true },
      { name: "ends_on", label: "End date", type: "date", required: true },
      { name: "is_active", label: "Active academic year", type: "checkbox" },
    ],
  },
  courses: {
    title: "Courses", description: "Configure programs of study under each department.",
    endpoint: "courses", orderingField: "code", filters: [{ name: "department", label: "Department", endpoint: "departments", optionLabel: "name" }], columns: [["code", "Code"], ["name", "Course"], ["department_name", "Department"], ["duration_years", "Duration"], ["is_active", "Active"]],
    fields: [
      { name: "department", label: "Department", type: "select", endpoint: "departments", optionLabel: "name", required: true, numeric: true },
      { name: "name", label: "Course name", required: true },
      { name: "code", label: "Course code", required: true },
      { name: "duration_years", label: "Duration (years)", type: "number", min: 1, max: 10, defaultValue: 4, required: true },
      { name: "is_active", label: "Active", type: "checkbox", defaultValue: true },
    ],
  },
  semesters: {
    title: "Semesters", description: "Link course semesters to academic years.",
    endpoint: "semesters", orderingField: "number", filters: [{ name: "course", label: "Course", endpoint: "courses", optionLabel: "name" }, { name: "academic_year", label: "Academic year", endpoint: "academic-years", optionLabel: "name" }], columns: [["course_name", "Course"], ["number", "Semester"], ["academic_year_name", "Academic year"]],
    fields: [
      { name: "course", label: "Course", type: "select", endpoint: "courses", optionLabel: "name", required: true, numeric: true },
      { name: "academic_year", label: "Academic year", type: "select", endpoint: "academic-years", optionLabel: "name", required: true, numeric: true },
      { name: "number", label: "Semester number", type: "number", min: 1, max: 12, required: true },
    ],
  },
  sections: {
    title: "Sections", description: "Create class sections and define their enrollment capacity.",
    endpoint: "sections", orderingField: "name", filters: [{ name: "semester", label: "Semester", endpoint: "semesters", optionLabel: "course_name" }], columns: [["semester_label", "Semester"], ["name", "Section"], ["capacity", "Capacity"]],
    fields: [
      { name: "semester", label: "Semester", type: "select", endpoint: "semesters", optionLabel: "course_name", required: true, numeric: true },
      { name: "name", label: "Section name", placeholder: "A", required: true },
      { name: "capacity", label: "Capacity", type: "number", min: 1, defaultValue: 60, required: true },
    ],
  },
  subjects: {
    title: "Subjects", description: "Define subjects, credits, and laboratory requirements.",
    endpoint: "subjects", orderingField: "code", filters: [{ name: "course", label: "Course", endpoint: "courses", optionLabel: "name" }], columns: [["code", "Code"], ["name", "Subject"], ["course_name", "Course"], ["semester_label", "Semester"], ["credits", "Credits"], ["is_lab", "Laboratory"]],
    fields: [
      { name: "course", label: "Course", type: "select", endpoint: "courses", optionLabel: "name", required: true, numeric: true },
      { name: "semester", label: "Semester", type: "select", endpoint: "semesters", optionLabel: "course_name", required: true, numeric: true },
      { name: "code", label: "Subject code", required: true },
      { name: "name", label: "Subject name", required: true },
      { name: "credits", label: "Credits", type: "number", min: 1, max: 30, defaultValue: 3, required: true },
      { name: "is_lab", label: "Laboratory subject", type: "checkbox" },
    ],
  },
  attendance: {
    title: "Attendance", description: "Record and correct daily student attendance.",
    endpoint: "attendance", orderingField: "date", filters: [{ name: "student__department", label: "Department", endpoint: "departments", optionLabel: "name" }, { name: "date", label: "Date", type: "date" }, { name: "is_present", label: "Attendance", options: [["true", "Present"], ["false", "Absent"]] }], columns: [["date", "Date"], ["student_id", "Student ID"], ["student_name", "Student"], ["is_present", "Status"], ["recorded_by", "Recorded by"]],
    fields: [
      { name: "student", label: "Student", type: "select", endpoint: "students", optionLabel: "student_id", required: true, numeric: true },
      { name: "date", label: "Attendance date", type: "date", required: true },
      { name: "is_present", label: "Present", type: "checkbox", defaultValue: true },
    ],
  },
  classrooms: {
    title: "Classrooms & labs", description: "Register teaching spaces with capacity and lab capability for smart room allocation.",
    endpoint: "classrooms", orderingField: "code", filters: [{ name: "is_lab", label: "Space type", options: [["true", "Laboratory"], ["false", "Classroom"]] }, { name: "is_active", label: "Status", options: [["true", "Active"], ["false", "Inactive"]] }], columns: [["code", "Room code"], ["name", "Room"], ["capacity", "Capacity"], ["is_lab", "Lab"], ["is_active", "Active"]],
    fields: [
      { name: "name", label: "Room name", required: true },
      { name: "code", label: "Room code", required: true },
      { name: "capacity", label: "Seat capacity", type: "number", min: 1, required: true },
      { name: "is_lab", label: "Laboratory", type: "checkbox" },
      { name: "is_active", label: "Active", type: "checkbox", defaultValue: true },
    ],
  },
  "teaching-assignments": {
    title: "Teaching assignments", description: "Assign each section subject to its qualified faculty member and weekly teaching load.",
    endpoint: "teaching-assignments", orderingField: "periods_per_week", filters: [{ name: "faculty", label: "Faculty", endpoint: "faculty", optionLabel: "user_name" }], columns: [["section_label", "Section"], ["subject_name", "Subject"], ["faculty_name", "Faculty"], ["periods_per_week", "Periods / week"]],
    fields: [
      { name: "section", label: "Class section", type: "select", endpoint: "sections", optionLabel: "semester_label", required: true, numeric: true },
      { name: "subject", label: "Subject", type: "select", endpoint: "subjects", optionLabel: "name", required: true, numeric: true },
      { name: "faculty", label: "Faculty", type: "select", endpoint: "faculty", optionLabel: "user_name", required: true, numeric: true },
      { name: "periods_per_week", label: "Periods each week", type: "number", min: 1, max: 25, defaultValue: 3, required: true },
    ],
  },
  "faculty-availability": {
    title: "Faculty availability", description: "Mark faculty available or unavailable for a weekday and class period. With no available slots marked, faculty are flexible except for blocked slots; once any slots are marked available, only those marked slots can be scheduled.",
    endpoint: "faculty-availability", orderingField: "weekday", filters: [{ name: "faculty", label: "Faculty", endpoint: "faculty", optionLabel: "user_name" }, { name: "weekday", label: "Weekday", options: [["0", "Monday"], ["1", "Tuesday"], ["2", "Wednesday"], ["3", "Thursday"], ["4", "Friday"], ["5", "Saturday"], ["6", "Sunday"]] }, { name: "is_available", label: "Availability", options: [["true", "Available"], ["false", "Unavailable"]] }], columns: [["faculty_name", "Faculty"], ["weekday_name", "Weekday"], ["period", "Period"], ["is_available", "Available"]],
    fields: [
      { name: "faculty", label: "Faculty", type: "select", endpoint: "faculty", optionLabel: "user_name", required: true, numeric: true },
      { name: "weekday", label: "Weekday", type: "select", options: [[0, "Monday"], [1, "Tuesday"], [2, "Wednesday"], [3, "Thursday"], [4, "Friday"], [5, "Saturday"], [6, "Sunday"]], required: true, numeric: true },
      { name: "period", label: "Period", type: "select", options: Array.from({ length: 8 }, (_, index) => [index + 1, `Period ${index + 1}`]), required: true, numeric: true },
      { name: "is_available", label: "Available at this time", type: "checkbox" },
    ],
  },
  "exam-schedules": {
    title: "Examination schedules", description: "Schedule exams with room-capacity, laboratory, invigilator, section, and time-overlap checks.",
    endpoint: "exam-schedules", orderingField: "date", filters: [{ name: "date", label: "Exam date", type: "date" }], columns: [["date", "Date"], ["subject_name", "Subject"], ["section_name", "Section"], ["room_code", "Room"], ["start_period", "Start period"], ["duration_periods", "Periods"], ["invigilator_name", "Invigilator"]],
    fields: [
      { name: "section", label: "Section", type: "select", endpoint: "sections", optionLabel: "semester_label", required: true, numeric: true },
      { name: "subject", label: "Subject", type: "select", endpoint: "subjects", optionLabel: "name", required: true, numeric: true },
      { name: "room", label: "Exam room", type: "select", endpoint: "classrooms", optionLabel: "code", required: true, numeric: true },
      { name: "invigilator", label: "Invigilator", type: "select", endpoint: "faculty", optionLabel: "user_name", optional: true, numeric: true },
      { name: "date", label: "Exam date", type: "date", required: true },
      { name: "start_period", label: "Start period (1–8)", type: "number", min: 1, max: 8, required: true },
      { name: "duration_periods", label: "Duration (periods)", type: "number", min: 1, max: 8, defaultValue: 1, required: true },
    ],
  },
  notices: {
    title: "Notices", description: "Publish campus notices to students, faculty, or everyone.",
    endpoint: "notices", orderingField: "-published_at", columns: [["title", "Title"], ["audience", "Audience"], ["is_pinned", "Pinned"], ["published_at", "Published"], ["expires_at", "Expires"]],
    fields: [
      { name: "title", label: "Title", required: true },
      { name: "body", label: "Body", type: "textarea", required: true },
      { name: "audience", label: "Audience", type: "select", options: [["all", "Everyone"], ["students", "Students"], ["faculty", "Faculty"], ["managers", "Managers"]], defaultValue: "all", required: true },
      { name: "is_pinned", label: "Pinned", type: "checkbox", defaultValue: false },
      { name: "published_at", label: "Publish at", type: "datetime", required: true },
      { name: "expires_at", label: "Expires at", type: "datetime", optional: true },
    ],
  },
  events: {
    title: "Events", description: "Manage campus events and their audience.",
    endpoint: "events", orderingField: "starts_at", columns: [["title", "Title"], ["location", "Location"], ["audience", "Audience"], ["starts_at", "Starts"], ["ends_at", "Ends"]],
    fields: [
      { name: "title", label: "Title", required: true },
      { name: "description", label: "Description", type: "textarea" },
      { name: "location", label: "Location" },
      { name: "audience", label: "Audience", type: "select", options: [["all", "Everyone"], ["students", "Students"], ["faculty", "Faculty"], ["managers", "Managers"]], defaultValue: "all", required: true },
      { name: "starts_at", label: "Starts", type: "datetime", required: true },
      { name: "ends_at", label: "Ends", type: "datetime", required: true },
    ],
  },
  assignments: {
    title: "Assignments", description: "Create and track course assignments by section.",
    endpoint: "assignments", orderingField: "-due_at", columns: [["title", "Title"], ["subject_name", "Subject"], ["section_name", "Section"], ["due_at", "Due"], ["max_marks", "Marks"]],
    fields: [
      { name: "title", label: "Title", required: true },
      { name: "description", label: "Description", type: "textarea" },
      { name: "subject", label: "Subject", type: "select", endpoint: "subjects", optionLabel: "name", required: true, numeric: true },
      { name: "section", label: "Section", type: "select", endpoint: "sections", optionLabel: "semester_label", required: true, numeric: true },
      { name: "faculty", label: "Faculty", type: "select", endpoint: "faculty", optionLabel: "user_name", required: true, numeric: true },
      { name: "due_at", label: "Due at", type: "datetime", required: true },
      { name: "max_marks", label: "Max marks", type: "number", defaultValue: 100, required: true },
    ],
  },
  "fee-structures": {
    title: "Fee structures", description: "Define fee heads and amounts for invoicing.",
    endpoint: "fee-structures", orderingField: "name", columns: [["name", "Fee structure"], ["amount", "Amount"], ["is_active", "Active"], ["created_at", "Created"]],
    fields: [
      { name: "name", label: "Name", required: true },
      { name: "amount", label: "Amount", type: "number", min: 0, required: true },
      { name: "description", label: "Description", type: "textarea" },
      { name: "is_active", label: "Active", type: "checkbox", defaultValue: true },
    ],
  },
  invoices: {
    title: "Invoices", description: "Issue and track student fee invoices.",
    endpoint: "invoices", orderingField: "-created_at", columns: [["student_name", "Student"], ["fee_structure_name", "Fee"], ["amount", "Amount"], ["balance", "Balance"], ["due_date", "Due"], ["status", "Status"]],
    fields: [
      { name: "student", label: "Student", type: "select", endpoint: "students", optionLabel: "student_id", required: true, numeric: true },
      { name: "fee_structure", label: "Fee structure", type: "select", endpoint: "fee-structures", optionLabel: "name", required: true, numeric: true },
      { name: "amount", label: "Amount", type: "number", min: 0, required: true },
      { name: "due_date", label: "Due date", type: "date", required: true },
      { name: "status", label: "Status", type: "select", options: [["pending", "Pending"], ["paid", "Paid"], ["overdue", "Overdue"], ["cancelled", "Cancelled"]], defaultValue: "pending", required: true },
    ],
  },
  payments: {
    title: "Payments", description: "Record invoice payments and references.",
    endpoint: "payments", orderingField: "-paid_on", columns: [["invoice_label", "Invoice"], ["amount", "Amount"], ["method", "Method"], ["reference", "Reference"], ["paid_on", "Paid"]],
    fields: [
      { name: "invoice", label: "Invoice", type: "select", endpoint: "invoices", optionLabel: "fee_structure_name", required: true, numeric: true },
      { name: "amount", label: "Amount", type: "number", min: 0, required: true },
      { name: "method", label: "Method", defaultValue: "cash", required: true },
      { name: "reference", label: "Reference" },
    ],
  },
  books: {
    title: "Library books", description: "Maintain the library catalogue and copy counts.",
    endpoint: "books", orderingField: "title", columns: [["title", "Title"], ["author", "Author"], ["isbn", "ISBN"], ["available_copies", "Available"], ["total_copies", "Total"]],
    fields: [
      { name: "title", label: "Title", required: true },
      { name: "author", label: "Author" },
      { name: "isbn", label: "ISBN" },
      { name: "total_copies", label: "Total copies", type: "number", defaultValue: 1, required: true },
      { name: "available_copies", label: "Available copies", type: "number", defaultValue: 1, required: true },
    ],
  },
  "book-issues": {
    title: "Book issues", description: "Issue books to students and track returns/fines.",
    endpoint: "book-issues", orderingField: "-issued_on", columns: [["book_title", "Book"], ["student_name", "Student"], ["issued_on", "Issued"], ["due_on", "Due"], ["status", "Status"], ["fine", "Fine"]],
    fields: [
      { name: "book", label: "Book", type: "select", endpoint: "books", optionLabel: "title", required: true, numeric: true },
      { name: "student", label: "Student", type: "select", endpoint: "students", optionLabel: "student_id", required: true, numeric: true },
      { name: "due_on", label: "Due date", type: "date", required: true },
      { name: "status", label: "Status", type: "select", options: [["issued", "Issued"], ["returned", "Returned"], ["overdue", "Overdue"]], defaultValue: "issued" },
      { name: "returned_on", label: "Returned on", type: "date", optional: true },
      { name: "fine", label: "Fine", type: "number", min: 0, defaultValue: 0 },
    ],
  },
  hostels: {
    title: "Hostels", description: "Manage hostel buildings and wardens.",
    endpoint: "hostels", orderingField: "name", columns: [["name", "Hostel"], ["gender", "Gender"], ["capacity", "Capacity"], ["warden", "Warden"]],
    fields: [
      { name: "name", label: "Name", required: true },
      { name: "gender", label: "Gender", type: "select", options: [["male", "Male"], ["female", "Female"], ["mixed", "Mixed"]], defaultValue: "mixed", required: true },
      { name: "capacity", label: "Capacity", type: "number", defaultValue: 0, required: true },
      { name: "warden", label: "Warden" },
    ],
  },
  "hostel-rooms": {
    title: "Hostel rooms", description: "Manage rooms and bed capacity per hostel.",
    endpoint: "hostel-rooms", orderingField: "room_number", columns: [["hostel_name", "Hostel"], ["room_number", "Room"], ["capacity", "Capacity"], ["occupied", "Occupied"]],
    fields: [
      { name: "hostel", label: "Hostel", type: "select", endpoint: "hostels", optionLabel: "name", required: true, numeric: true },
      { name: "room_number", label: "Room number", required: true },
      { name: "capacity", label: "Capacity", type: "number", min: 1, defaultValue: 2, required: true },
    ],
  },
  "hostel-allocations": {
    title: "Hostel allocations", description: "Allocate students to hostel rooms.",
    endpoint: "hostel-allocations", orderingField: "-allocated_on", columns: [["student_name", "Student"], ["room_label", "Room"], ["allocated_on", "Allocated"], ["is_active", "Active"]],
    fields: [
      { name: "student", label: "Student", type: "select", endpoint: "students", optionLabel: "student_id", required: true, numeric: true },
      { name: "room", label: "Room", type: "select", endpoint: "hostel-rooms", optionLabel: "room_number", required: true, numeric: true },
      { name: "is_active", label: "Active", type: "checkbox", defaultValue: true },
    ],
  },
  "transport-routes": {
    title: "Transport routes", description: "Define campus transport routes and fares.",
    endpoint: "transport-routes", orderingField: "name", columns: [["name", "Route"], ["origin", "Origin"], ["destination", "Destination"], ["fare", "Fare"]],
    fields: [
      { name: "name", label: "Name", required: true },
      { name: "origin", label: "Origin" },
      { name: "destination", label: "Destination" },
      { name: "fare", label: "Fare", type: "number", defaultValue: 0, required: true },
    ],
  },
  vehicles: {
    title: "Vehicles", description: "Register transport vehicles and drivers.",
    endpoint: "vehicles", orderingField: "registration_number", columns: [["registration_number", "Registration"], ["route_name", "Route"], ["capacity", "Capacity"], ["driver_name", "Driver"]],
    fields: [
      { name: "registration_number", label: "Registration number", required: true },
      { name: "route", label: "Route", type: "select", endpoint: "transport-routes", optionLabel: "name", required: true, numeric: true },
      { name: "capacity", label: "Capacity", type: "number", min: 0, defaultValue: 40 },
      { name: "driver_name", label: "Driver name" },
      { name: "driver_phone", label: "Driver phone" },
    ],
  },
  "student-transport": {
    title: "Student transport", description: "Assign students to transport routes.",
    endpoint: "student-transport", orderingField: "-allocated_on", columns: [["student_name", "Student"], ["route_name", "Route"], ["pickup_point", "Pickup"], ["is_active", "Active"]],
    fields: [
      { name: "student", label: "Student", type: "select", endpoint: "students", optionLabel: "student_id", required: true, numeric: true },
      { name: "route", label: "Route", type: "select", endpoint: "transport-routes", optionLabel: "name", required: true, numeric: true },
      { name: "pickup_point", label: "Pickup point" },
      { name: "is_active", label: "Active", type: "checkbox", defaultValue: true },
    ],
  },
  companies: {
    title: "Companies", description: "Manage placement companies and contacts.",
    endpoint: "companies", orderingField: "name", columns: [["name", "Company"], ["industry", "Industry"], ["website", "Website"], ["contact_person", "Contact"]],
    fields: [
      { name: "name", label: "Name", required: true },
      { name: "industry", label: "Industry" },
      { name: "website", label: "Website" },
      { name: "contact_person", label: "Contact person" },
      { name: "contact_email", label: "Contact email", type: "email" },
    ],
  },
  "job-postings": {
    title: "Job postings", description: "Publish placement job postings.",
    endpoint: "job-postings", orderingField: "-created_at", columns: [["title", "Role"], ["company_name", "Company"], ["package", "Package"], ["deadline", "Deadline"], ["is_active", "Active"]],
    fields: [
      { name: "company", label: "Company", type: "select", endpoint: "companies", optionLabel: "name", required: true, numeric: true },
      { name: "title", label: "Job title", required: true },
      { name: "description", label: "Description", type: "textarea" },
      { name: "eligibility", label: "Eligibility", type: "textarea" },
      { name: "package", label: "Package" },
      { name: "deadline", label: "Deadline", type: "date", optional: true },
      { name: "is_active", label: "Active", type: "checkbox", defaultValue: true },
    ],
  },
  "placement-applications": {
    title: "Placement applications", description: "Track student placement applications.",
    endpoint: "placement-applications", orderingField: "-applied_on", columns: [["student_name", "Student"], ["job_title", "Job"], ["status", "Status"], ["applied_on", "Applied"]],
    fields: [
      { name: "student", label: "Student", type: "select", endpoint: "students", optionLabel: "student_id", required: true, numeric: true },
      { name: "job", label: "Job", type: "select", endpoint: "job-postings", optionLabel: "title", required: true, numeric: true },
      { name: "status", label: "Status", type: "select", options: [["applied", "Applied"], ["shortlisted", "Shortlisted"], ["selected", "Selected"], ["rejected", "Rejected"]], defaultValue: "applied" },
      { name: "remarks", label: "Remarks", type: "textarea" },
    ],
  },
};

function getValue(object, path) {
  return path.split(".").reduce((value, part) => value?.[part], object);
}

function setValue(object, path, value) {
  const parts = path.split(".");
  const last = parts.pop();
  const nested = parts.reduce((target, part) => {
    target[part] ??= {};
    return target[part];
  }, object);
  nested[last] = value;
}

function makeInitial(fields, record) {
  const values = {};
  for (const field of fields) {
    let value = record ? getValue(record, field.name) : field.defaultValue;
    if (field.type === "checkbox") value = Boolean(value);
    if (field.type === "date" && value) value = value.slice(0, 10);
    if (field.type === "datetime" && value) value = String(value).slice(0, 16);
    if (field.name === "user.password" && record) value = "";
    if (value !== undefined && value !== null) setValue(values, field.name, value);
  }
  return values;
}

function displayValue(value, path) {
  if (path === "is_active" || path === "is_present" || path === "is_lab") return value ? "Yes" : "No";
  if (path === "recorded_by") return value ? `#${value}` : "—";
  return value === null || value === undefined || value === "" ? "—" : String(value);
}

function getErrorMessage(error) {
  const data = error.response?.data;
  if (typeof data === "string") return data;
  if (data?.detail) return data.detail;
  if (data) return Object.entries(data).map(([field, messages]) =>
    `${field}: ${Array.isArray(messages) ? messages.join(", ") : JSON.stringify(messages)}`
  ).join(" · ");
  return "Could not connect to the campus API. Please try again.";
}

export default function ModuleManager({ moduleKey, canManage }) {
  const module = modules[moduleKey] || { title: moduleKey, description: "", endpoint: moduleKey, fields: [], columns: [], filters: [] };
  const missingModule = !modules[moduleKey];
  const [rows, setRows] = useState([]);
  const [related, setRelated] = useState({});
  const [search, setSearch] = useState("");
  const [ordering, setOrdering] = useState("");
  const [filters, setFilters] = useState({});
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [formOpen, setFormOpen] = useState(false);

  const relationEndpoints = useMemo(
    () => [...new Set([
      ...module.fields.filter((field) => field.endpoint).map((field) => field.endpoint),
      ...(module.filters || []).filter((filter) => filter.endpoint).map((filter) => filter.endpoint),
    ])],
    [module],
  );

  useEffect(() => {
    let active = true;
    Promise.all(relationEndpoints.map(async (endpoint) => {
      const data = await api.getAll(`/${endpoint}/`);
      return [endpoint, data];
    })).then((entries) => {
      if (active) setRelated(Object.fromEntries(entries));
    }).catch((requestError) => {
      if (active) setError(getErrorMessage(requestError));
    });
    return () => { active = false; };
  }, [relationEndpoints]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const timer = window.setTimeout(() => {
      api.get(`/${module.endpoint}/`, {
        params: { page, search: search || undefined, ordering: ordering || undefined, ...filters },
      }).then(({ data }) => {
        if (!active) return;
        setRows(Array.isArray(data) ? data : data.results || []);
        setPageCount(data.count ? Math.max(1, Math.ceil(data.count / 25)) : 1);
      }).catch((requestError) => {
        if (active) setError(getErrorMessage(requestError));
      }).finally(() => {
        if (active) setLoading(false);
      });
    }, search ? 250 : 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [module.endpoint, page, search, ordering, filters]);

  const beginCreate = () => {
    setEditing(null);
    setForm(makeInitial(module.fields));
    setFormOpen(true);
    setFormError("");
  };

  const beginEdit = (record) => {
    setEditing(record);
    setForm(makeInitial(module.fields, record));
    setFormOpen(true);
    setFormError("");
  };

  function updateField(field, rawValue) {
    const next = structuredClone(form);
    let value = rawValue;
    if (field.numeric && rawValue !== "") value = Number(rawValue);
    if (field.type === "number" && rawValue !== "") value = Number(rawValue);
    setValue(next, field.name, value);
    setForm(next);
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    const payload = structuredClone(form);
    if (editing && payload.user?.password === "") delete payload.user.password;
    try {
      if (editing) await api.patch(`/${module.endpoint}/${editing.id}/`, payload);
      else await api.post(`/${module.endpoint}/`, payload);
      setEditing(null);
      setForm({});
      setFormOpen(false);
      setPage(1);
      const { data } = await api.get(`/${module.endpoint}/`, {
        params: { page: 1, search: search || undefined, ordering: ordering || undefined, ...filters },
      });
      setRows(Array.isArray(data) ? data : data.results || []);
      setPageCount(data.count ? Math.max(1, Math.ceil(data.count / 25)) : 1);
    } catch (requestError) {
      setFormError(getErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  async function remove(record) {
    if (!window.confirm(`Delete this ${(module.title || moduleKey).toLowerCase()} record? This cannot be undone.`)) return;
    setError("");
    try {
      await api.delete(`/${module.endpoint}/${record.id}/`);
      setRows((current) => current.filter((row) => row.id !== record.id));
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    }
  }

  const singular = (module.title || moduleKey).replace(/s$/, "");

  return (
    <section>
      {missingModule && <div role="alert" className="alert alert-warning mb-4">This section (<strong>{moduleKey}</strong>) is not configured in the UI. Please refresh or contact your administrator.</div>}

      <header className="page-head">
        <div>
          <span className="page-head__rule" aria-hidden="true" />
          <p className="eyebrow">Campus records</p>
          <h1 className="page-title mt-2">{module.title || moduleKey}</h1>
          <p className="lede">{module.description || ""}</p>
        </div>
        {canManage && (
          <button onClick={beginCreate} className="btn btn-primary">
            <Plus size={15} />Add {singular}
          </button>
        )}
      </header>

      {error && (
        <div role="alert" className="alert alert-error mb-4 flex items-start justify-between gap-3">
          <span>{error}</span>
          <button aria-label="Dismiss error" onClick={() => setError("")} className="text-[var(--danger)]"><X size={15} /></button>
        </div>
      )}

      {formOpen && (
        <form onSubmit={submit} className="panel mb-5">
          <div className="mb-5 flex items-start justify-between gap-4 border-b border-[var(--line-soft)] pb-4">
            <div>
              <h2 className="section-title">{editing ? `Edit ${singular}` : `Add ${singular}`}</h2>
              <p className="section-sub">Fields marked required must be completed.</p>
            </div>
            <button type="button" aria-label="Close form" onClick={() => { setEditing(null); setForm({}); setFormOpen(false); }} className="btn-icon"><X size={17} /></button>
          </div>
          <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2 xl:grid-cols-3">
            {module.fields.map((field) => {
              const value = getValue(form, field.name);
              const inputId = `${moduleKey}-${field.name.replaceAll(".", "-")}`;
              const required = field.required && !(editing && field.editOptional);
              const disabled = Boolean(editing && field.name.startsWith("user.") && ["user.username", "user.email"].includes(field.name));
              if (field.type === "checkbox") {
                return (
                  <label key={field.name} htmlFor={inputId} className="flex items-center gap-2 self-end pb-2.5 text-[13px] text-[var(--ink-soft)]">
                    <input id={inputId} type="checkbox" checked={Boolean(value)} onChange={(event) => updateField(field, event.target.checked)} className="checkbox" />
                    {field.label}
                  </label>
                );
              }
              if (field.type === "select" && field.options) {
                return (
                  <label key={field.name} htmlFor={inputId} className="form-label">
                    {field.label}
                    <select id={inputId} required={required} value={value ?? ""} onChange={(event) => updateField(field, event.target.value)} className="field mt-1.5">
                      <option value="">Select…</option>
                      {field.options.map(([optionValue, label]) => <option key={optionValue} value={optionValue}>{label}</option>)}
                    </select>
                  </label>
                );
              }
              if (field.type === "select") {
                const options = related[field.endpoint] || [];
                return (
                  <label key={field.name} htmlFor={inputId} className="form-label">
                    {field.label}
                    <select id={inputId} required={required} value={value ?? ""} onChange={(event) => updateField(field, event.target.value)} className="field mt-1.5" disabled={options.length === 0}>
                      <option value="">{field.optional ? "None" : "Select…"}</option>
                      {options.map((option) => (
                        <option key={option.id} value={field.optionValue ? getValue(option, field.optionValue) : option.id}>
                          {option[field.optionLabel] || option.name || option.code || option.id}
                          {field.endpoint === "sections" ? ` · ${option.name}` : ""}
                          {field.endpoint === "semesters" ? ` · Semester ${option.number}` : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                );
              }
              if (field.type === "textarea") {
                return (
                  <label key={field.name} htmlFor={inputId} className="form-label lg:col-span-2">
                    {field.label}
                    <textarea id={inputId} required={required} disabled={disabled} value={value ?? ""} onChange={(event) => updateField(field, event.target.value)} placeholder={field.placeholder || ""} className="field mt-1.5 min-h-24" />
                  </label>
                );
              }
              if (field.type === "datetime") {
                return (
                  <label key={field.name} htmlFor={inputId} className="form-label">
                    {field.label}
                    <input id={inputId} type="datetime-local" required={required} disabled={disabled} value={value ?? ""} onChange={(event) => updateField(field, event.target.value)} className="field mt-1.5" />
                  </label>
                );
              }
              return (
                <label key={field.name} htmlFor={inputId} className="form-label">
                  {field.label}
                  <input id={inputId} type={field.type || "text"} required={required} min={field.min} max={field.max} step={field.type === "number" ? "1" : undefined} disabled={disabled} value={value ?? ""} onChange={(event) => updateField(field, event.target.value)} placeholder={field.placeholder || ""} className="field mt-1.5" />
                </label>
              );
            })}
          </div>
          {formError && <p role="alert" className="alert alert-error mt-4">{formError}</p>}
          <div className="mt-5 flex justify-end gap-2 border-t border-[var(--line-soft)] pt-4">
            <button type="button" onClick={() => { setEditing(null); setForm({}); setFormOpen(false); }} className="btn btn-secondary">Cancel</button>
            <button disabled={saving} className="btn btn-primary">{saving ? "Saving…" : "Save record"}</button>
          </div>
        </form>
      )}

      <div className="panel panel-flush">
        <div className="table-toolbar">
          <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
            <Search size={15} className="search-icon" />
            <input
              value={search}
              onChange={(event) => { setSearch(event.target.value); setPage(1); }}
              aria-label={`Search ${(module.title || moduleKey).toLowerCase()}`}
              className="field search-input"
              placeholder={`Search ${(module.title || moduleKey).toLowerCase()}…`}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(module.filters || []).map((filter) => (
              <select
                key={filter.name}
                aria-label={`Filter by ${filter.label}`}
                value={filters[filter.name] || ""}
                onChange={(event) => { setFilters((current) => ({ ...current, [filter.name]: event.target.value })); setPage(1); }}
                className="field field-auto field-sm"
              >
                <option value="">All {(filter.label || "").toLowerCase()}</option>
                {filter.options
                  ? filter.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)
                  : (related[filter.endpoint] || []).map((option) => <option key={option.id} value={option.id}>{option[filter.optionLabel] || option.name}</option>)}
              </select>
            ))}
            <button onClick={() => setOrdering((value) => value ? "" : `-${module.orderingField}`)} className="btn btn-secondary btn-sm">
              <ArrowDownUp size={13} />{ordering ? "Descending" : "Sort"}
            </button>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table min-w-[680px]">
            <thead>
              <tr>
                {module.columns.map(([, label]) => <th key={label}>{label}</th>)}
                {canManage && <th className="text-right">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={module.columns.length + Number(canManage)} className="!py-12 !text-center text-[var(--ink-muted)]">Loading records…</td></tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={module.columns.length + Number(canManage)} className="!py-12 !text-center">
                    <p className="empty-title mt-0">No records found</p>
                    <p className="empty-sub mx-auto">{search ? "Try another search." : "Create the first record to get started."}</p>
                  </td>
                </tr>
              ) : rows.map((row) => (
                <tr key={row.id}>
                  {module.columns.map(([path]) => <td key={path} className="max-w-64 truncate">{displayValue(getValue(row, path), path)}</td>)}
                  {canManage && (
                    <td className="text-right">
                      <div className="inline-flex gap-1">
                        <button aria-label={`Edit ${module.title} record`} title="Edit record" onClick={() => beginEdit(row)} className="btn-icon"><Pencil size={15} /></button>
                        <button aria-label={`Delete ${module.title} record`} title="Delete record" onClick={() => remove(row)} className="btn-icon btn-icon-danger"><Trash2 size={15} /></button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="table-footer">
          <span>Page {page} of {pageCount}</span>
          <div className="flex gap-2">
            <button disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)} className="btn btn-secondary btn-sm">Previous</button>
            <button disabled={page >= pageCount || loading} onClick={() => setPage((value) => value + 1)} className="btn btn-secondary btn-sm">Next</button>
          </div>
        </div>
      </div>
    </section>
  );
}
