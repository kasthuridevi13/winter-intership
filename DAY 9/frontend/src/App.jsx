
// import { useState, useEffect } from "react";
// import "./App.css";

// const API_URL = "http://localhost:5000/api/users";

// function App() {

//   const [users, setUsers] = useState([]);

//   const [formData, setFormData] = useState({
//     username: "",
//     email: "",
//     password: ""
//   });

//   const [loading, setLoading] = useState(false);

//   // FETCH ALL USERS
//   const fetchUsers = async () => {
//     try {
//       setLoading(true);

//       const response = await fetch(API_URL);
//       const result = await response.json();

//       if (!response.ok) {
//         throw new Error(result.message || "Failed to fetch users");
//       }

//       setUsers(
//         Array.isArray(result)
//           ? result
//           : result.data || result.users || []
//       );

//     } catch (error) {
//       console.error(error);
//       alert(error.message);
//     } finally {
//       setLoading(false);
//     }
//   };

//   // LOAD USERS WHEN PAGE OPENS
//   useEffect(() => {
//     fetchUsers();
//   }, []);

//   // HANDLE INPUT CHANGES
//   const handleChange = (e) => {
//     const { name, value } = e.target;

//     setFormData({
//       ...formData,
//       [name]: value
//     });
//   };

//   // CREATE USER
//   const handleSubmit = async (e) => {
//     e.preventDefault();

//     try {
//       const response = await fetch(API_URL, {
//         method: "POST",
//         headers: {
//           "Content-Type": "application/json"
//         },
//         body: JSON.stringify(formData)
//       });

//       const result = await response.json();

//       if (!response.ok) {
//         throw new Error(
//           result.message || result.error || "Failed to create user"
//         );
//       }

//       alert("User created successfully!");

//       setFormData({
//         username: "",
//         email: "",
//         password: ""
//       });

//       fetchUsers();

//     } catch (error) {
//       console.error(error);
//       alert(error.message);
//     }
//   };

//   // DELETE USER
//   const deleteUser = async (id) => {

//     if (!window.confirm("Are you sure you want to delete this user?")) {
//       return;
//     }

//     try {
//       const response = await fetch(`${API_URL}/${id}`, {
//         method: "DELETE"
//       });

//       const result = await response.json();

//       if (!response.ok) {
//         throw new Error(
//           result.message || result.error || "Failed to delete user"
//         );
//       }

//       alert("User deleted successfully!");

//       fetchUsers();

//     } catch (error) {
//       console.error(error);
//       alert(error.message);
//     }
//   };

//   return (
//     <div className="container">

//       <h1>User Management System</h1>
//       <p className="subtitle">Create and manage users</p>

//       {/* CREATE USER FORM */}

//       <div className="form-container">

//         <h2>Add New User</h2>

//         <form onSubmit={handleSubmit}>

//           <label>Username</label>

//           <input
//             type="text"
//             name="username"
//             placeholder="Enter your username"
//             value={formData.username}
//             onChange={handleChange}
//             required
//           />

//           <label>Email</label>

//           <input
//             type="email"
//             name="email"
//             placeholder="Enter your email"
//             value={formData.email}
//             onChange={handleChange}
//             required
//           />

//           <label>Password</label>

//           <input
//             type="password"
//             name="password"
//             placeholder="Enter your password"
//             value={formData.password}
//             onChange={handleChange}
//             required
//           />

//           <button type="submit">
//             Create User
//           </button>

//         </form>

//       </div>

//       {/* DISPLAY USERS */}

//       <div className="users-container">

//         <h2>All Users ({users.length})</h2>

//         {loading ? (

//           <p>Loading users...</p>

//         ) : users.length === 0 ? (

//           <p>No users found.</p>

//         ) : (

//           <div className="user-list">

//             {users.map((user) => (

//               <div className="user-card" key={user._id}>

//                 <h3>{user.username}</h3>

//                 <p>Email: {user.email}</p>

//                 <button
//                   className="delete-btn"
//                   onClick={() => deleteUser(user._id)}
//                 >
//                   Delete
//                 </button>

//               </div>

//             ))}

//           </div>

//         )}

//       </div>

//     </div>
//   );
// }

// export default App;

import { useState, useEffect } from "react";
import "./App.css";

function App() {

  // Two states
  const [name, setName] = useState("");
  const [age, setAge] = useState("");

  // Store retrieved values
  const [savedData, setSavedData] = useState({
    name: "",
    age: ""
  });

  // GET DATA FROM LOCAL STORAGE WHEN PAGE OPENS
  useEffect(() => {
    const storedName = localStorage.getItem("name");
    const storedAge = localStorage.getItem("age");

    if (storedName && storedAge) {
      setName(storedName);
      setAge(storedAge);

      setSavedData({
        name: storedName,
        age: storedAge
      });
    }
  }, []);

  // SAVE DATA TO LOCAL STORAGE
  const handleSubmit = (e) => {
    e.preventDefault();

    localStorage.setItem("name", name);
    localStorage.setItem("age", age);

    setSavedData({
      name: name,
      age: age
    });

    alert("Data saved successfully!");
  };

  return (
    <div className="container">

      <h1>STUDENT DETAILS</h1>

      {/* INPUT FORM */}

      <form onSubmit={handleSubmit}>

        <label>Name</label>

        <input
          type="text"
          placeholder="Enter your name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />

        <label>Age</label>

        <input
          type="number"
          placeholder="Enter your age"
          value={age}
          onChange={(e) => setAge(e.target.value)}
          required
        />

        <button type="submit">
          Save Data
        </button>

      </form>

      {/* DISPLAY DATA FROM LOCAL STORAGE */}

      <div>
        <h2>Saved Data</h2>

        <p>Name: {savedData.name}</p>

        <p>Age: {savedData.age}</p>
      </div>

    </div>
  );
}

export default App;
