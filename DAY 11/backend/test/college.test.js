import request from "supertest";
import app from "../server.js";

// GET - Retrieve all colleges
test("get all colleges", async () => {
    const response = await request(app)
        .get("/api/colleges");

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
});

// POST - Add a new college
test("post a college", async () => {
    const collegeData = {
        name: "Sri Eshwar College",
        email: "info@gmail.com"
    };

    const response = await request(app)
        .post("/api/colleges")
        .send(collegeData);

    expect(response.status).toBe(201);
    expect(response.body.college.name).toBe(collegeData.name);
    expect(response.body.college.email).toBe(collegeData.email);
});

// PUT - Update an existing college
test("update a college", async () => {
    const updatedData = {
        name: "Updated College",
        email: "updated@gmail.com"
    };

    const response = await request(app)
        .put("/api/colleges/1")
        .send(updatedData);

    expect(response.status).toBe(200);
    expect(response.body.college.name).toBe("Updated College");
    expect(response.body.college.email).toBe("updated@gmail.com");
});

// DELETE - Delete a college
test("delete a college", async () => {
    const response = await request(app)
        .delete("/api/colleges/1");

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("College deleted");
});