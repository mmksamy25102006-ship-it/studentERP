import { useEffect, useState } from "react";
import {
  FaUserTie,
  FaUsers,
  FaBookOpen,
  FaClipboardCheck,
  FaChalkboardTeacher,
  FaBell,
} from "react-icons/fa";
import FacultyAttendanceCalendar from "../components/FacultyAttendanceCalendar";
import { useAuth } from "../context/AuthContext";
import API from "../api";
import { DEFAULT_TIMETABLE_CONFIG } from "../data/timetableData";
import "./FacultyDashboard.css";

const normId = (value) =>
  String(value ?? "").trim().toUpperCase();

const getTodayDate = () => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
};

const FacultyDashboard = () => {
  const { user } = useAuth();
  const facultyId = user?.facultyId || localStorage.getItem("facultyId") || "";

  const [todayClasses, setTodayClasses] = useState([]);
  const [todayMessage, setTodayMessage] = useState("");
  const [totalStudents, setTotalStudents] = useState(0);
  const [subjectsCount, setSubjectsCount] = useState(0);
  const [attendancePercent, setAttendancePercent] = useState(0);

  useEffect(() => {
    let active = true;

    const loadTodayClasses = async () => {
      try {
        setTodayMessage("");

        const [response, meRes, studentsRes, attendanceRes] =
          await Promise.all([
            API.get("/timetable/entries", {
              params: { date: getTodayDate() },
            }),
            API.get("/timetable/faculty/me"),
            API.get("/students"),
            API.get("/attendance"),
          ]);

        if (!active) return;

        const payload = response.data || {};
        const entries = Array.isArray(payload.entries)
          ? payload.entries
          : [];

        const classes = entries
          .map((entry) => {
            const period = Number(entry.period);
            const configPeriod =
              DEFAULT_TIMETABLE_CONFIG.periods.find(
                (item) => item.period === period
              );

            return {
              subject:
                String(entry.subjectName || entry.subjectRaw || "").trim(),
              section: entry.classLabel || "",
              time: configPeriod
                ? `${configPeriod.start} - ${configPeriod.end}`
                : "",
              room: entry.labNo
                ? `Lab ${entry.labNo}`
                : entry.sessionType === "LAB" ||
                    entry.sessionType === "PROJECT"
                  ? "Lab"
                  : "-",
              period,
            };
          })
          .filter((item) => item.subject)
          .sort((a, b) => a.period - b.period);

        setTodayClasses(classes);

        const studentsList = Array.isArray(studentsRes.data)
          ? studentsRes.data
          : studentsRes.data?.students || [];
        setTotalStudents(studentsList.length);

        const meEntries = Array.isArray(meRes.data?.entries)
          ? meRes.data.entries
          : [];
        const subjectSet = new Set(
          meEntries
            .map((entry) =>
              String(entry.subjectName || entry.subjectRaw || "").trim()
            )
            .filter(Boolean)
        );
        setSubjectsCount(subjectSet.size);

        const attendanceList = Array.isArray(attendanceRes.data)
          ? attendanceRes.data
          : attendanceRes.data?.attendance || [];
        const myAttendance = facultyId
          ? attendanceList.filter(
              (record) =>
                normId(record.facultyId) === normId(facultyId)
            )
          : [];
        const presentCount = myAttendance.filter(
          (record) =>
            String(record.status ?? "").trim().toLowerCase() ===
            "present"
        ).length;
        setAttendancePercent(
          myAttendance.length
            ? Math.round((presentCount / myAttendance.length) * 100)
            : 0
        );

        if (classes.length === 0) {
          setTodayMessage(
            payload.warning ||
              (payload.resolution?.state === "HOLIDAY"
                ? "Holiday - no classes scheduled today."
                : "No classes scheduled for today.")
          );
        }
      } catch (err) {
        if (active) {
          setTodayClasses([]);
          setTodayMessage(
            err.response?.data?.message ||
              "Unable to load today's classes."
          );
        }
      }
    };

    loadTodayClasses();

    return () => {
      active = false;
    };
  }, [facultyId]);

  const stats = [
    {
      title: "Total Students",
      value: String(totalStudents),
      icon: <FaUsers />,
      className: "students-stat",
    },
    {
      title: "Subjects",
      value: String(subjectsCount),
      icon: <FaBookOpen />,
      className: "subjects-stat",
    },
    {
      title: "Attendance",
      value: `${attendancePercent}%`,
      icon: <FaClipboardCheck />,
      className: "attendance-stat",
    },
    {
      title: "Classes Today",
      value: String(todayClasses.length),
      icon: <FaChalkboardTeacher />,
      className: "classes-stat",
    },
  ];

  const notices = [
    "Faculty Meeting on Friday - 3:00 PM",
    "Internal Marks Submission Deadline: 30 July",
    "Upload Attendance Before 5 PM",
  ];

  return (
    <div className="faculty-dashboard">

      {/* Header */}
      <div className="dashboard-header">
        <h1>
          <FaUserTie />
          Faculty Dashboard
        </h1>

        <p>Welcome back, Professor</p>
      </div>


      {/* Statistics */}
      <div className="stats-grid">

        {stats.map((item, index) => (
          <div
            className={`stat-card ${item.className}`}
            key={index}
          >

            <div className="icon">
              {item.icon}
            </div>

            <div className="stat-info">
              <h2>{item.value}</h2>
              <p>{item.title}</p>
            </div>

            <div className="stat-decoration"></div>

          </div>
        ))}

      </div>


      {/* Dashboard Content */}
      <div className="dashboard-content">

        {/* Today's Classes */}
        <div className="cardfaculty">

          <div className="section-title">
            <div className="title-icon">
              <FaChalkboardTeacher />
            </div>

            <div>
              <h2>Today's Classes</h2>
              <p>Your scheduled classes for today</p>
            </div>
          </div>


          <div className="table-containerfaculty">

            <table>

              <thead>
                <tr>
                  <th>Subject</th>
                  <th>Section</th>
                  <th>Time</th>
                  <th>Room</th>
                </tr>
              </thead>

              <tbody>

                {todayClasses.length === 0 ? (
                  <tr>
                    <td colSpan="4">{todayMessage || "No classes scheduled for today."}</td>
                  </tr>
                ) : (
                  todayClasses.map((item, index) => (
                    <tr key={index}>
                      <td>{item.subject}</td>
                      <td>{item.section}</td>
                      <td>{item.time}</td>
                      <td>{item.room}</td>
                    </tr>
                  ))
                )}

              </tbody>

            </table>

          </div>

        </div>


        {/* Notifications */}
        <div className="cardfaculty">

          <div className="section-title">

            <div className="title-icon notification-title">
              <FaBell />
            </div>

            <div>
              <h2>Notifications</h2>
              <p>Latest faculty updates</p>
            </div>

          </div>


          <ul className="notice-list">

            {notices.map((notice, index) => (
              <li key={index}>
                <span className="notice-dot"></span>
                {notice}
              </li>
            ))}

          </ul>

        </div>

      </div>

      <div className="faculty-calendar-section">
        <FacultyAttendanceCalendar />
      </div>

    </div>
  );
};

export default FacultyDashboard;
