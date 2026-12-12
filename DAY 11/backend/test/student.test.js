import request from 'supertest';
import app from '../server.js';

test("get all students", async () => {

    const response = await request(app)
        .get("/api/students");

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
});
test("post a student", async () => {
    const studentData = {
        name: "Janani",
        email: "janani@example.com"
    };

    const response = await request(app)
        .post("/api/students")
        .send(studentData);

    expect(response.status).toBe(201);

    expect(response.body).toHaveProperty("student.id");
    expect(response.body.student.name).toBe(studentData.name);
    expect(response.body.student.email).toBe(studentData.email);
});
export default app;

