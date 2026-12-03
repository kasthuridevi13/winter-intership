import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

// Zod validation schema
const studentSchema = z.object({
    name: z.string()
        .min(3, "Name must have at least 3 characters"),

    email: z.string()
        .email("Enter a valid email address"),

    age: z.coerce.number({
        error: "Age must be a number",
    }).min(1, "Age must be at least 1"),

    password: z.string()
        .min(8, "Password must be at least 8 characters"),
});

function FormComponent() {

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm({
        resolver: zodResolver(studentSchema),
        defaultValues: {
            name: "",
            email: "",
            age: "",
            password: "",
        },
    });

    const onSubmit = (data) => {
        console.log("Student Registration:", data);
    };

    return (
        <form onSubmit={handleSubmit(onSubmit)}>

            <h2>Student Registration</h2>

            {/* Name */}
            <label htmlFor="name">Name</label>
            <input
                id="name"
                type="text"
                {...register("name")}
            />
            {errors.name && (
                <p role="alert">{errors.name.message}</p>
            )}

            {/* Email */}
            <label htmlFor="email">Email</label>
            <input
                id="email"
                type="email"
                {...register("email")}
            />
            {errors.email && (
                <p role="alert">{errors.email.message}</p>
            )}

            {/* Age */}
            <label htmlFor="age">Age</label>
            <input
                id="age"
                type="number"
                {...register("age")}
            />
            {errors.age && (
                <p role="alert">{errors.age.message}</p>
            )}

            {/* Password */}
            <label htmlFor="password">Password</label>
            <input
                id="password"
                type="password"
                {...register("password")}
            />
            {errors.password && (
                <p role="alert">{errors.password.message}</p>
            )}

            <button type="submit">Register</button>

        </form>
    );
}

export default FormComponent;