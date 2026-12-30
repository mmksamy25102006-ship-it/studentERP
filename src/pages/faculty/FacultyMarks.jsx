import {
  useCallback,
  useMemo,
  useEffect,
  useState,
} from "react";
import {
  FaSave,
  FaUserGraduate,
  FaBook,
  FaCheckCircle,
  FaExclamationCircle,
  FaSyncAlt,
} from "react-icons/fa";

import API from "../../api";
import { useAuth } from "../../context/AuthContext";
import "./FacultyMarks.css";

const normSubject = (value) =>
  String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ");

const SEMESTER_TO_TIMETABLE = {
  "Semester I": { classYear: "I" },
  "Semester II": { classYear: "I" },
  "Semester III": { classYear: "II" },
  "Semester IV": { classYear: "II" },
  "Semester V": { classYear: "III" },
  "Semester VI": { classYear: "III" },
};

const normalizeYear = (value) => {
  const raw = String(value ?? "")
    .trim()
    .toUpperCase();

  if (
    raw.includes("III") ||
    raw.includes("THIRD") ||
    raw.includes("3")
  ) {
    return "III";
  }

  if (
    raw.includes("II") ||
    raw.includes("SECOND") ||
    raw.includes("2")
  ) {
    return "II";
  }

  if (
    raw.includes("I") ||
    raw.includes("FIRST") ||
    raw.includes("1")
  ) {
    return "I";
  }

  return "";
};

const resolveTargetYear = (
  studentYear,
  semester
) =>
  normalizeYear(studentYear) ||
  SEMESTER_TO_TIMETABLE[semester]?.classYear ||
  "";

const buildTimetableAssignments = (
  entries,
  targetYear,
  facultyId
) => {
  const unique = new Map();

  entries.forEach((entry) => {
    const entryYear = normalizeYear(
      entry.classYear
    );

    if (
      targetYear &&
      entryYear &&
      entryYear !== targetYear
    ) {
      return;
    }

    const label = String(
      entry.subjectName ||
        entry.subjectRaw ||
        ""
    ).trim();
    const key = normSubject(label);

    if (key && !unique.has(key)) {
      unique.set(key, label);
    }
  });

  return Array.from(unique.values()).map(
    (subject) => ({
      subject,
      credits: 3,
      facultyId,
    })
  );
};

/* =========================================================
   DEFAULT STUDENTS
   Used only when no students exist in MongoDB yet
========================================================= */

const initialStudents = [
  {
    id: 1,
    rollNo: "22CS001",
    name: "Arun Kumar",
  },
  {
    id: 2,
    rollNo: "22CS002",
    name: "Priya",
  },
  {
    id: 3,
    rollNo: "22CS003",
    name: "Rahul",
  },
  {
    id: 4,
    rollNo: "22CS004",
    name: "Sneha",
  },
];

const semesters = [
  "Semester I",
  "Semester II",
  "Semester III",
  "Semester IV",
  "Semester V",
  "Semester VI",
];

/* =========================================================
   GRADE CALCULATOR
========================================================= */

const calculateGrade = (total) => {
  if (total >= 70) {
    return {
      grade: "A+",
      gradePoints: 10,
    };
  }

  if (total >= 60) {
    return {
      grade: "A",
      gradePoints: 9,
    };
  }

  if (total >= 50) {
    return {
      grade: "B+",
      gradePoints: 8,
    };
  }

  if (total >= 40) {
    return {
      grade: "B",
      gradePoints: 7,
    };
  }

  if (total >= 30) {
    return {
      grade: "C",
      gradePoints: 6,
    };
  }

  return {
    grade: "F",
    gradePoints: 0,
  };
};

/* =========================================================
   COMPONENT
========================================================= */

const FacultyMarks = () => {
  const { user } = useAuth();

  const facultyId =
    user?.facultyId ||
    localStorage.getItem("facultyId") ||
    null;

  const [students, setStudents] = useState(initialStudents);

  const [selectedRollNo, setSelectedRollNo] =
    useState(initialStudents[0].rollNo);

  const [selectedSemester, setSelectedSemester] =
    useState("Semester I");

  const [timetableEntries, setTimetableEntries] =
    useState([]);

  const [facultySubjects, setFacultySubjects] = useState([]);

  const [allMarks, setAllMarks] = useState([]);

  const [subjects, setSubjects] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  /* =======================================================
     LOAD FACULTY SUBJECTS
  ======================================================= */

  const fetchFacultySubjects = useCallback(async () => {
    if (!facultyId) {
      setTimetableEntries([]);
      setFacultySubjects([]);
      return [];
    }

    try {
      const response = await API.get(
        "/timetable/faculty/me"
      );

      const entries = Array.isArray(
        response.data?.entries
      )
        ? response.data.entries
        : [];

      setTimetableEntries(entries);

      return entries;
    } catch (err) {
      console.error(
        "FETCH FACULTY SUBJECTS ERROR:",
        err
      );

      setTimetableEntries([]);
      setFacultySubjects([]);

      return [];
    }
  }, [facultyId]);

  /* =======================================================
     LOAD SELECTED STUDENT SUBJECTS
  ======================================================= */

  const loadStudentSubjects = useCallback((
    student,
    assignments
  ) => {
    /*
     * Only subjects assigned to this faculty
     * for the selected semester are displayed.
     */

    const assignedSubjects =
      assignments.map(
        (assignment) =>
          assignment.subject
      );

    if (
      assignedSubjects.length === 0
    ) {
      setSubjects([]);
      return;
    }

    const savedSubjects =
      Array.isArray(
        student?.subjects
      )
        ? student.subjects
        : [];

    const mergedSubjects =
      assignments.map(
        (assignment) => {
          const savedSubject =
            savedSubjects.find(
              (item) =>
                normSubject(
                  item.subject ||
                    item.subjectName
                ) ===
                normSubject(assignment.subject)
            );

          return {
            subject:
              assignment.subject,

            credits:
              Number(
                savedSubject?.credits ??
                  assignment.credits ??
                  3
              ),

            internal1:
              Number(
                savedSubject?.internal1 ||
                  0
              ),

            internal2:
              Number(
                savedSubject?.internal2 ||
                  0
              ),

            assignment:
              Number(
                savedSubject?.assignment ||
                  0
              ),

            lab:
              Number(
                savedSubject?.lab ||
                  0
              ),

            grade:
              savedSubject?.grade ||
              "-",

            gradePoints:
              Number(
                savedSubject?.gradePoints ||
                  0
              ),

            facultyId,
          };
        }
      );

    setSubjects(
      mergedSubjects
    );
  }, [facultyId]);
  /* =======================================================
     LOAD ALL STUDENTS + MARKS
  ======================================================= */

  const fetchStudentsAndMarks = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      if (!facultyId) {
        setStudents(initialStudents);
        setSubjects([]);

        setError(
          "Faculty ID is not available for this account. Please login again."
        );

        return;
      }

      /*
       * Load only subjects assigned to the logged-in faculty
       * for the selected semester.
       */

      const timetableData =
        await fetchFacultySubjects();

      if (timetableData.length === 0) {
        setSubjects([]);
      }

      /*
       * First get actual students from MongoDB.
       */

      let studentList = [];

      try {
        const studentResponse =
          await API.get("/students");

        const backendStudents =
          Array.isArray(studentResponse.data)
            ? studentResponse.data
            : studentResponse.data?.students ||
              [];

        if (backendStudents.length > 0) {
          studentList =
            backendStudents.map(
              (student, index) => ({
                id:
                  student._id ||
                  index + 1,

                rollNo:
                  student.studentId ||
                  student.rollNo ||
                  "",

                name:
                  student.name ||
                  "Student",

                year:
                  student.year || "",

                classLabel:
                  student.classLabel || "",
              })
            );

          studentList =
            studentList.filter(
              (student) =>
                student.rollNo
            );
        }
      } catch (studentError) {
        console.error(
          "FETCH STUDENTS ERROR:",
          studentError
        );
      }

      /*
       * If MongoDB has no students yet,
       * keep the existing fallback students.
       */

      if (studentList.length === 0) {
        studentList =
          initialStudents;
      }

      /*
       * Fetch all marks.
       */

      let backendMarks = [];

      try {
        const marksResponse =
          await API.get("/marks");

        backendMarks =
          Array.isArray(
            marksResponse.data
          )
            ? marksResponse.data
            : marksResponse.data?.marks ||
              [];
      } catch (marksError) {
        console.error(
          "FETCH ALL MARKS ERROR:",
          marksError
        );

        /*
         * No marks should not prevent the
         * faculty from entering new marks.
         */
        backendMarks = [];
      }

      setAllMarks(backendMarks);

      /*
       * Keep students that already have marks
       * in the list.
       */

      const existingStudentMap =
        new Map();

      backendMarks.forEach(
        (mark, index) => {
          if (!mark.rollNo) return;

          existingStudentMap.set(
            mark.rollNo,
            {
              id:
                mark._id ||
                `mark-${index}`,

              rollNo:
                mark.rollNo,

              name:
                mark.name ||
                "Student",

              year:
                mark.year || "",

              classLabel:
                mark.classLabel || "",
            }
          );
        }
      );

      studentList.forEach(
        (student) => {
          existingStudentMap.set(
            student.rollNo,
            student
          );
        }
      );

      const combinedStudents =
        Array.from(
          existingStudentMap.values()
        ).map((student) => {
          const matched =
            studentList.find(
              (item) =>
                item.rollNo ===
                student.rollNo
            );

          return {
            ...student,
            year:
              student.year ||
              matched?.year ||
              "",
            classLabel:
              student.classLabel ||
              matched?.classLabel ||
              "",
          };
        });

      setStudents(
        combinedStudents
      );

      const selectedExists =
        combinedStudents.some(
          (student) =>
            student.rollNo ===
            selectedRollNo
        );

      let activeRollNo =
        selectedRollNo;

      if (
        !selectedExists &&
        combinedStudents.length > 0
      ) {
        activeRollNo =
          combinedStudents[0].rollNo;

        setSelectedRollNo(
          activeRollNo
        );
      }

      /*
       * Load marks for the selected
       * student + semester.
       *
       * If the student has no marks,
       * selectedMark will simply be undefined.
       */

      const selectedMark =
        backendMarks.find(
          (mark) =>
            mark.rollNo ===
              activeRollNo &&
            mark.semester ===
              selectedSemester
        );

      const activeStudent =
        combinedStudents.find(
          (student) =>
            student.rollNo ===
            activeRollNo
        );

      const targetYear =
        resolveTargetYear(
          activeStudent?.year ||
            activeStudent?.classLabel,
          selectedSemester
        );

      const assignments =
        buildTimetableAssignments(
          timetableData,
          targetYear,
          facultyId
        );

      setFacultySubjects(
        assignments
      );

      loadStudentSubjects(
        selectedMark,
        assignments
      );
    } catch (err) {
      console.error(
        "FETCH STUDENT MARKS ERROR:",
        err
      );

      setError(
        err.response?.data?.message ||
          "Unable to load student marks from server."
      );
    } finally {
      setLoading(false);
    }
  }, [facultyId, selectedSemester, selectedRollNo, loadStudentSubjects, fetchFacultySubjects]);

  /* =======================================================
     INITIAL LOAD

     Only faculty or semester changes reload everything.
     The loader must not be a dependency here: its identity
     changes with the selected student and with data it
     fetches itself, so depending on it would make every
     load trigger the next one forever. Student changes
     fetch their own marks in handleStudentChange.
  ======================================================= */

  useEffect(() => {
    fetchStudentsAndMarks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    facultyId,
    selectedSemester,
  ]);

  /* =======================================================
     WHEN STUDENT CHANGES
  ======================================================= */

  const handleStudentChange =
    (rollNo) => {
      setSelectedRollNo(
        rollNo
      );

      setMessage("");
      setError("");

      /*
       * The full marks list fetched with the page is keyed by
       * rollNo + semester, so switching students reads it
       * locally instead of asking the server again. The old
       * /marks/student/:rollNo request answered 404 for every
       * student who simply has no marks for this semester yet
       * - correct, but a red console entry for a normal
       * state - and it returned the latest semester's
       * document regardless of the selected semester.
       */

      const markData =
        allMarks.find(
          (item) =>
            item.rollNo === rollNo &&
            item.semester === selectedSemester
        ) || null;

      const selectedStudent =
        students.find(
          (student) =>
            student.rollNo === rollNo
        );

      const targetYear =
        resolveTargetYear(
          selectedStudent?.year ||
            selectedStudent?.classLabel,
          selectedSemester
        );

      const assignments =
        buildTimetableAssignments(
          timetableEntries,
          targetYear,
          facultyId
        );

      setFacultySubjects(
        assignments
      );

      loadStudentSubjects(
        markData,
        assignments
      );
    };

  /* =======================================================
     SEMESTER CHANGE
  ======================================================= */

  const handleSemesterChange =
    (semester) => {
      setSelectedSemester(
        semester
      );

      setMessage("");
      setError("");
    };

  /* =======================================================
     INPUT CHANGE
  ======================================================= */

  const handleChange = (
    index,
    field,
    value
  ) => {
    let numericValue =
      Number(value);

    if (
      Number.isNaN(
        numericValue
      )
    ) {
      numericValue = 0;
    }

    /* ---------------------------------
       Maximum marks
    --------------------------------- */

    const limits = {
      internal1: 20,
      internal2: 20,
      assignment: 10,
      lab: 25,
    };

    const max =
      limits[field];

    if (
      numericValue < 0
    ) {
      numericValue = 0;
    }

    if (
      max &&
      numericValue > max
    ) {
      numericValue = max;
    }

    setSubjects(
      (prev) => {
        const updated = [
          ...prev,
        ];

        updated[index] = {
          ...updated[index],
          [field]:
            numericValue,
        };

        /* Calculate total */

        const total =
          Number(
            updated[index]
              .internal1 || 0
          ) +
          Number(
            updated[index]
              .internal2 || 0
          ) +
          Number(
            updated[index]
              .assignment || 0
          ) +
          Number(
            updated[index]
              .lab || 0
          );

        /* Calculate grade */

        const gradeData =
          calculateGrade(
            total
          );

        updated[index] = {
          ...updated[index],

          grade:
            gradeData.grade,

          gradePoints:
            gradeData.gradePoints,
        };

        return updated;
      }
    );
  };

  /* =======================================================
     CALCULATE SGPA
  ======================================================= */

  const sgpa = useMemo(
    () => {
      let totalCredits = 0;
      let weightedPoints = 0;

      subjects.forEach(
        (subject) => {
          const credits =
            Number(
              subject.credits ||
                0
            );

          const gradePoints =
            Number(
              subject.gradePoints ||
                0
            );

          totalCredits +=
            credits;

          weightedPoints +=
            credits *
            gradePoints;
        }
      );

      if (
        totalCredits === 0
      ) {
        return 0;
      }

      return (
        weightedPoints /
        totalCredits
      );
    },
    [subjects]
  );

  /* =======================================================
     TOTAL MARKS
  ======================================================= */

  const totalMarks =
    useMemo(() => {
      return subjects.reduce(
        (sum, subject) => {
          return (
            sum +
            Number(
              subject.internal1 ||
                0
            ) +
            Number(
              subject.internal2 ||
                0
            ) +
            Number(
              subject.assignment ||
                0
            ) +
            Number(
              subject.lab ||
                0
            )
          );
        },
        0
      );
    }, [subjects]);

  /* =======================================================
     SELECTED STUDENT
  ======================================================= */

  const selectedStudent =
    students.find(
      (student) =>
        student.rollNo ===
        selectedRollNo
    );

  /* =======================================================
     SAVE MARKS TO MONGODB
  ======================================================= */

  const saveMarks = async () => {
    try {
      setSaving(true);

      setMessage("");
      setError("");

      if (
        !selectedStudent
      ) {
        setError(
          "Please select a student."
        );

        return;
      }

      if (
        subjects.length === 0
      ) {
        setError(
          `No subjects are assigned to you for ${selectedSemester}.`
        );

        return;
      }

      /*
       * Calculate final subject values.
       */

      const finalSubjects =
        subjects.map(
          (subject) => {
            const total =
              Number(
                subject.internal1 ||
                  0
              ) +
              Number(
                subject.internal2 ||
                  0
              ) +
              Number(
                subject.assignment ||
                  0
              ) +
              Number(
                subject.lab ||
                  0
              );

            const gradeData =
              calculateGrade(
                total
              );

            return {
              ...subject,

              internal1:
                Number(
                  subject.internal1 ||
                    0
                ),

              internal2:
                Number(
                  subject.internal2 ||
                    0
                ),

              assignment:
                Number(
                  subject.assignment ||
                    0
                ),

              lab:
                Number(
                  subject.lab ||
                    0
                ),

              grade:
                gradeData.grade,

              gradePoints:
                gradeData.gradePoints,
            };
          }
        );

      /*
       * Data sent to backend.
       *
       * The student's unique identifier
       * is used as Mark rollNo.
       */

      const marksData = {
        rollNo:
          selectedStudent.rollNo,

        name:
          selectedStudent.name,

        semester:
          selectedSemester,

        subjects:
          finalSubjects,

        overallCGPA:
          Number(
            sgpa.toFixed(2)
          ),

        predictedRank: 0,
      };

      console.log(
        "Sending marks:",
        marksData
      );

      /*
       * PUT request.
       *
       * API automatically sends the JWT token.
       */

      const response =
        await API.put(
          `/marks/${encodeURIComponent(
            selectedStudent.rollNo
          )}`,
          marksData
        );

      console.log(
        "Updated:",
        response.data
      );

      /*
       * Update UI with saved data.
       */

      setSubjects(
        finalSubjects
      );

      setMessage(
        `Marks updated successfully for ${selectedStudent.rollNo}`
      );

      /*
       * Refresh data.
       */

      await fetchStudentsAndMarks();
    } catch (err) {
      console.error(
        "SAVE MARKS ERROR:",
        err
      );

      console.error(
        "STATUS:",
        err.response?.status
      );

      console.error(
        "BACKEND RESPONSE:",
        err.response?.data
      );

      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          err.message ||
          "Failed to update marks."
      );
    } finally {
      setSaving(false);
    }
  };

  /* =======================================================
     LOADING
  ======================================================= */

  if (loading) {
    return (
      <div className="faculty-marks-page">
        <div className="faculty-loading">
          <FaSyncAlt className="loading-icon" />

          <p>
            Loading faculty subjects and
            student marks...
          </p>
        </div>
      </div>
    );
  }

  /* =======================================================
     UI
  ======================================================= */

  return (
    <div className="faculty-marks-page">

      {/* ===================================================
          HEADER
      =================================================== */}

      <div className="faculty-marks-header">
        <div>
          <div className="faculty-title">
            <FaBook />

            <h1>
              Student Marks
            </h1>
          </div>

          <p>
            Manage internal assessments,
            assignments and laboratory marks
          </p>
        </div>

        <button
          className="refresh-btn"
          onClick={
            fetchStudentsAndMarks
          }
          disabled={saving}
        >
          <FaSyncAlt />

          Refresh
        </button>
      </div>

      {/* ===================================================
          STUDENT SELECTOR
      =================================================== */}

      <div className="student-selector-card">

        <div className="selector-icon">
          <FaUserGraduate />
        </div>

        <div className="selector-content">

          <label>
            Select Student
          </label>

          <select
            value={
              selectedRollNo
            }
            onChange={(e) =>
              handleStudentChange(
                e.target.value
              )
            }
          >
            {students.map(
              (student) => (
                <option
                  key={
                    student.rollNo
                  }
                  value={
                    student.rollNo
                  }
                >
                  {student.rollNo}
                  {" — "}
                  {student.name}
                </option>
              )
            )}
          </select>

        </div>

        {selectedStudent && (
          <div className="selected-student-info">

            <strong>
              {
                selectedStudent.name
              }
            </strong>

            <span>
              {
                selectedStudent.rollNo
              }
            </span>

          </div>
        )}

      </div>

      {/* ===================================================
          SEMESTER SELECTOR
      =================================================== */}

      <div className="student-selector-card semester-selector-card">

        <div className="selector-icon">
          <FaBook />
        </div>

        <div className="selector-content">

          <label>
            Select Semester
          </label>

          <select
            value={
              selectedSemester
            }
            onChange={(e) =>
              handleSemesterChange(
                e.target.value
              )
            }
          >
            {semesters.map(
              (semester) => (
                <option
                  key={semester}
                  value={semester}
                >
                  {semester}
                </option>
              )
            )}
          </select>

        </div>

        <div className="selected-student-info">

          <strong>
            {
              facultySubjects.length
            }{" "}
            Subject
            {
              facultySubjects.length ===
              1
                ? ""
                : "s"
            }
          </strong>

          <span>
            Assigned to you
          </span>

        </div>

      </div>

      {/* ===================================================
          SUCCESS MESSAGE
      =================================================== */}

      {message && (
        <div className="marks-success">

          <FaCheckCircle />

          <span>
            {message}
          </span>

        </div>
      )}

      {/* ===================================================
          ERROR MESSAGE
      =================================================== */}

      {error && (
        <div className="marks-error">

          <FaExclamationCircle />

          <span>
            {error}
          </span>

        </div>
      )}

      {/* ===================================================
          MARKS TABLE
      =================================================== */}

      <div className="faculty-marks-card">

        <div className="faculty-table-header">

          <div>
            <h2>
              Internal Assessment
            </h2>

            <p>
              Enter marks for{" "}
              {
                selectedStudent?.name
              }
            </p>
          </div>

          <div className="semester-badge">
            {
              selectedSemester
            }
          </div>

        </div>

        <div className="faculty-table-wrapper">

          <table>

            <thead>

              <tr>

                <th>
                  SUBJECT
                </th>

                <th>
                  CREDITS
                </th>

                <th>
                  CIA 1
                  <small>
                    /20
                  </small>
                </th>

                <th>
                  CIA 2
                  <small>
                    /20
                  </small>
                </th>

                <th>
                  ASSIGNMENT
                  <small>
                    /10
                  </small>
                </th>

                <th>
                  LAB
                  <small>
                    /25
                  </small>
                </th>

                <th>
                  TOTAL
                </th>

                <th>
                  GRADE
                </th>

              </tr>

            </thead>

            <tbody>

              {subjects.length ===
              0 ? (
                <tr>
                  <td
                    colSpan="8"
                    className="subject-name"
                  >
                    <strong>
                      No subjects assigned
                      to you for{" "}
                      {
                        selectedSemester
                      }
                      .
                    </strong>
                  </td>
                </tr>
              ) : (
                subjects.map(
                  (
                    subject,
                    index
                  ) => {

                    const total =
                      Number(
                        subject.internal1 ||
                          0
                      ) +
                      Number(
                        subject.internal2 ||
                          0
                      ) +
                      Number(
                        subject.assignment ||
                          0
                      ) +
                      Number(
                        subject.lab ||
                          0
                      );

                    return (
                      <tr
                        key={
                          subject.subject
                        }
                      >

                        {/* SUBJECT */}

                        <td className="subject-name">

                          <strong>
                            {
                              subject.subject
                            }
                          </strong>

                        </td>

                        {/* CREDITS */}

                        <td>

                          <span className="credits">
                            {
                              subject.credits
                            }
                          </span>

                        </td>

                        {/* CIA 1 */}

                        <td>

                          <input
                            type="number"
                            min="0"
                            max="20"
                            value={
                              subject.internal1
                            }
                            onChange={(
                              e
                            ) =>
                              handleChange(
                                index,
                                "internal1",
                                e.target.value
                              )
                            }
                          />

                        </td>

                        {/* CIA 2 */}

                        <td>

                          <input
                            type="number"
                            min="0"
                            max="20"
                            value={
                              subject.internal2
                            }
                            onChange={(
                              e
                            ) =>
                              handleChange(
                                index,
                                "internal2",
                                e.target.value
                              )
                            }
                          />

                        </td>

                        {/* ASSIGNMENT */}

                        <td>

                          <input
                            type="number"
                            min="0"
                            max="10"
                            value={
                              subject.assignment
                            }
                            onChange={(
                              e
                            ) =>
                              handleChange(
                                index,
                                "assignment",
                                e.target.value
                              )
                            }
                          />

                        </td>

                        {/* LAB */}

                        <td>

                          <input
                            type="number"
                            min="0"
                            max="25"
                            value={
                              subject.lab
                            }
                            onChange={(
                              e
                            ) =>
                              handleChange(
                                index,
                                "lab",
                                e.target.value
                              )
                            }
                          />

                        </td>

                        {/* TOTAL */}

                        <td>

                          <strong className="total-value">
                            {
                              total
                            }
                            /75
                          </strong>

                        </td>

                        {/* GRADE */}

                        <td>

                          <span
                            className={`faculty-grade grade-${String(
                              subject.grade
                            )
                              .replace(
                                "+",
                                "plus"
                              )
                              .replace(
                                "-",
                                "minus"
                              )}`}
                          >
                            {
                              subject.grade
                            }
                          </span>

                        </td>

                      </tr>
                    );
                  }
                )
              )}

            </tbody>

          </table>

        </div>

        {/* =================================================
            TABLE FOOTER
        ================================================= */}

        <div className="marks-card-footer">

          <div className="marks-stat">

            <span>
              Total Marks
            </span>

            <strong>
              {
                totalMarks
              }

              <small>
                /
                {
                  subjects.length *
                  75
                }
              </small>
            </strong>

          </div>

          <div className="marks-stat">

            <span>
              Semester SGPA
            </span>

            <strong>
              {
                sgpa.toFixed(2)
              }
            </strong>

          </div>

          <button
            className="save-marks-btn"
            onClick={
              saveMarks
            }
            disabled={
              saving ||
              !selectedStudent ||
              subjects.length === 0
            }
          >

            {saving ? (
              <>
                <FaSyncAlt className="button-spin" />

                Saving...
              </>
            ) : (
              <>
                <FaSave />

                Update Marks
              </>
            )}

          </button>

        </div>

      </div>

      {/* ===================================================
          INFORMATION
      =================================================== */}

      <div className="marks-info">

        <strong>
          Faculty instructions
        </strong>

        <span>
          CIA 1 and CIA 2 are out of 20,
          Assignment is out of 10 and Lab
          is out of 25. Grade and grade points
          are calculated automatically.
        </span>

      </div>

    </div>
  );
};

export default FacultyMarks;
