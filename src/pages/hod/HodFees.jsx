import { FaMoneyBillWave } from "react-icons/fa";

import PendingFeeDetails from "../faculty/PendingFeeDetails";

import "./HodFees.css";

const HodFees = () => {
  return (
    <PendingFeeDetails
      breadcrumb="HOD Dashboard"
      title="Department Fee Details"
      description="Pending fee details for all students in your department."
      icon={<FaMoneyBillWave />}
      endpoint="/fees/department/pending"
      showDepartmentFilter={true}
      cardClassName="pfd-hod"
    />
  );
};

export default HodFees;
