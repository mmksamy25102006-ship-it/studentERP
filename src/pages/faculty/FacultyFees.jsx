import { FaMoneyBillWave } from "react-icons/fa";

import PendingFeeDetails from "./PendingFeeDetails";

import "./FacultyFees.css";

const FacultyFees = () => {
  return (
    <PendingFeeDetails
      breadcrumb="Faculty Dashboard"
      title="Pending Fee Details"
      description="Fee details for students in your assigned classes."
      icon={<FaMoneyBillWave />}
      endpoint="/fees/faculty/pending"
      cardClassName="pfd-faculty"
    />
  );
};

export default FacultyFees;
