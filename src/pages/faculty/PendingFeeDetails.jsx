import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  FaArrowRight,
  FaExclamationTriangle,
  FaMoneyBillWave,
  FaSearch,
  FaSyncAlt,
  FaUsers,
} from "react-icons/fa";

import API from "../../api";

const EMPTY_TOTALS = {
  studentCount: 0,
  pendingStudents: 0,
  totalFee: 0,
  paidFee: 0,
  pendingFee: 0,
};

const EMPTY_OPTIONS = {
  years: [],
  semesters: [],
  statuses: ["Paid", "Partial", "Unpaid"],
};

const formatAmount = (value) =>
  Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const PendingFeeDetails = ({
  breadcrumb,
  title,
  description,
  icon,
  endpoint,
  showDepartmentFilter,
  cardClassName,
}) => {
  const [records, setRecords] = useState([]);
  const [totals, setTotals] = useState(EMPTY_TOTALS);
  const [options, setOptions] = useState(EMPTY_OPTIONS);
  const [filters, setFilters] = useState({
    search: "",
    department: "",
    year: "",
    semester: "",
    status: "",
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const loadingRef = useRef(false);

  const load = useCallback(async () => {
    try {
      if (!loadingRef.current) {
        setLoading(true);
      }

      loadingRef.current = true;
      setError("");

      const response = await API.get(endpoint, {
        params: {
          search: filters.search,
          ...(showDepartmentFilter
            ? { department: filters.department }
            : {}),
          year: filters.year,
          semester: filters.semester,
          status: filters.status,
        },
      });

      setRecords(
        Array.isArray(response.data?.records) ? response.data.records : []
      );
      setTotals(response.data?.totals || EMPTY_TOTALS);
      setOptions(response.data?.options || EMPTY_OPTIONS);
    } catch (requestError) {
      console.error("Pending Fee Details Error:", requestError);

      setError(
        requestError.response?.status === 403
          ? "You do not have access to these fee records."
          : requestError.response?.data?.message ||
            "Unable to load fee details."
      );
      setRecords([]);
      setTotals(EMPTY_TOTALS);
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, [
    endpoint,
    filters.department,
    filters.search,
    filters.semester,
    filters.status,
    filters.year,
    showDepartmentFilter,
  ]);

  useEffect(() => {
    const timer = setTimeout(load, 250);

    return () => clearTimeout(timer);
  }, [load]);

  const updateFilter = (key) => (event) => {
    setFilters((current) => ({
      ...current,
      [key]: event.target.value,
    }));
  };

  const departments = useMemo(() => {
    return [
      ...new Set(records.map((record) => record.department).filter(Boolean)),
    ].sort();
  }, [records]);

  const statusClass = (status) => {
    const value = String(status || "").toLowerCase();

    if (value === "paid") return "pfd-paid";
    if (value === "partial") return "pfd-partial";

    return "pfd-unpaid";
  };

  return (
    <div className={`pfd-page ${cardClassName}`}>
      <div className="pfd-header">
        <div>
          <div className="pfd-breadcrumb">
            {breadcrumb}
            <FaArrowRight />
            Pending Fee Details
          </div>

          <h1>
            <span className="pfd-title-icon">{icon}</span>
            {title}
          </h1>

          <p>{description}</p>
        </div>
      </div>

      {error && (
        <div className="pfd-notice">
          <FaExclamationTriangle />
          {error}
        </div>
      )}

      <div className="pfd-summary-grid">
        <div className="pfd-summary-card pfd-summary-pending">
          <div className="pfd-summary-icon">
            <FaMoneyBillWave />
          </div>

          <div>
            <span>Total Pending Fee</span>
            <strong>₹ {formatAmount(totals.pendingFee)}</strong>
          </div>
        </div>

        <div className="pfd-summary-card pfd-summary-total">
          <div className="pfd-summary-icon">
            <FaMoneyBillWave />
          </div>

          <div>
            <span>Total Fee</span>
            <strong>₹ {formatAmount(totals.totalFee)}</strong>
          </div>
        </div>

        <div className="pfd-summary-card pfd-summary-paid">
          <div className="pfd-summary-icon">
            <FaMoneyBillWave />
          </div>

          <div>
            <span>Total Paid Fee</span>
            <strong>₹ {formatAmount(totals.paidFee)}</strong>
          </div>
        </div>

        <div className="pfd-summary-card pfd-summary-students">
          <div className="pfd-summary-icon">
            <FaUsers />
          </div>

          <div>
            <span>Students With Pending Fee</span>
            <strong>{totals.pendingStudents || 0}</strong>
          </div>
        </div>
      </div>

      <div className="pfd-filters">
        <label className="pfd-search">
          <FaSearch />
          <input
            type="text"
            placeholder="Search name or register number"
            value={filters.search}
            onChange={updateFilter("search")}
          />
        </label>

        {showDepartmentFilter && (
          <label className="pfd-select">
            <span>Department</span>
            <select
              value={filters.department}
              onChange={updateFilter("department")}
            >
              <option value="">All Departments</option>
              {departments.map((department) => (
                <option key={department} value={department}>
                  {department}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="pfd-select">
          <span>Year</span>
          <select value={filters.year} onChange={updateFilter("year")}>
            <option value="">All Years</option>
            {(options.years || []).map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </label>

        <label className="pfd-select">
          <span>Semester</span>
          <select
            value={filters.semester}
            onChange={updateFilter("semester")}
          >
            <option value="">All Semesters</option>
            {(options.semesters || []).map((semester) => (
              <option key={semester} value={semester}>
                {semester}
              </option>
            ))}
          </select>
        </label>

        <label className="pfd-select">
          <span>Payment Status</span>
          <select value={filters.status} onChange={updateFilter("status")}>
            <option value="">All Statuses</option>
            {(options.statuses || ["Paid", "Partial", "Unpaid"]).map(
              (status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              )
            )}
          </select>
        </label>
      </div>

      <div className="pfd-table-card">
        <div className="pfd-table-heading">
          <div>
            <h2>Fee Records</h2>
            <p>
              {records.length} student
              {records.length === 1 ? "" : "s"} found
            </p>
          </div>

          <button
            type="button"
            className="pfd-refresh"
            onClick={load}
            disabled={loading}
          >
            <FaSyncAlt className={loading ? "pfd-spin" : ""} />
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="pfd-state">
            <FaSyncAlt className="pfd-spin" />
            Loading fee details...
          </div>
        ) : records.length === 0 ? (
          <div className="pfd-state">
            <FaSearch />
            No fee records found
            <small>Try changing the search or filters.</small>
          </div>
        ) : (
          <div className="pfd-table-wrap">
            <table className="pfd-table">
              <thead>
                <tr>
                  <th>Student Name</th>
                  <th>Register Number</th>
                  <th>Department</th>
                  <th>Year</th>
                  <th>Semester</th>
                  <th>Total Fee</th>
                  <th>Paid Fee</th>
                  <th>Pending Fee</th>
                  <th>Payment Status</th>
                </tr>
              </thead>

              <tbody>
                {records.map((record) => (
                  <tr key={record._id || record.regNo}>
                    <td>{record.studentName}</td>
                    <td>{record.regNo}</td>
                    <td>{record.department}</td>
                    <td>{record.year}</td>
                    <td>{record.semester}</td>
                    <td>₹ {formatAmount(record.totalFee)}</td>
                    <td>₹ {formatAmount(record.paidFee)}</td>
                    <td className="pfd-pending-amount">
                      ₹ {formatAmount(record.pendingFee)}
                    </td>
                    <td>
                      <span
                        className={`pfd-status ${statusClass(
                          record.status
                        )}`}
                      >
                        {record.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>

              <tfoot>
                <tr>
                  <td colSpan="5">Filtered Total</td>
                  <td>₹ {formatAmount(totals.totalFee)}</td>
                  <td>₹ {formatAmount(totals.paidFee)}</td>
                  <td className="pfd-pending-amount">
                    ₹ {formatAmount(totals.pendingFee)}
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default PendingFeeDetails;
