function Tasklist() {
    const tasks = [
        {
            id: 1,
            name: "Title1",
            message: "title 1 is shown",
            age: 20,
        },
        {
            id: 2,
            name: "Title2",
            message: "title 2 is shown",
            age: 30,
        },
        {
            id: 3,
            name: "Title3",
            message: "title 3 is shown",
            age: 40,
        }
    ]
    return (
        <>
            <h1>task list:</h1>
            {
                tasks.map((task) => (
                    <Taskcard
                        key={task.id}
                        name={task.name}
                        message={task.message}
                        age={task.age}
                    />
                ))
            }
        </>
    )

}