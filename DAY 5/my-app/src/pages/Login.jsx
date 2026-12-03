import { useNavigate } from "react-router"

function Login() {
    const navigate = useNavigate();
    function handleLogin() {
        navigate("/attendance");

    }
    return (
        <div>
            <h1>Student login</h1>
            <button onClick={handleLogin}>LOGIN</button>

        </div>
    );
}

export default Login;