// src/components/timetable/DayOrderBadge.jsx
import { FaCalendarDay, FaBan, FaQuestionCircle } from "react-icons/fa";

const DayOrderBadge = ({ resolution, dayOrder }) => {
  const state = resolution?.state || (dayOrder ? "DAY_ORDER" : "UNASSIGNED");
  const effective = resolution?.dayOrder || dayOrder;

  if (state === "HOLIDAY") {
    return (
      <span className="tt-dayorder-badge holiday">
        <FaBan /> Holiday
      </span>
    );
  }
  if (state === "DAY_ORDER" && effective) {
    return (
      <span className="tt-dayorder-badge">
        <FaCalendarDay /> Day Order {effective}
        {resolution?.source === "DEPARTMENT" ? " (Department)" : " (College)"}
      </span>
    );
  }
  return (
    <span className="tt-dayorder-badge unassigned">
      <FaQuestionCircle /> Day Order Unassigned
    </span>
  );
};

export default DayOrderBadge;
