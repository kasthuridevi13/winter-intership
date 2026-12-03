import { Outlet } from "react-router-dom";
import Navbar from "./Navbar";

function DashboardLayout() {
    return (
        <div>

            <header>
                <h2>Student Workspace</h2>
            </header>
            <Navbar />

            <main>
                <Outlet />
            </main>
        </div>
    )
}

export default DashboardLayout
