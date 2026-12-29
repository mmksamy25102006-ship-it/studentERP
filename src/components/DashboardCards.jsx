// src/components/DashboardCards.jsx

import { useEffect, useState } from "react";
import {
  FaClipboardCheck,
  FaBookOpen,
  FaChartLine,
  FaMoneyBillWave,
  FaBell,
  FaUserGraduate,
} from "react-icons/fa";
import { useAuth } from "../context/AuthContext";
import API from "../api";
import "./DashboardCards.css";

const SEMESTER_ORDER = [
  "Semester I",
  "Semester II",
  "Semester III",
  "Semester IV",
  "Semester V",
  "Semester VI",
];

const DashboardCards = () => {
  const { user } = useAuth();
  const studentId =
    user?.studentId || localStorage.getItem("studentId") || "";

  const [values, setValues] = useState({
    attendance: "—",
    cgpa: "—",
    courses: "—",
    fees: "—",
    notifications: "—",
    students: "—",
  });

  useEffect(() => {
    let active = true;

    const loadDashboardData = async () => {
      const requests = {
        attendance: studentId
          ? API.get(
              `/attendance/student/${encodeURIComponent(studentId)}`
            )
          : Promise.resolve(null),
        cgpa: studentId
          ? API.get(
              `/marks/student/${encodeURIComponent(studentId)}/semesters`
            )
          : Promise.resolve(null),
        courses: API.get("/timetable/entries"),
        fees: API.get("/fees"),
        notifications: API.get("/notifications"),
        students: API.get("/students/count"),
      };

      const entries = await Promise.allSettled(
        Object.values(requests)
      );

      if (!active) return;

      const keys = Object.keys(requests);
      const results = {};
      entries.forEach((entry, index) => {
        results[keys[index]] =
          entry.status === "fulfilled" ? entry.value : null;
      });

      const next = { ...values };

      const attendanceList =
        results.attendance?.data?.attendance || [];

      if (results.attendance && Array.isArray(attendanceList)) {
        const present = attendanceList.filter(
          (record) =>
            String(record.status ?? "")
              .trim()
              .toLowerCase() === "present"
        ).length;
        next.attendance = attendanceList.length
          ? `${Math.round((present / attendanceList.length) * 100)}%`
          : "0%";
      }

      const marksList = results.cgpa?.data?.marks || [];

      if (results.cgpa && Array.isArray(marksList) && marksList.length) {
        const latest = [...marksList].sort(
          (a, b) =>
            SEMESTER_ORDER.indexOf(a.semester) -
            SEMESTER_ORDER.indexOf(b.semester)
        )[marksList.length - 1];

        let cgpa = Number(latest.overallCGPA || 0);

        if (!cgpa && Array.isArray(latest.subjects)) {
          let weighted = 0;
          let credits = 0;
          latest.subjects.forEach((subject) => {
            const points = Number(subject.gradePoints || 0);
            const credit = Number(subject.credits || 0);
            if (points > 0 && credit > 0) {
              weighted += points * credit;
              credits += credit;
            }
          });
          if (credits > 0) {
            cgpa = weighted / credits;
          }
        }

        next.cgpa = Number(cgpa || 0).toFixed(2);
      } else if (results.cgpa) {
        next.cgpa = "0.00";
      }

      const timetableEntries =
        results.courses?.data?.entries || [];

      if (
        results.courses &&
        Array.isArray(timetableEntries)
      ) {
        const subjects = new Set(
          timetableEntries
            .map((entry) =>
              String(
                entry.subjectName || entry.subjectRaw || ""
              ).trim()
            )
            .filter(Boolean)
        );
        next.courses = String(subjects.size);
      }

      const feesList = results.fees?.data?.fees || [];

      if (results.fees && Array.isArray(feesList)) {
        const pending = feesList.reduce((total, fee) => {
          const calculated =
            Number(fee.totalFee || 0) - Number(fee.paidFee || 0);
          const amount =
            fee.pendingFee !== undefined
              ? Number(fee.pendingFee || 0)
              : calculated;
          return total + Math.max(0, amount);
        }, 0);
        next.fees = `₹${Math.round(pending).toLocaleString("en-IN")}`;
      }

      const notifications = results.notifications?.data;

      if (
        results.notifications &&
        Array.isArray(notifications)
      ) {
        next.notifications = String(
          notifications.filter((item) => !item.read).length
        );
      }

      const studentCount =
        results.students?.data?.count;

      if (
        results.students &&
        studentCount !== undefined
      ) {
        next.students = Number(studentCount).toLocaleString(
          "en-IN"
        );
      }

      setValues(next);
    };

    loadDashboardData();

    return () => {
      active = false;
    };
  }, [studentId]);

  const cards = [
    {
      id: 1,
      title: "Attendance",
      value: values.attendance,
      icon: <FaClipboardCheck />,
      subtitle: "Overall Attendance",
      className: "attendance-card",
    },
    {
      id: 2,
      title: "CGPA",
      value: values.cgpa,
      icon: <FaChartLine />,
      subtitle: "Current Semester",
      className: "cgpa-card",
    },
    {
      id: 3,
      title: "Courses",
      value: values.courses,
      icon: <FaBookOpen />,
      subtitle: "Enrolled Subjects",
      className: "courses-card",
    },
    {
      id: 4,
      title: "Fees",
      value: values.fees,
      icon: <FaMoneyBillWave />,
      subtitle: "Pending Amount",
      className: "fees-card",
    },
    {
      id: 5,
      title: "Notifications",
      value: values.notifications,
      icon: <FaBell />,
      subtitle: "Unread Notices",
      className: "notification-card",
    },
    {
      id: 6,
      title: "Students",
      value: values.students,
      icon: <FaUserGraduate />,
      subtitle: "College Strength",
      className: "students-card",
    },
  ];

  return (
    <div className="dashboard-cards">
      {cards.map((card) => (
        <div
          key={card.id}
          className={`dashboard-card ${card.className}`}
        >
          <div className="card-decoration"></div>

          <div className="card-content">

            {/* Card Header */}
            <div className="card-header">
              <div className="card-icon">
                {card.icon}
              </div>

              <div className="card-title">
                {card.title}
              </div>
            </div>

            {/* Main Value */}
            <div className="card-value">
              {card.value}
            </div>

            {/* Footer */}
            <div className="card-footer">
              <span>{card.subtitle}</span>

              <span className="card-arrow">
                →
              </span>
            </div>

          </div>
        </div>
      ))}
    </div>
  );
};

export default DashboardCards;
