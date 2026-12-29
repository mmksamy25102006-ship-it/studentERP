import { useEffect, useState } from "react";
import {
  FaBookOpen,
  FaSearch,
  FaUsers,
  FaClock,
  FaMapMarkerAlt,
  FaGraduationCap,
  FaArrowRight,
  FaChalkboardTeacher,
} from "react-icons/fa";

import API from "../../api";
import { DEFAULT_TIMETABLE_CONFIG } from "../../data/timetableData";
import "./MyClasses.css";

const norm = (value) =>
  String(value ?? "").trim().toUpperCase();

const countStudentsForEntry = (students, entry) => {
  const label = norm(entry.classLabel);
  const department = norm(entry.department);
  const program = norm(entry.program);
  const year = norm(entry.classYear);
  const section = norm(entry.section);

  return students.filter((student) => {
    const studentLabel = norm(student.classLabel);
    const studentDepartment = norm(student.department);
    const studentProgram = norm(student.program);
    const studentYear = norm(student.year);
    const studentSection = norm(student.section);

    if (label && studentLabel) {
      return studentLabel === label;
    }

    if (year && studentYear && department && studentDepartment) {
      return (
        studentYear === year &&
        studentDepartment === department &&
        (!program || !studentProgram || studentProgram === program) &&
        (!section || !studentSection || studentSection === section)
      );
    }

    return false;
  }).length;
};

const getTodayDate = () => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
};

const MyClasses = () => {
  const [search, setSearch] = useState("");
  const [classData, setClassData] = useState([]);
  const [todayCount, setTodayCount] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const loadClasses = async () => {
      try {
        setError("");

        const [meRes, studentsRes, todayRes] =
          await Promise.all([
            API.get("/timetable/faculty/me"),
            API.get("/students"),
            API.get("/timetable/entries", {
              params: { date: getTodayDate() },
            }),
          ]);

        if (!active) return;

        const me = meRes.data || {};
        const entries = Array.isArray(me.entries)
          ? me.entries
          : [];

        const studentData =
          Array.isArray(studentsRes.data)
            ? studentsRes.data
            : studentsRes.data?.students ||
              [];

        const todayEntries =
          Array.isArray(todayRes.data?.entries)
            ? todayRes.data.entries
            : [];

        setTodayCount(todayEntries.length);

        if (me.warning) {
          setError(me.warning);
        }

        const grouped = new Map();

        entries.forEach((entry) => {
          const subject =
            String(
              entry.subjectName ||
                entry.subjectRaw ||
                ""
            ).trim();

          if (!subject) return;

          const classLabel =
            String(entry.classLabel || "").trim();

          const key = `${norm(subject)}__${norm(classLabel)}`;

          if (!grouped.has(key)) {
            grouped.set(key, {
              id: key,
              subject,
              classLabel,
              department:
                [entry.program, entry.department]
                  .filter(Boolean)
                  .join(" ") || classLabel,
              year: entry.classYear || "",
              section: entry.section || classLabel,
              students: countStudentsForEntry(
                studentData,
                entry
              ),
              room: entry.labNo
                ? `Lab ${entry.labNo}`
                : entry.sessionType ===
                    "LAB" ||
                    entry.sessionType ===
                      "PROJECT"
                  ? "Lab"
                  : "-",
              times: new Set(),
            });
          }

          const configPeriod =
            DEFAULT_TIMETABLE_CONFIG.periods.find(
              (item) =>
                item.period === Number(entry.period)
            );

          if (configPeriod) {
            grouped
              .get(key)
              .times.add(
                `${configPeriod.start} - ${configPeriod.end}`
              );
          }
        });

        const classes = Array.from(
          grouped.values()
        ).map((item) => ({
          id: item.id,
          subject: item.subject,
          department: item.department,
          year: item.year,
          section: item.section,
          students: item.students,
          room: item.room,
          time: Array.from(item.times).join(", "),
        }));

        setClassData(classes);
      } catch (err) {
        if (active) {
          setClassData([]);
          setTodayCount(0);
          setError(
            err.response?.data?.message ||
              "Unable to load your classes."
          );
        }
      }
    };

    loadClasses();

    return () => {
      active = false;
    };
  }, []);

  const filteredClasses = classData.filter(
    (item) =>
      item.subject.toLowerCase().includes(search.toLowerCase()) ||
      item.department.toLowerCase().includes(search.toLowerCase()) ||
      item.section.toLowerCase().includes(search.toLowerCase()) ||
      String(item.classLabel || "")
        .toLowerCase()
        .includes(search.toLowerCase())
  );

  const totalStudents = classData.reduce(
    (total, item) => total + item.students,
    0
  );

  return (
    <div className="myclasses-page">

      {/* =================================================
          HEADER
      ================================================= */}

      <div className="classes-header">

        <div className="classes-title">

          <div className="classes-breadcrumb">
            Faculty Dashboard
            <FaArrowRight />
            My Classes
          </div>

          <h1>
            <span className="classes-title-icon">
              <FaChalkboardTeacher />
            </span>

            My Classes
          </h1>

          <p>
            Manage and monitor all your assigned classes.
          </p>

        </div>


        {/* SEARCH */}

        <div className="classes-search">

          <FaSearch />

          <input
            type="text"
            placeholder="Search classes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

        </div>

      </div>


      {/* =================================================
          SUMMARY
      ================================================= */}

      <div className="summary-grid">

        <div className="summary-card">

          <div className="summary-icon blue-icon">
            <FaBookOpen />
          </div>

          <div className="summary-content">
            <span>Total Classes</span>
            <strong>{classData.length}</strong>
          </div>

        </div>


        <div className="summary-card">

          <div className="summary-icon green-icon">
            <FaUsers />
          </div>

          <div className="summary-content">
            <span>Total Students</span>
            <strong>{totalStudents}</strong>
          </div>

        </div>


        <div className="summary-card">

          <div className="summary-icon purple-icon">
            <FaClock />
          </div>

          <div className="summary-content">
            <span>Today's Classes</span>
            <strong>{todayCount}</strong>
          </div>

        </div>

      </div>


      {/* =================================================
          SECTION HEADER
      ================================================= */}

      <div className="class-section-header">

        <div>
          <h2>Assigned Classes</h2>
          <p>
            View details of your current teaching schedule.
          </p>
        </div>

        <span className="class-count">
          {filteredClasses.length} Classes
        </span>

      </div>


      {/* =================================================
          CLASS GRID
      ================================================= */}

      <div className="class-grid">

        {filteredClasses.map((item) => (

          <div
            className="class-card"
            key={item.id}
          >

            {/* CARD TOP */}

            <div className="class-card-top">

              <div className="class-subject-icon">
                <FaBookOpen />
              </div>

              <span className="class-badge">
                Section {item.section}
              </span>

            </div>


            {/* SUBJECT */}

            <div className="subject">

              <h3>{item.subject}</h3>

              <p>
                <FaGraduationCap />
                {item.department}
              </p>

            </div>


            {/* DETAILS */}

            <div className="myclass-info">

              <div className="class-detail">

                <span className="detail-icon">
                  <FaGraduationCap />
                </span>

                <div>
                  <small>Year</small>
                  <strong>{item.year}</strong>
                </div>

              </div>


              <div className="class-detail">

                <span className="detail-icon">
                  <FaMapMarkerAlt />
                </span>

                <div>
                  <small>Room</small>
                  <strong>{item.room}</strong>
                </div>

              </div>


              <div className="class-detail">

                <span className="detail-icon">
                  <FaClock />
                </span>

                <div>
                  <small>Class Time</small>
                  <strong>{item.time}</strong>
                </div>

              </div>

            </div>


            {/* FOOTER */}

            <div className="class-footer">

              <div className="students">

                <FaUsers />

                <span>
                  {item.students} Students
                </span>

              </div>

              <button className="view-btn">
                View Class
                <FaArrowRight />
              </button>

            </div>

          </div>

        ))}

      </div>


      {/* EMPTY */}

      {filteredClasses.length === 0 && (

        <div className="no-classes">

          <div className="no-classes-icon">
            <FaSearch />
          </div>

          <h3>No classes found</h3>

          <p>
            {error ||
              "Try searching with a different subject, department or section."}
          </p>

        </div>

      )}

    </div>
  );
};

export default MyClasses;
