import GeneralAttendanceManager from "../../components/GeneralAttendanceManager";
import useAuth from "../../hooks/useAuth";

const HodGeneralAttendance = () => {
  const { user } = useAuth();

  return (
    <GeneralAttendanceManager
      mode="hod"
      lockedDepartment={user?.department || ""}
    />
  );
};

export default HodGeneralAttendance;
